// Ruang 7 Sekop: jeda dan langkah otomatis yang khusus permainan ini. Kursi, obrolan, dan kepemilikan ada di @dudumain/shared/room/room.js.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import { upgradeRoom, legacyView, upgradeMove } from './legacy.js';
import { createRoomModule, isAuto } from '@dudumain/shared/room/room.js';

function autoDelay(room, now, limit) {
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
  board: S.board,
  opening: S.opening,
  counts: S.hands.map((h) => h.length),
  closedCounts: S.closed.map((t) => t.length),
  missing: S.missing,
  myClosed: S.closed[S.turn],
  me: S.turn
});
// Bot, pemain yang terputus, dan pemain yang kehabisan waktu. Tidak ada skip di 7 Sekop, jadi selalu ada kartu yang turun atau ditutup.
function autoPlay({ S }) {
  const s = S.seats[S.turn];
  return E.play(S, S.turn, chooseMove(turnInfo(S), S.hands[S.turn], s.bot ? S.cfg.bot : 'medium'));
}
function gameMove(S, seat, input) {
  const m = upgradeMove(input);
  if (m.a === 'play') {
    return E.play(S, seat, { c: m.c, side: m.side });
  }
  if (m.a === 'close') {
    return E.play(S, seat, { c: m.c, closed: true });
  }
}

export { legacyView };
export const { createRoom, tick, touch, act, join, leave, view, hostSeat, empty, upgrade } =
  createRoomModule({
    game: 'sekop',
    E,
    autoDelay,
    autoPlay,
    gameMove,
    upgrade: upgradeRoom
  });
