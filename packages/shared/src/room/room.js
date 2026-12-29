// Ruang permainan untuk semua permainan: kursi, bot pengganti, kepemilikan, batas waktu, obrolan, dan suara. Tanpa DOM dan tanpa timer sendiri: pemanggil memberi waktu `now`.
// Dipakai di server (packages/server) untuk main bersama, dan di browser untuk main lawan bot.
//
// createRoomModule({ game, E, autoDelay, autoPlay, gameMove }) menghasilkan modul ruang sebuah permainan. Yang khusus permainan itu:
// game     = nama permainan, disimpan di ruang supaya server tahu aturan mana yang dipakai
// E        = mesin aturan: newMatch(cfg, seats), deal(S), cleanCfg(c), publicView(S), privateView(S, seat). Keadaan S punya seats, cfg, phase, turn.
// autoDelay = (room, now, limit) -> milidetik sampai langkah otomatis berikutnya, atau null. limit = batas waktu giliran dalam milidetik, false kalau tidak berlaku. Isi room.limit = true kalau hasilnya batas waktu pemain.
// autoPlay = room -> menjalankan satu langkah otomatis
// gameMove = (S, seat, m) -> { ok } atau { err }, atau undefined kalau bukan langkah permainan ini
// upgrade  = room -> ruang tersimpan yang field-nya sudah diterjemahkan ke nama terbaru. Boleh kosong kalau belum pernah berubah.
import { shuffle } from '../cards/shuffle.js';
import { cleanAvatar, LOCAL } from '../avatar/avatar.js';
import { say, withChat } from './room-chat.js';
import { SIG_MS, dropOldSignals, updateVoice } from './room-voice.js';

const BOTS = ['Om Nus', 'Mama Lin', 'Kaka Ento', 'Usi Deli', 'Bung Rio', 'Tante Meri'];
export const AWAY_MS = 30000;
export const cleanName = (n) =>
  String(n ?? '')
    .replace(/\p{C}/gu, '')
    .trim()
    .slice(0, 14) || 'Tamu';
export const isAuto = (s) => s.bot || s.away;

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

export function createRoomModule({
  game,
  E,
  autoDelay,
  autoPlay,
  gameMove,
  upgrade = (room) => room
}) {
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
    dropOldSignals(room, now);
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
  // Perintah pemilik ruang. true kalau dijalankan.
  function hostCommand(room, m) {
    const { S } = room;
    if (m.a === 'cfg' && S.phase === 'lobby') {
      S.cfg = E.cleanCfg(m.cfg);
      return true;
    }
    if (m.a === 'next' && (S.phase === 'lobby' || S.phase === 'end')) {
      E.deal(S);
      return true;
    }
    if (m.a === 'again' && S.phase === 'over') {
      room.S = E.newMatch(S.cfg, S.seats);
      E.deal(room.S);
      return true;
    }
    // kembali ke lobby, semua pemain tetap di kursinya
    if (m.a === 'reset' && S.phase !== 'lobby') {
      room.S = E.newMatch(S.cfg, S.seats);
      return true;
    }
    return false;
  }
  // Perintah yang tidak menyentuh batas waktu giliran, atau undefined kalau bukan.
  function socialCommand(room, seat, m, now) {
    if (m.a === 'avatar') {
      room.S.seats[seat].av = cleanAvatar(m.av);
      room.v++;
      return { ok: true };
    }
    if (m.a === 'say') {
      return say(room, seat, m, now);
    }
    if (m.a === 'voice' || m.a === 'sig') {
      return updateVoice(room, seat, m, now);
    }
  }
  function act(room, seat, input, now) {
    const m = input ?? {};
    const social = socialCommand(room, seat, m, now);
    if (social) {
      return social;
    }
    let result = gameMove(room.S, seat, m);
    if (!result) {
      const done = seat === hostSeat(room) && hostCommand(room, m);
      result = done ? { ok: true } : { err: 'Tidak bisa sekarang.' };
    }
    if (result.ok) {
      schedule(room, now);
    }
    return result;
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
    withChat(room).from[i] = room.cid;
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
      chat: withChat(room).chat.filter((m) => m.i > heard && m.i > room.from[seat]),
      voice: (room.voice || []).map((x, i) => (S.seats[i].away ? null : x)),
      sig: (room.sig || []).filter((g) => g.to === seat && g.i > sig && now - g.at < SIG_MS)
    };
  }

  return { createRoom, tick, touch, act, join, leave, view, hostSeat, empty, cleanName, upgrade };
}
