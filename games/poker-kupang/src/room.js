// Ruang Poker Kupang: jeda dan langkah otomatis yang khusus permainan ini. Kursi, obrolan, dan kepemilikan ada di @dudumain/shared/room/room.js.
import * as E from './engine.js';
import { chooseMove, chooseGift } from './bot.js';
import { createRoomModule, isAuto, cleanName, AWAY_MS } from '@dudumain/shared/room/room.js';
export { cleanName, AWAY_MS };

export const STUCK_MS = 1800; // jeda sebelum auto skip, supaya pemain sempat membaca alasannya
// waktu memutuskan kocok ulang, dan lama kartu peminta ditunjukkan
export const ASK_MS = 10000;
export const SHOWN_MS = 5000;
// lama fase buang kartu 3: kartu dibagi dulu, lalu semua 3 dilempar ke meja dan sempat dibaca
export const DISCARD_MS = 4600;

// Batas akhir minta kocok ulang tetap walau ada pemain yang menjawab, datang, atau pergi.
function redealDelay(S, now) {
  const asking = S.phase === 'ask';
  S.until ??= now + (asking ? ASK_MS : SHOWN_MS);
  const left = Math.max(1, S.until - now);
  const botAsked = asking && S.ask.some((s) => isAuto(S.seats[s]));
  return botAsked ? Math.min(left, 2200) : left;
}
// Pemain tidak punya kartu yang bisa melawan, dan Auto skip menyala.
const isStuck = (S) =>
  S.pile && S.cfg.autoSkip && !E.legalPlays(turnInfo(S), S.hands[S.turn]).length;

function autoDelay(room, now, limit) {
  const { S } = room;
  const auto = isAuto(S.seats[S.turn]);
  switch (S.phase) {
    case 'ask':
    case 'shown':
      return redealDelay(S, now);
    case 'discard':
      return DISCARD_MS;
    case 'gift':
      if (auto || E.giftOptions(S.hands[S.turn]).length === 1) {
        return 2600;
      }
      break;
    case 'play':
      if (auto) {
        return 950 + Math.random() * 700 + (S.pile ? 0 : 500);
      }
      if (isStuck(S)) {
        return STUCK_MS;
      }
      break;
    default:
      return null;
  }
  if (!limit) {
    return null;
  }
  room.limit = true;
  return limit;
}
export const turnInfo = (S) => ({
  cfg: S.cfg,
  pile: S.pile,
  round: S.round,
  opening: S.opening,
  counts: S.hands.map((h) => h.length),
  me: S.turn,
  passed: S.passed,
  order: S.order,
  gone: S.gone
});
function autoPlay({ S, limit }) {
  if (S.phase === 'ask') {
    const bot = S.ask.find((s) => isAuto(S.seats[s]));
    return bot === undefined
      ? S.ask.forEach((s) => E.answerRedeal(S, s, false))
      : E.answerRedeal(S, bot, true);
  }
  if (S.phase === 'shown') {
    return E.finishShown(S);
  }
  if (S.phase === 'discard') {
    return E.finishDiscard(S);
  }
  if (S.phase === 'gift') {
    return E.giveGift(S, S.turn, chooseGift(S.hands[S.turn], S.cfg));
  }
  if (limit) {
    // pemain kehabisan waktu: skip. Pembuka tidak bisa skip, jadi kartu satuan terkecilnya yang turun
    if (S.pile) {
      return E.pass(S, S.turn);
    }
    const low = E.legalPlays(turnInfo(S), S.hands[S.turn])
      .filter((c) => c.length === 1)
      .sort((a, b) => E.rank(a[0]) - E.rank(b[0]))[0];
    if (low) {
      return E.play(S, S.turn, low);
    }
  }
  const m = chooseMove(turnInfo(S), S.hands[S.turn], S.seats[S.turn].bot ? S.cfg.bot : 'medium'); // yang terputus dimainkan bot medium
  return m ? E.play(S, S.turn, m) : E.pass(S, S.turn);
}
function gameMove(S, seat, m) {
  if (m.a === 'play') {
    return E.play(S, seat, m.c);
  }
  if (m.a === 'pass') {
    return E.pass(S, seat);
  }
  if (m.a === 'redeal') {
    return E.answerRedeal(S, seat, m.yes === true);
  }
  if (m.a === 'gift') {
    return E.giveGift(S, seat, m.c);
  }
}

export const { createRoom, tick, touch, act, join, leave, view, hostSeat, empty, upgrade } =
  createRoomModule({
    game: 'kupang',
    E,
    autoDelay,
    autoPlay,
    gameMove
  });
