// Mesin aturan TJ. Murni data (bisa di-JSON), tanpa DOM, dipakai host, klien, bot, dan tes.
import { SUITS, suit, isRed, cardLabel } from '@dudumain/shared/cards/deck.js';
import { randomInt, shuffle } from '@dudumain/shared/cards/shuffle.js';
import { placings, scoreRound } from '@dudumain/shared/room/scoring.js';
import { ARENAS } from '@dudumain/shared/scene/arenas.js';
import { arrange, isComplete, isJoker } from './combos.js';
import { cleanCfg } from './config.js';
export * from './config.js';
export * from './combos.js';
export { SUITS, suit, isRed, cardLabel, ARENAS, placings };

export const HAND_SIZE = 7;
const SEATS = [0, 1, 2, 3];
const previousSeat = (seat) => (seat + 3) % 4;

export function newMatch(cfg, seats) {
  return {
    cfg: cleanCfg(cfg),
    seats,
    round: 0,
    scores: [0, 0, 0, 0],
    wins: [0, 0, 0, 0],
    phase: 'lobby',
    seq: 0,
    turn: 0,
    ...emptyTable()
  };
}
const emptyTable = () => ({
  hands: [[], [], [], []],
  stock: [], // tumpukan tertutup, yang diambil dari ujung belakang
  open: null, // kartu terbuka. Tiga kartu lain yang seangka dengannya menjadi joker
  discards: [[], [], [], []], // kartu yang dibuang tiap pemain, yang terbaru di belakang
  known: [[], [], [], []], // kartu yang semua orang tahu ada di tangan tiap pemain, karena diambil dari buangan
  step: 'draw', // 'draw': harus mengambil kartu | 'discard': harus membuang kartu
  drawn: null, // kartu yang baru diambil: { c, from: 'stock' | 'discard' }
  until: null, // batas akhir fase 'peek', diisi oleh ruang
  result: null,
  last: null
});

// Pembuka ronde: acak di ronde pertama, sesudah itu juara 1 ronde sebelumnya. Kalau juaranya beberapa, diundi di antara mereka.
function pickStarter({ result }) {
  const candidates = result ? SEATS.filter((s) => result.places[s] === 1) : SEATS;
  return candidates[randomInt(candidates.length)];
}
export function deal(S) {
  const starter = pickStarter(S);
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i));
  Object.assign(S, emptyTable());
  S.round++;
  S.hands = SEATS.map(() => deck.splice(0, HAND_SIZE));
  S.open = deck.pop();
  S.stock = deck;
  S.turn = starter;
  S.phase = S.cfg.hideJoker ? 'peek' : 'play'; // 'peek': semua pemain melihat jokernya dulu, belum ada yang boleh jalan
  S.seq++;
  // 7 kartu awal yang langsung jadi menang saat itu juga
  if (S.hands.some((hand) => isComplete(hand, S.open))) {
    finishRound(S, 'dealt');
  }
}

// Joker sudah cukup lama terlihat: kartunya ditutup dan permainan dimulai.
export function closeJoker(S) {
  S.phase = 'play';
  S.until = null;
  S.seq++;
  return { ok: true };
}
const jokerHidden = (S) => S.cfg.hideJoker && S.phase === 'play';

// Buangan yang boleh diambil pemain yang sedang giliran: hanya yang terbaru dari pemain tepat sebelumnya. undefined kalau belum ada.
export const offeredCard = (t) => t.discards[previousSeat(t.turn)].at(-1);

export function draw(S, seat, from) {
  if (S.phase !== 'play' || S.turn !== seat) {
    return { err: 'Belum giliranmu.' };
  }
  if (S.step !== 'draw') {
    return { err: 'Kamu sudah mengambil kartu. Buang 1 kartu.' };
  }
  if (from !== 'stock' && from !== 'discard') {
    return { err: 'Ambil dari tumpukan atau dari buangan.' };
  }
  if (from === 'discard' && offeredCard(S) === undefined) {
    return { err: 'Belum ada buangan yang bisa diambil.' };
  }
  const pile = from === 'stock' ? S.stock : S.discards[previousSeat(seat)];
  const c = pile.pop();
  S.hands[seat] = [...S.hands[seat], c];
  if (from === 'discard') {
    S.known[seat].push(c);
  }
  S.drawn = { c, from };
  S.step = 'discard';
  S.last = { by: seat, a: 'draw', from };
  S.seq++;
  return { ok: true };
}

// Saat joker harus dihafal, membuangnya selalu boleh. Kalau ditolak, penolakannya membocorkan kartu mana yang joker.
export const canDiscardJoker = (cfg) => cfg.discardJoker || cfg.hideJoker;

// Alasan kartu c tidak boleh dibuang, atau null. t = keadaan S atau tampilan pemain.
export function discardError(t, hand, c) {
  if (!hand.includes(c)) {
    return 'Kartu itu tidak ada di tanganmu.';
  }
  if (t.drawn?.from === 'discard' && t.drawn.c === c) {
    return 'Kartu yang baru diambil dari buangan tidak bisa langsung dibuang lagi.';
  }
  if (!canDiscardJoker(t.cfg) && isJoker(c, t.open)) {
    return 'Joker tidak boleh dibuang.';
  }
  return null;
}
export const discardable = (t, hand) => hand.filter((c) => !discardError(t, hand, c));

export function discard(S, seat, c) {
  if (S.phase !== 'play' || S.turn !== seat) {
    return { err: 'Belum giliranmu.' };
  }
  if (S.step !== 'discard') {
    return { err: 'Ambil 1 kartu dulu.' };
  }
  const err = discardError(S, S.hands[seat], c);
  if (err) {
    return { err };
  }
  S.hands[seat] = S.hands[seat].filter((x) => x !== c);
  S.known[seat] = S.known[seat].filter((x) => x !== c);
  S.discards[seat].push(c);
  S.drawn = null;
  S.last = { by: seat, a: 'discard', c };
  S.seq++;
  if (isComplete(S.hands[seat], S.open)) {
    return finishRound(S, 'complete');
  }
  if (!S.stock.length) {
    return finishRound(S, 'stock');
  }
  S.turn = (seat + 1) % 4;
  S.step = 'draw';
  return { ok: true };
}

// reason: 'complete' = ada yang menyusun 7 kartu, 'dealt' = 7 kartu awalnya langsung jadi, 'stock' = tumpukan habis.
function finishRound(S, reason) {
  const penalties = S.hands.map((hand) => arrange(hand, S.open).total);
  const places = placings(penalties);
  S.result = { reason, penalties, places, earned: scoreRound(S, places) };
  return { ok: true };
}

// Yang boleh dilihat semua orang, dan yang hanya boleh dilihat satu kursi.
export function publicView(S) {
  const finished = S.phase === 'end' || S.phase === 'over';
  return {
    cfg: S.cfg,
    seats: S.seats.map((s) => ({ name: s.name, bot: !!s.bot, away: !!s.away, av: s.av })),
    round: S.round,
    scores: S.scores,
    wins: S.wins,
    phase: S.phase,
    seq: S.seq,
    turn: S.turn,
    step: S.step,
    open: jokerHidden(S) ? null : S.open,
    discards: S.discards,
    stockCount: S.stock.length,
    last: S.last,
    counts: S.hands.map((h) => h.length),
    result: finished ? { ...S.result, hands: S.hands } : null
  };
}
export function privateView(S, seat) {
  return { me: seat, hand: S.hands[seat], drawn: S.turn === seat ? S.drawn : null };
}
