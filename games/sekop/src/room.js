// Ruang 7 Sekop: jeda dan langkah otomatis yang khusus permainan ini. Kursi, obrolan, dan kepemilikan ada di @dudumain/bersama/ruang.js.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import { buatRuang, isAuto } from '@dudumain/bersama/ruang.js';

function jeda(room, now, limit) {
  const { S } = room;
  if (S.phase !== 'play') {
    return null;
  }
  if (isAuto(S.seats[S.turn])) {
    return 1000 + Math.random() * 700;
  }
  if (limit) {
    room.limit = true;
    return limit;
  }
  return null;
}
export const turnInfo = (S) => ({
  meja: S.meja,
  pembuka: S.pembuka,
  counts: S.hands.map((h) => h.length),
  tertutup: S.tutup.map((t) => t.length),
  tanpa: S.tanpa,
  tutupku: S.tutup[S.turn],
  me: S.turn
});
// Bot, pemain yang terputus, dan pemain yang kehabisan waktu. Tidak ada skip di 7 Sekop, jadi selalu ada kartu yang turun atau ditutup.
function otomatis({ S }) {
  const s = S.seats[S.turn];
  return E.play(S, S.turn, chooseMove(turnInfo(S), S.hands[S.turn], s.bot ? S.cfg.bot : 'medium'));
}
function langkah(S, seat, m) {
  if (m.a === 'play') {
    return E.play(S, seat, { c: m.c, sisi: m.sisi });
  }
  if (m.a === 'tutup') {
    return E.play(S, seat, { c: m.c, tutup: true });
  }
}

export const { createRoom, tick, touch, act, join, leave, view, hostSeat, empty } = buatRuang({
  game: 'sekop',
  E,
  jeda,
  otomatis,
  langkah
});
