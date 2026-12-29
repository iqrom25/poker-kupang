// Obrolan suara: tiap pasang pemain tersambung langsung lewat WebRTC, server hanya mengantar pesan perkenalannya.
// Kalau dua pemain tidak bisa tersambung langsung, pemain lain yang tersambung ke keduanya meneruskan suara mereka.
// Untuk itu tiap sambungan punya 3 jalur: suara sendiri, lalu titipan suara dua pemain lainnya.
// Audio menyala = ikut mendengar. Mic menyala = ikut bicara; mic benar-benar dilepas saat dimatikan.
import denoiser from '../../assets/rnnoise.wasm?url';
import worklet from './mic-worklet.js?worker&url'; // dibundel jadi satu file, karena AudioWorklet dimuat terpisah

const RETRY_MS = 10000;
const TRIES = 2;
const GATHER_MS = 2500;
const LOUD = 0.02;
const SPARE_MS = 20000;
const QUIET_MS = 7000;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Mic yang sudah disaring: { track, hear(stream), close() }. hear memberi acuan suara teman supaya gemanya dikenali.
// penguat otomatis browser ikut mengeraskan gema, jadi diganti penguat di mic-core.js
const CAPTURE = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 }
};
async function openMic(onTalk, device) {
  let ctx = null;
  // dibuat selagi ada ketukan
  try {
    ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    ctx.resume().catch(() => {});
  } catch {
    /* tanpa penyaring */
  }
  let raw;
  try {
    raw = await navigator.mediaDevices.getUserMedia({
      audio: { ...CAPTURE.audio, ...(device && { deviceId: { ideal: device } }) }
    });
  } catch (e) {
    ctx?.close();
    throw e;
  }
  const plain = {
    track: raw.getAudioTracks()[0],
    raw,
    force() {},
    hear: () => () => {},
    close() {
      raw.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
    }
  };
  const unfiltered = async () => {
    await plain.track.applyConstraints({ ...CAPTURE.audio, autoGainControl: true }).catch(() => {});
    return plain;
  };
  if (!ctx?.audioWorklet) {
    return unfiltered();
  }
  try {
    const [wasm] = await Promise.all([
      fetch(denoiser).then((r) => {
        if (!r.ok) {
          throw Error('rnnoise ' + r.status);
        }
        return r.arrayBuffer();
      }),
      ctx.audioWorklet.addModule(worklet)
    ]);
    const node = new AudioWorkletNode(ctx, 'mic', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { wasm }
    });
    const low = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 90 });
    const dest = new MediaStreamAudioDestinationNode(ctx, { channelCount: 1 });
    ctx.createMediaStreamSource(raw).connect(low).connect(node, 0, 0);
    node.connect(dest);
    // kabar pertama berarti audionya benar-benar mengalir
    await new Promise((ok, no) => {
      node.port.onmessage = ok;
      node.onprocessorerror = no;
      setTimeout(no, 3000, Error('penyaring mic tidak berjalan'));
    });
    node.port.onmessage = (e) => onTalk(e.data);
    const wake = () =>
      ctx.state !== 'running' && ctx.state !== 'closed' && ctx.resume().catch(() => {});
    ctx.onstatechange = wake;
    addEventListener('pointerdown', wake); // misalnya sesudah ada telepon masuk
    return {
      track: dest.stream.getAudioTracks()[0],
      raw,
      filtered: true,
      force(x) {
        node.port.postMessage(x);
      },
      hear(stream) {
        const s = ctx.createMediaStreamSource(stream);
        s.connect(node, 0, 1);
        return () => s.disconnect();
      },
      close() {
        removeEventListener('pointerdown', wake);
        ctx.onstatechange = null;
        node.port.postMessage('close');
        plain.close();
      }
    };
  } catch (e) {
    console.warn('suara: tanpa penyaring', e);
    return unfiltered();
  }
}

// Kursi yang meneruskan suara antara x dan y, atau -1. Semua pemain menghitungnya dari data yang sama, jadi hasilnya sepakat.
const barred = (seats, x, y) => !!(seats[x]?.bad?.includes(y) || seats[y]?.bad?.includes(x));
export const relayFor = (seats, x, y) =>
  seats[x] && seats[y] && barred(seats, x, y)
    ? seats.findIndex(
        (r, i) => r && i !== x && i !== y && !barred(seats, i, x) && !barred(seats, i, y)
      )
    : -1;
export const slotOf = (a, b, s) => 1 + [0, 1, 2, 3].filter((i) => i !== a && i !== b).indexOf(s); // jalur untuk suara kursi s di sambungan a-b

// send(m) mengirim langkah ke server; servers() mengambil daftar STUN/TURN; onChange dipanggil saat tampilan perlu diperbarui.
export function createVoice({ send, servers, onChange, onNote, onQuiet, onBlocked }) {
  let on = false;
  let mic = null;
  let id = null;
  let ice = null;
  let me = -1;
  let heard = 0;
  let busy = false;
  let seats = [null, null, null, null];
  let job = 0;
  const peers = new Map(); // kursi -> sambungan
  const els = [0, 1, 2, 3].map(() => {
    const a = new Audio();
    a.autoplay = true;
    a.playsInline = true;
    return a;
  });
  const track = () => mic?.track || null;
  const sources = [];
  const stamps = [];
  let blocked = false;
  let talking = false;
  let level = 0;
  let heardMe = false;
  let device = null;
  let quietT;
  let spare = null;
  let spareT; // mic hasil tahan-untuk-bicara disimpan sebentar supaya tahanan berikutnya langsung terdengar
  // suara yang sedang diputar untuk tiap kursi, dan acuannya di penyaring mic
  const heardFrom = [null, null, null, null];
  const unhear = [null, null, null, null];
  const hear = (s) => {
    unhear[s]?.();
    unhear[s] = mic && heardFrom[s] ? mic.hear(els[s].srcObject) : null;
  };
  // suara teman dikecilkan selagi kita bicara
  const duck = (talk) => {
    talking = talk && !!mic;
    for (const a of els) {
      a.volume = talking ? 0.35 : 1;
    }
  };
  const meter = (m) => {
    level = m.peak;
    if (m.open) {
      heardMe = true;
    }
    if (m.open !== talking) {
      duck(m.open);
    }
  };
  const free = () => {
    clearTimeout(spareT);
    spare?.close();
    spare = null;
  };
  const play = (a) =>
    a.play()?.catch((e) => {
      if (e.name === 'NotAllowedError') {
        addEventListener(
          'pointerdown',
          () => on && els.forEach((x) => x.srcObject && x.play().catch(() => {})),
          { once: true }
        );
      }
    });

  function drop(s) {
    const p = peers.get(s);
    if (!p) {
      return;
    }
    peers.delete(s);
    clearTimeout(p.timer);
    p.pc.onconnectionstatechange = p.pc.ontrack = null;
    p.pc.close();
    route();
  }
  // Memilih suara mana yang diputar untuk tiap kursi (langsung atau titipan), dan suara siapa yang kita teruskan.
  function route() {
    const path = (s) => {
      const p = peers.get(s);
      const r = p?.state === 'ok' ? -1 : relayFor(seats, me, s);
      return r < 0 ? [p, 0] : [peers.get(r), slotOf(me, r, s)];
    };
    for (let s = 0; s < 4; s++) {
      if (s === me) {
        continue;
      }
      const [p, k] = on && seats[s] ? path(s) : [];
      const t = p?.tracks[k] || null;
      sources[s] = t && { p, k };
      if (t !== heardFrom[s]) {
        heardFrom[s] = t;
        els[s].srcObject = t && new MediaStream([t]);
        if (t) {
          play(els[s]);
        }
        hear(s);
      }
      const q = peers.get(s);
      if (!q) {
        continue;
      }
      for (let y = 0; y < 4; y++) {
        if (y === s || y === me) {
          continue;
        }
        const k = slotOf(me, s, y);
        const out = q.outs[k];
        const t =
          relayFor(seats, s, y) === me && peers.get(y)?.state === 'ok'
            ? peers.get(y).tracks[0] || null
            : null;
        if (out && out.track !== t) {
          out.replaceTrack(t).catch((e) => console.warn('suara titipan', e));
        }
      }
    }
  }
  const bad = () => [...peers].filter(([, p]) => p.state === 'bad').map(([s]) => s);
  function connect(s, pid, tries = 0) {
    drop(s);
    const pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' });
    const p = {
      pc,
      pid,
      tries,
      n: Math.floor(Math.random() * 1e9),
      state: tries ? 'bad' : 'wait',
      tracks: [],
      outs: []
    };
    peers.set(s, p);
    pc.ontrack = (e) => {
      p.tracks[pc.getTransceivers().indexOf(e.transceiver)] = e.track;
      route();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        p.state = 'ok';
        p.tries = 0;
        clearTimeout(p.timer);
        route();
        tell();
      } else if (pc.connectionState === 'failed') {
        again(s, p, 500);
      } else if (pc.connectionState === 'disconnected') {
        again(s, p, 5000);
      }
      onChange();
    };
    return p;
  }
  // Hanya kursi bernomor lebih kecil yang memanggil, supaya tidak saling memanggil bersamaan.
  function again(s, p, ms) {
    clearTimeout(p.timer);
    p.timer = setTimeout(() => {
      if (peers.get(s) !== p || p.pc.connectionState === 'connected') {
        return;
      }
      p.state = 'bad';
      route();
      tell(); // pemain lain bisa mulai meneruskan, sementara sambungan langsung tetap dicoba
      if (p.tries >= TRIES) {
        if (!blocked && relayFor(seats, me, s) < 0) {
          onNote(s);
        }
        onChange();
        return;
      }
      p.tries++;
      if (me < s) {
        call(s, p.pid, p.tries);
      } else {
        again(s, p, RETRY_MS);
      }
    }, ms);
  }
  async function local(p) {
    // tunggu alamat jaringan terkumpul supaya cukup satu pesan
    await p.pc.setLocalDescription();
    if (p.pc.iceGatheringState !== 'complete') {
      await Promise.race([
        wait(GATHER_MS),
        new Promise((r) =>
          p.pc.addEventListener(
            'icegatheringstatechange',
            () => p.pc.iceGatheringState === 'complete' && r()
          )
        )
      ]);
    }
    const sdp = p.pc.localDescription.sdp;
    const none = !sdp.includes('a=candidate'); // tanpa alamat sama sekali: browser ini memblokir sambungan langsung, misalnya Brave
    if (none && !blocked) {
      onBlocked();
    }
    blocked = none;
    return sdp;
  }
  async function call(s, pid, tries) {
    const p = connect(s, pid, tries);
    again(s, p, RETRY_MS);
    try {
      for (let k = 0; k < 3; k++) {
        p.outs[k] = p.pc.addTransceiver((!k && track()) || 'audio', {
          direction: 'sendrecv'
        }).sender;
      }
      route();
      const sdp = await local(p);
      if (peers.get(s) === p) {
        await send({ a: 'sig', to: s, id, pid, d: { k: 'offer', n: p.n, sdp } });
      }
    } catch (e) {
      console.warn('suara', e);
    }
  }
  async function signal(g) {
    const s = g.from;
    const d = g.d;
    if (g.pid !== id || seats[s]?.id !== g.id) {
      return;
    }
    try {
      if (d.k === 'offer') {
        const p = connect(s, g.id, peers.get(s)?.tries || 0);
        again(s, p, RETRY_MS);
        await p.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        p.outs = p.pc.getTransceivers().map((t) => {
          t.direction = 'sendrecv';
          return t.sender;
        });
        await p.outs[0].replaceTrack(track());
        route();
        const sdp = await local(p);
        if (peers.get(s) === p) {
          await send({ a: 'sig', to: s, id, pid: g.id, d: { k: 'answer', n: d.n, sdp } });
        }
      } else {
        const p = peers.get(s);
        if (p?.n === d.n && p.pc.signalingState === 'have-local-offer') {
          await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
        }
      }
    } catch (e) {
      console.warn('suara', e);
    }
  }
  async function tell() {
    // memberi tahu server keadaan audio dan mic kita
    if (busy) {
      return;
    }
    busy = true;
    const want = () => `${on && id}/${!!mic}/${bad()}`;
    let sent;
    try {
      while (sent !== want()) {
        sent = want();
        if (!(await send({ a: 'voice', id: on ? id : null, mic: !!mic, bad: bad() }))) {
          break;
        }
      }
    } finally {
      busy = false;
    }
  }
  function stopMic(keep) {
    const old = mic;
    mic = null;
    level = 0;
    clearTimeout(quietT);
    duck(false);
    for (const p of peers.values()) {
      p.outs[0]?.replaceTrack(null);
    }
    els.forEach((_, s) => hear(s));
    if (old && keep) {
      free();
      spare = old;
      spareT = setTimeout(free, SPARE_MS);
    } else {
      old?.close();
    }
  }
  async function start() {
    if (on) {
      return;
    }
    on = true;
    id = crypto.randomUUID().slice(0, 8);
    const j = ++job;
    // dibuka selagi ada ketukan, syarat di iPhone
    for (const a of els) {
      a.srcObject = new MediaStream();
      a.play()?.catch(() => {});
    }
    onChange();
    try {
      ice = await servers();
    } catch {
      ice = [{ urls: 'stun:stun.cloudflare.com:3478' }];
    }
    if (on && j === job) {
      await tell();
    }
  }
  const api = {
    supported: !!(window.RTCPeerConnection && navigator.mediaDevices?.getUserMedia),
    get on() {
      return on;
    },
    get mic() {
      return !!mic;
    },
    async setAudio(x) {
      if (x) {
        return start();
      }
      stopMic();
      free();
      on = blocked = false;
      job++;
      for (const s of [...peers.keys()]) {
        drop(s);
      }
      els.forEach((a, s) => {
        a.srcObject = null;
        heardFrom[s] = null;
        hear(s);
      });
      onChange();
      await tell();
    },
    get blocked() {
      return blocked;
    },
    get filtered() {
      return !!mic?.filtered;
    },
    get level() {
      return level;
    },
    get talking() {
      return talking;
    },
    async devices() {
      const now = mic?.raw.getAudioTracks()[0].getSettings().deviceId;
      return (await navigator.mediaDevices.enumerateDevices())
        .filter((d) => d.kind === 'audioinput')
        .map((d) => ({ id: d.deviceId, name: d.label || 'Mic', now: d.deviceId === now }));
    },
    async setDevice(x) {
      device = x;
      free();
      if (mic) {
        stopMic();
        await api.setMic(true);
      }
    },
    async setMic(x, keep = false, force = false) {
      // keep: mic disiapkan sebentar untuk tahanan berikutnya; force: gerbang selalu terbuka
      if (!x) {
        stopMic(keep);
        onChange();
        return tell();
      }
      const up = start();
      const got = spare || (await openMic(meter, device));
      if (got === spare) {
        spare = null;
        clearTimeout(spareT);
      }
      if (!on) {
        got.close();
        return;
      }
      mic = got;
      got.force(force);
      heardMe = false;
      clearTimeout(quietT);
      if (got.filtered && !force) {
        quietT = setTimeout(() => mic === got && !heardMe && onQuiet(), QUIET_MS);
      }
      got.raw.getAudioTracks()[0].onended = () => {
        if (mic === got) {
          api.setMic(false);
        } else if (spare === got) {
          free();
        }
      };
      for (const p of peers.values()) {
        p.outs[0]?.replaceTrack(track());
      }
      els.forEach((_, s) => hear(s));
      onChange();
      await up;
      await tell();
    },
    take(state) {
      // keadaan terbaru dari server
      me = state.me;
      seats = state.voice || seats;
      const sigs = (state.sig || []).filter((g) => g.i > heard);
      if (sigs.length) {
        heard = sigs.at(-1).i;
      }
      // misalnya sesudah halaman dimuat ulang
      if (!busy && (seats[me]?.id || null) !== (on && ice ? id : null) && !(on && !ice)) {
        tell();
      }
      if (on && ice && seats[me]?.id === id) {
        for (const s of [...peers.keys()]) {
          if (!seats[s] || seats[s].id !== peers.get(s).pid) {
            drop(s);
          }
        }
        seats.forEach((x, s) => {
          if (x && s > me && !peers.has(s)) {
            call(s, x.id, 0);
          }
        });
        sigs.forEach(signal);
        route();
        if (!busy && String(seats[me].bad || '') !== String(bad())) {
          tell();
        }
      }
    },
    info(s) {
      const x = seats[s];
      return s === me
        ? { on, mic: !!mic, loud: talking && !blocked }
        : { on: !!x, mic: !!x?.mic, relay: relayFor(seats, me, s), loud: !!x?.mic && loud(s) };
    },
    get linking() {
      return on && (!ice || [...peers.values()].some((p) => p.state === 'wait'));
    },
    close() {
      stopMic();
      free();
      on = blocked = false;
      job++;
      id = null;
      heard = 0;
      seats = [null, null, null, null];
      for (const s of [...peers.keys()]) {
        drop(s);
      }
      els.forEach((a, s) => {
        a.srcObject = null;
        heardFrom[s] = null;
        hear(s);
      });
    }
  };
  function loud(s) {
    // tingkat suara terakhir tetap terbaca beberapa detik sesudah suaranya berhenti, jadi waktunya ikut diperiksa
    const c = sources[s];
    const x = c && c.p.pc.getTransceivers()[c.k]?.receiver.getSynchronizationSources?.()[0];
    if (!x) {
      return false;
    }
    const m = (stamps[s] ??= {});
    if (x.timestamp !== m.stamp) {
      m.stamp = x.timestamp;
      m.at = performance.now();
    }
    return performance.now() - m.at < 400 && (x.audioLevel || 0) > LOUD;
  }
  return api;
}
