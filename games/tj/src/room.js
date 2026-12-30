// Ruang TJ: jeda dan langkah otomatis yang khusus permainan ini. Kursi, obrolan, dan kepemilikan ada di @dudumain/shared/room/room.js.
import * as E from './engine.js';
import { chooseMove } from './bot.js';
import { createRoomModule, isAuto } from '@dudumain/shared/room/room.js';

// Bot mengambil lalu membuang, dengan jeda supaya kedua geraknya sempat terlihat.
const BOT_MS = { draw: 900, discard: 1100 };
const BOT_EXTRA_MS = 500;
// Lama joker terlihat kalau harus dihafal: 5 detik, ditambah waktu sampai kartunya tampil di layar semua pemain.
export const PEEK_MS = 6500;

function autoDelay(room, now, limit) {
  const { S } = room;
  if (S.phase === 'peek') {
    S.until ??= now + PEEK_MS; // tetap walau ada pemain yang datang atau pergi
    return Math.max(1, S.until - now);
  }
  if (S.phase !== 'play') {
    return null;
  }
  if (isAuto(S.seats[S.turn])) {
    return BOT_MS[S.step] + Math.random() * BOT_EXTRA_MS;
  }
  if (limit) {
    room.limit = true;
    return limit;
  }
  return null;
}
export const turnInfo = (S) => ({
  cfg: S.cfg,
  open: S.open,
  discards: S.discards,
  known: S.known,
  stockCount: S.stock.length,
  turn: S.turn,
  step: S.step,
  drawn: S.drawn
});
function gameMove(S, seat, m) {
  if (m.a === 'draw') {
    return E.draw(S, seat, m.from);
  }
  if (m.a === 'discard') {
    return E.discard(S, seat, m.c);
  }
}
// Bot, pemain yang terputus, dan pemain yang kehabisan waktu.
function autoPlay({ S }) {
  if (S.phase === 'peek') {
    return E.closeJoker(S);
  }
  const s = S.seats[S.turn];
  const level = s.bot ? S.cfg.bot : 'medium';
  return gameMove(S, S.turn, chooseMove(turnInfo(S), S.hands[S.turn], level));
}

export const { createRoom, tick, touch, act, join, leave, view, hostSeat, empty, upgrade } =
  createRoomModule({ game: 'tj', E, autoDelay, autoPlay, gameMove });
