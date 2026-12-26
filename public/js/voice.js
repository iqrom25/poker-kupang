// Obrolan suara: tiap pasang pemain tersambung langsung lewat WebRTC, server hanya mengantar pesan perkenalannya.
// Audio menyala = ikut mendengar. Mic menyala = ikut bicara; mic benar-benar dilepas saat dimatikan.
const RETRY_MS = 10000, TRIES = 2, GATHER_MS = 2500, LOUD = .02, SPARE_MS = 20000, QUIET_MS = 7000;
const wait = ms => new Promise(r => setTimeout(r, ms));

// Mic yang sudah disaring: { track, hear(stream), close() }. hear memberi acuan suara teman supaya gemanya dikenali.
const CAPTURE = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 } }; // penguat otomatis browser ikut mengeraskan gema, jadi diganti penguat di miccore.js
async function openMic(onTalk, device) {
  let ctx = null; try { ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); ctx.resume().catch(() => {}); } catch { /* tanpa penyaring */ } // dibuat selagi ada ketukan
  let raw; try { raw = await navigator.mediaDevices.getUserMedia({ audio: { ...CAPTURE.audio, ...(device && { deviceId: { ideal: device } }) } }); } catch (e) { ctx?.close(); throw e; }
  const plain = { track: raw.getAudioTracks()[0], raw, force() {}, hear: () => () => {}, close() { raw.getTracks().forEach(t => t.stop()); ctx?.close().catch(() => {}); } };
  const unfiltered = async () => { await plain.track.applyConstraints({ ...CAPTURE.audio, autoGainControl: true }).catch(() => {}); return plain; };
  if (!ctx?.audioWorklet) return unfiltered();
  try {
    const [wasm] = await Promise.all([fetch(new URL('../vendor/rnnoise.wasm', import.meta.url)).then(r => { if (!r.ok) throw Error('rnnoise ' + r.status); return r.arrayBuffer(); }), ctx.audioWorklet.addModule(new URL('./micworklet.js', import.meta.url))]);
    const node = new AudioWorkletNode(ctx, 'mic', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: 'explicit', processorOptions: { wasm } });
    const low = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 90 }), dest = new MediaStreamAudioDestinationNode(ctx, { channelCount: 1 });
    ctx.createMediaStreamSource(raw).connect(low).connect(node, 0, 0); node.connect(dest);
    await new Promise((ok, no) => { node.port.onmessage = ok; node.onprocessorerror = no; setTimeout(no, 3000, Error('penyaring mic tidak berjalan')); }); // kabar pertama berarti audionya benar-benar mengalir
    node.port.onmessage = e => onTalk(e.data);
    const wake = () => ctx.state !== 'running' && ctx.state !== 'closed' && ctx.resume().catch(() => {}); ctx.onstatechange = wake; addEventListener('pointerdown', wake); // misalnya sesudah ada telepon masuk
    return { track: dest.stream.getAudioTracks()[0], raw, filtered: true, force(x) { node.port.postMessage(x); },
      hear(stream) { const s = ctx.createMediaStreamSource(stream); s.connect(node, 0, 1); return () => s.disconnect(); },
      close() { removeEventListener('pointerdown', wake); ctx.onstatechange = null; node.port.postMessage('tutup'); plain.close(); } };
  } catch (e) { console.warn('suara: tanpa penyaring', e); return unfiltered(); }
}

// send(m) mengirim langkah ke server; servers() mengambil daftar STUN/TURN; onChange dipanggil saat tampilan perlu diperbarui.
export function createVoice({ send, servers, onChange, onNote, onQuiet, onBlocked }) {
  let on = false, mic = null, id = null, ice = null, me = -1, heard = 0, busy = false, seats = [null, null, null, null], job = 0;
  const peers = new Map(); // kursi -> sambungan
  const els = [0, 1, 2].map(() => { const a = new Audio(); a.autoplay = true; a.playsInline = true; return a; });
  const track = () => mic?.track || null;
  let blocked = false, talking = false, level = 0, heardMe = false, device = null, quietT;
  let spare = null, spareT; // mic hasil tahan-untuk-bicara disimpan sebentar supaya tahanan berikutnya langsung terdengar
  const hear = p => { p.unhear?.(); p.unhear = mic && p.stream ? mic.hear(p.stream) : null; };
  const duck = talk => { talking = talk && !!mic; for (const p of peers.values()) p.el.volume = talking ? .35 : 1; }; // suara teman dikecilkan selagi kita bicara
  const meter = m => { level = m.peak; if (m.open) heardMe = true; if (m.open !== talking) duck(m.open); };
  const free = () => { clearTimeout(spareT); spare?.close(); spare = null; };
  const play = a => a.play()?.catch(e => { if (e.name === 'NotAllowedError') addEventListener('pointerdown', () => on && els.forEach(x => x.srcObject && x.play().catch(() => {})), { once: true }); });

  function drop(s) { const p = peers.get(s); if (!p) return; peers.delete(s); clearTimeout(p.timer); p.pc.onconnectionstatechange = p.pc.ontrack = null; p.pc.close(); p.unhear?.(); p.el.srcObject = null; }
  function connect(s, pid, tries = 0) {
    drop(s); const pc = new RTCPeerConnection({ iceServers: ice }), el = els.find(e => ![...peers.values()].some(p => p.el === e)), p = { pc, pid, el, tries, n: Math.floor(Math.random() * 1e9), state: 'wait' }; peers.set(s, p);
    pc.ontrack = e => { p.stream = el.srcObject = new MediaStream([e.track]); el.volume = 1; play(el); hear(p); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') { p.state = 'ok'; p.tries = 0; clearTimeout(p.timer); }
      else if (pc.connectionState === 'failed') again(s, p, 500); else if (pc.connectionState === 'disconnected') again(s, p, 5000);
      onChange();
    };
    return p;
  }
  // Hanya kursi bernomor lebih kecil yang memanggil, supaya tidak saling memanggil bersamaan.
  function again(s, p, ms) {
    clearTimeout(p.timer); p.timer = setTimeout(() => {
      if (peers.get(s) !== p || p.pc.connectionState === 'connected') return;
      if (p.tries >= TRIES) { if (p.state !== 'bad') { p.state = 'bad'; if (!blocked) onNote(s); onChange(); } return; }
      p.tries++; if (me < s) call(s, p.pid, p.tries); else again(s, p, RETRY_MS);
    }, ms);
  }
  async function local(p) { // tunggu alamat jaringan terkumpul supaya cukup satu pesan
    await p.pc.setLocalDescription();
    if (p.pc.iceGatheringState !== 'complete') await Promise.race([wait(GATHER_MS), new Promise(r => p.pc.addEventListener('icegatheringstatechange', () => p.pc.iceGatheringState === 'complete' && r()))]);
    const sdp = p.pc.localDescription.sdp, none = !sdp.includes('a=candidate'); // tanpa alamat sama sekali: browser ini memblokir sambungan langsung, misalnya Brave
    if (none && !blocked) onBlocked(); blocked = none; return sdp;
  }
  async function call(s, pid, tries) {
    const p = connect(s, pid, tries); again(s, p, RETRY_MS);
    try { p.out = p.pc.addTransceiver(track() || 'audio', { direction: 'sendrecv' }).sender; const sdp = await local(p); if (peers.get(s) === p) await send({ a: 'sig', to: s, id, pid, d: { k: 'offer', n: p.n, sdp } }); } catch (e) { console.warn('suara', e); }
  }
  async function signal(g) {
    const s = g.from, d = g.d; if (g.pid !== id || seats[s]?.id !== g.id) return;
    try {
      if (d.k === 'offer') {
        const p = connect(s, g.id, peers.get(s)?.tries || 0); again(s, p, RETRY_MS); await p.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
        const t = p.pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.out = t.sender; await p.out.replaceTrack(track());
        const sdp = await local(p); if (peers.get(s) === p) await send({ a: 'sig', to: s, id, pid: g.id, d: { k: 'answer', n: d.n, sdp } });
      } else { const p = peers.get(s); if (p?.n === d.n && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); }
    } catch (e) { console.warn('suara', e); }
  }
  async function tell() { // memberi tahu server keadaan audio dan mic kita
    if (busy) return; busy = true; const want = () => `${on && id}/${!!mic}`; let sent;
    try { while (sent !== want()) { sent = want(); if (!await send({ a: 'voice', id: on ? id : null, mic: !!mic })) break; } } finally { busy = false; }
  }
  function stopMic(keep) {
    const old = mic; mic = null; level = 0; clearTimeout(quietT); duck(false); for (const p of peers.values()) { p.out?.replaceTrack(null); hear(p); }
    if (old && keep) { free(); spare = old; spareT = setTimeout(free, SPARE_MS); } else old?.close();
  }
  async function start() {
    if (on) return; on = true; id = crypto.randomUUID().slice(0, 8); const j = ++job;
    for (const a of els) { a.srcObject = new MediaStream(); a.play()?.catch(() => {}); } // dibuka selagi ada ketukan, syarat di iPhone
    onChange(); try { ice = await servers(); } catch { ice = [{ urls: 'stun:stun.cloudflare.com:3478' }]; }
    if (on && j === job) await tell();
  }
  const api = {
    supported: !!(window.RTCPeerConnection && navigator.mediaDevices?.getUserMedia),
    get on() { return on; }, get mic() { return !!mic; },
    async setAudio(x) { if (x) return start(); stopMic(); free(); on = blocked = false; job++; for (const s of [...peers.keys()]) drop(s); els.forEach(a => a.srcObject = null); onChange(); await tell(); },
    get blocked() { return blocked; }, get filtered() { return !!mic?.filtered; }, get level() { return level; }, get talking() { return talking; },
    async devices() { const now = mic?.raw.getAudioTracks()[0].getSettings().deviceId; return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput').map(d => ({ id: d.deviceId, name: d.label || 'Mic', now: d.deviceId === now })); },
    async setDevice(x) { device = x; free(); if (mic) { stopMic(); await api.setMic(true); } },
    async setMic(x, keep = false, force = false) { // keep: mic disiapkan sebentar untuk tahanan berikutnya; force: gerbang selalu terbuka
      if (!x) { stopMic(keep); onChange(); return tell(); }
      const up = start(), got = spare || await openMic(meter, device); if (got === spare) { spare = null; clearTimeout(spareT); }
      if (!on) { got.close(); return; }
      mic = got; got.force(force); heardMe = false; clearTimeout(quietT); if (got.filtered && !force) quietT = setTimeout(() => mic === got && !heardMe && onQuiet(), QUIET_MS);
      got.raw.getAudioTracks()[0].onended = () => { if (mic === got) api.setMic(false); else if (spare === got) free(); }; for (const p of peers.values()) { p.out?.replaceTrack(track()); hear(p); } onChange(); await up; await tell();
    },
    take(state) { // keadaan terbaru dari server
      me = state.me; seats = state.voice || seats; const sigs = (state.sig || []).filter(g => g.i > heard); if (sigs.length) heard = sigs.at(-1).i;
      if (!busy && (seats[me]?.id || null) !== (on && ice ? id : null) && !(on && !ice)) tell(); // misalnya sesudah halaman dimuat ulang
      if (on && ice && seats[me]?.id === id) {
        for (const s of [...peers.keys()]) if (!seats[s] || seats[s].id !== peers.get(s).pid) drop(s);
        seats.forEach((x, s) => { if (x && s > me && !peers.has(s)) call(s, x.id, 0); }); sigs.forEach(signal);
      }
    },
    info(s) { const x = seats[s]; return s === me ? { on, mic: !!mic, loud: talking && !blocked } : { on: !!x, mic: !!x?.mic, loud: !!x?.mic && loud(peers.get(s)) }; },
    get linking() { return on && (!ice || [...peers.values()].some(p => p.state === 'wait')); },
    close() { stopMic(); free(); on = blocked = false; job++; id = null; heard = 0; seats = [null, null, null, null]; for (const s of [...peers.keys()]) drop(s); els.forEach(a => a.srcObject = null); }
  };
  function loud(p) { // tingkat suara terakhir tetap terbaca beberapa detik sesudah suaranya berhenti, jadi waktunya ikut diperiksa
    const x = p?.state === 'ok' && p.pc.getReceivers()[0]?.getSynchronizationSources?.()[0]; if (!x) return false;
    if (x.timestamp !== p.stamp) { p.stamp = x.timestamp; p.at = performance.now(); }
    return performance.now() - p.at < 400 && (x.audioLevel || 0) > LOUD;
  }
  return api;
}
