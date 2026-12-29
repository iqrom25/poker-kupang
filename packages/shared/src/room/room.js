// Ruang permainan untuk semua permainan: kursi, bot pengganti, kepemilikan, batas waktu, obrolan, dan suara. Tanpa DOM dan tanpa timer sendiri: pemanggil memberi waktu `now`.
// Dipakai di server (packages/server) untuk main bersama, dan di browser untuk main lawan bot.
//
// createRoomModule({ game, E, autoDelay, autoPlay, gameMove }) menghasilkan modul ruang sebuah permainan. Yang khusus permainan itu:
// game     = nama permainan, disimpan di ruang supaya server tahu aturan mana yang dipakai
// E        = mesin aturan: newMatch(cfg, seats), deal(S), cleanCfg(c), publicView(S), privateView(S, seat). Keadaan S punya seats, cfg, phase, turn.
// autoDelay = (room, now, limit) -> milidetik sampai langkah otomatis berikutnya, atau null. limit = batas waktu giliran dalam milidetik, false kalau tidak berlaku. Isi room.limit = true kalau hasilnya batas waktu pemain.
// autoPlay = room -> menjalankan satu langkah otomatis
// gameMove = (S, seat, m) -> { ok } atau { err }, atau undefined kalau bukan langkah permainan ini
import { shuffle } from '../cards/shuffle.js';
import { cleanAvatar, LOCAL } from '../avatar/avatar.js';
import { EMOTES } from './emotes.js';

const BOTS = ['Om Nus', 'Mama Lin', 'Kaka Ento', 'Usi Deli', 'Bung Rio', 'Tante Meri'];
export const AWAY_MS = 30000;
export const cleanName = (n) =>
  String(n ?? '')
    .replace(/\p{C}/gu, '')
    .trim()
    .slice(0, 14) || 'Tamu';
export const isAuto = (s) => s.bot || s.away;

// Obrolan: pesan { i nomor, s kursi, n nama, t teks } atau { ..., e nomor emot }. Yang disimpan hanya yang terbaru.
const KEEP = 40;
const TEXT = 120;
const BURST = 5;
const BURST_MS = 6000;
const social = (room) => {
  room.chat ??= [];
  room.cid ??= 0;
  room.said ??= [[], [], [], []];
  room.from ??= [0, 0, 0, 0];
  return room;
};
function say(room, seat, m, now) {
  social(room);
  const e = Number.isInteger(m.e) && EMOTES[m.e] ? m.e : undefined;
  const t =
    e === undefined &&
    [
      ...String(m.t ?? '')
        .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, ' ')
        .trim()
    ]
      .slice(0, TEXT)
      .join('');
  if (e === undefined && !t) {
    return { err: 'Pesannya kosong.' };
  }
  const recent = room.said[seat].filter((x) => now - x < BURST_MS);
  if (recent.length >= BURST) {
    return { err: 'Pelan-pelan, tunggu sebentar.' };
  }
  room.said[seat] = [...recent, now];
  room.chat = [
    ...room.chat,
    { i: ++room.cid, s: seat, n: room.S.seats[seat].name, ...(e === undefined ? { t } : { e }) }
  ].slice(-KEEP);
  room.v++;
  return { ok: true };
}
// Obrolan suara: voice[kursi] = { id, mic, bad }, bad = kursi yang tidak bisa ia sambungi langsung. sig = pesan perkenalan WebRTC antar dua pemain, dibuang sesudah SIG_MS.
const SIG_MS = 20000;
const SIG_KEEP = 24;
const SIG_LEN = 11000;
const okId = (x) => typeof x === 'string' && /^[\w-]{4,40}$/.test(x);
const trim = (room, now) => {
  if (room.sig?.length) {
    room.sig = room.sig.filter((g) => now - g.at < SIG_MS).slice(-SIG_KEEP);
  }
};
function voice(room, seat, m, now) {
  room.voice ??= [null, null, null, null];
  room.sig ??= [];
  trim(room, now);
  if (m.a === 'voice') {
    room.voice[seat] = okId(m.id)
      ? {
          id: m.id,
          mic: !!m.mic,
          bad: [0, 1, 2, 3].filter((i) => i !== seat && Array.isArray(m.bad) && m.bad.includes(i))
        }
      : null;
  } else {
    const { to, d } = m;
    // lawan bicara sudah pergi
    if (
      !room.voice[seat] ||
      room.voice[seat].id !== m.id ||
      !Number.isInteger(to) ||
      to === seat ||
      !room.voice[to] ||
      room.voice[to].id !== m.pid
    ) {
      return { ok: true };
    }
    if (
      !['offer', 'answer'].includes(d?.k) ||
      !Number.isInteger(d.n) ||
      typeof d.sdp !== 'string' ||
      d.sdp.length > SIG_LEN
    ) {
      return { err: 'Sambungan suara tidak valid.' };
    }
    room.sid = (room.sid || 0) + 1;
    room.sig = [
      ...room.sig.filter((g) => g.from !== seat || g.to !== to),
      {
        i: room.sid,
        at: now,
        from: seat,
        to,
        id: m.id,
        pid: m.pid,
        d: { k: d.k, n: d.n, sdp: d.sdp }
      }
    ];
  }
  room.v++;
  return { ok: true };
}

const humans = (S) => S.seats.filter((s) => !isAuto(s)).length;
// Pemilik ruang tetap sampai ia keluar. Selama ia terputus, pemain lain yang hadir memegang kendali sementara.
export const hostSeat = (room) => {
  const { seats } = room.S;
  const o = room.owner ?? 0;
  if (!isAuto(seats[o])) {
    return o;
  }
  const i = seats.findIndex((s) => !isAuto(s));
  return i < 0 ? o : i;
};
export const empty = (room) => room.S.seats.every((s) => s.bot); // tidak ada manusia lagi: ruang dihapus

export function createRoomModule({ game, E, autoDelay, autoPlay, gameMove }) {
  function createRoom({ cfg, name, av, token = null, code = null, now }) {
    const bots = shuffle([...BOTS]).slice(0, 3);
    const looks = LOCAL.filter((a) => String(a) !== String(cleanAvatar(av))); // bot tidak kembar dengan pembuat ruang
    const S = E.newMatch(cfg, [
      { name: cleanName(name), av: cleanAvatar(av), bot: false },
      ...bots.map((n, i) => ({ name: n, botName: n, av: looks[i], botAv: looks[i], bot: true }))
    ]);
    S.seats[0].botAv = LOCAL[3];
    S.seats[0].botName = BOTS.find((n) => !bots.includes(n));
    return {
      game,
      S,
      code,
      tokens: [token, null, null, null],
      seen: [now, 0, 0, 0],
      owner: 0,
      due: null,
      limit: false,
      v: 1
    };
  }
  // Kapan langkah otomatis berikutnya, dan apakah itu batas waktu pemain (limit) atau giliran bot.
  function schedule(room, now) {
    const { S } = room;
    room.limit = false;
    const ms = autoDelay(room, now, !!room.code && humans(S) > 1 && S.cfg.timer * 1000);
    room.due = ms && now + Math.round(ms);
    trim(room, now);
    room.v++;
  }

  // Menjalankan paling banyak satu langkah otomatis yang sudah jatuh tempo. true bila ada perubahan.
  function tick(room, now) {
    let changed = false;
    if (room.code) {
      room.S.seats.forEach((s, i) => {
        if (!s.bot && !s.away && now - room.seen[i] > AWAY_MS) {
          s.away = true;
          changed = true;
        }
      });
    }
    if (changed) {
      schedule(room, now);
    }
    if (room.due && now >= room.due) {
      autoPlay(room);
      schedule(room, now);
      changed = true;
    }
    return changed;
  }
  function touch(room, seat, now) {
    // pemain masih ada; true bila perlu disimpan
    const s = room.S.seats[seat];
    if (s.away) {
      s.away = false;
      room.seen[seat] = now;
      schedule(room, now);
      return true;
    }
    if (now - room.seen[seat] > AWAY_MS / 3) {
      room.seen[seat] = now;
      return true;
    }
    return false;
  }
  function act(room, seat, m, now) {
    // tanpa menyentuh batas waktu
    if (m?.a === 'avatar') {
      room.S.seats[seat].av = cleanAvatar(m.av);
      room.v++;
      return { ok: true };
    }
    if (m?.a === 'say') {
      return say(room, seat, m, now);
    }
    if (m?.a === 'voice' || m?.a === 'sig') {
      return voice(room, seat, m, now);
    }
    const { S } = room;
    const host = seat === hostSeat(room);
    let r = { ok: true };
    const mine = gameMove(S, seat, m ?? {});
    if (mine) {
      r = mine;
    } else if (m?.a === 'cfg' && host && S.phase === 'lobby') {
      S.cfg = E.cleanCfg(m.cfg);
    } else if (m?.a === 'next' && host && (S.phase === 'lobby' || S.phase === 'end')) {
      E.deal(S);
    } else if (m?.a === 'again' && host && S.phase === 'over') {
      // kembali ke lobby, semua pemain tetap di kursinya
      room.S = E.newMatch(S.cfg, S.seats);
      E.deal(room.S);
    } else if (m?.a === 'reset' && host && S.phase !== 'lobby') {
      // kembali ke lobby, semua pemain tetap di kursinya
      room.S = E.newMatch(S.cfg, S.seats);
    } else {
      r = { err: 'Tidak bisa sekarang.' };
    }
    if (r.ok) {
      schedule(room, now);
    }
    return r;
  }
  function join(room, name, token, now, av) {
    // menempati kursi bot, boleh juga di tengah permainan
    const i = room.S.seats.findIndex((s) => s.bot);
    if (i < 0) {
      return -1;
    }
    room.S.seats[i] = {
      name: cleanName(name),
      av: cleanAvatar(av),
      botName: room.S.seats[i].botName,
      botAv: room.S.seats[i].botAv,
      bot: false
    };
    room.tokens[i] = token;
    room.seen[i] = now;
    social(room).from[i] = room.cid;
    room.said[i] = []; // obrolan sebelum ia datang tidak ikut terkirim
    schedule(room, now);
    return i;
  }
  function leave(room, seat, now) {
    const s = room.S.seats[seat];
    room.S.seats[seat] = {
      name: s.botName,
      botName: s.botName,
      av: s.botAv,
      botAv: s.botAv,
      bot: true
    };
    room.tokens[seat] = null;
    if (room.voice) {
      room.voice[seat] = null;
    }
    if (seat === (room.owner ?? 0)) {
      const next = (f) => [1, 2, 3].map((k) => (seat + k) % 4).find((i) => f(room.S.seats[i]));
      room.owner = next((s) => !isAuto(s)) ?? next((s) => !s.bot) ?? seat;
    }
    schedule(room, now);
  }
  function view(room, seat, now, heard = 0, sig = 0) {
    // heard dan sig: nomor pesan terakhir yang sudah diterima pemain
    const { S } = room;
    const wait = room.due && Math.max(0, room.due - now);
    return {
      ...E.publicView(S),
      ...E.privateView(S, seat),
      v: room.v,
      code: room.code,
      host: hostSeat(room),
      wait,
      limit: room.limit,
      chat: social(room).chat.filter((m) => m.i > heard && m.i > room.from[seat]),
      voice: (room.voice || []).map((x, i) => (S.seats[i].away ? null : x)),
      sig: (room.sig || []).filter((g) => g.to === seat && g.i > sig && now - g.at < SIG_MS)
    };
  }

  return { createRoom, tick, touch, act, join, leave, view, hostSeat, empty, cleanName };
}
