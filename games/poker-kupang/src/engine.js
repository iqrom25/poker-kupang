// Mesin aturan Poker Kupang. Murni data (bisa di-JSON), tanpa DOM, dipakai host, klien, bot, dan tes.
import {
  SUITS,
  SUIT_NAMES,
  JOKER_BLACK,
  JOKER_RED,
  isJoker,
  rank,
  suit,
  isRed,
  rankLabel,
  cardLabel
} from '@dudumain/shared/cards/deck.js';
import { ARENAS } from '@dudumain/shared/scene/arenas.js';
import { cleanCfg } from './config.js';
import { C4, check } from './combos.js';
import { shuffle, randomInt } from '@dudumain/shared/cards/shuffle.js';
export * from './config.js';
export * from './combos.js';
export { shuffle, randomInt };
export {
  SUITS,
  SUIT_NAMES,
  JOKER_BLACK,
  JOKER_RED,
  isJoker,
  rank,
  suit,
  isRed,
  rankLabel,
  cardLabel,
  ARENAS
};

export function newMatch(cfg, seats) {
  return {
    cfg: cleanCfg(cfg),
    seats,
    round: 0,
    scores: [0, 0, 0, 0],
    wins: [0, 0, 0, 0],
    prev: null,
    phase: 'lobby',
    seq: 0,
    hands: [[], [], [], []],
    turn: 0,
    pile: null,
    trick: [],
    passed: [false, false, false, false],
    order: [],
    threes: null,
    gift: null,
    opening: false,
    deals: 0,
    gone: [],
    ask: [],
    shown: null,
    until: null
  };
}

export const canRedeal = (hand) =>
  !hand.some((c) => (rank(c) >= 11 && rank(c) <= 13) || isJoker(c));
export function deal(S) {
  S.round++;
  share(S);
}
function share(S) {
  // membagi kartu untuk ronde ini; dipanggil lagi kalau dikocok ulang
  const { cfg } = S;
  const deck = shuffle(Array.from({ length: cfg.joker ? 54 : 52 }, (_, i) => i)); // selalu mulai dari setumpuk kartu baru, tidak bergantung ronde sebelumnya
  const n = [13, 13, 13, 13];
  if (cfg.joker) {
    // sisa 2 kartu jatuh ke dua pemain acak; jumlah 14 tidak membocorkan siapa pemegang joker
    const a = randomInt(4);
    n[a]++;
    n[(a + 1 + randomInt(3)) % 4]++;
  }
  const gift = cfg.penalty && S.prev;
  if (gift) {
    n[S.prev[0]]--;
    n[S.prev[3]]++;
  }
  S.hands = n.map((k) => deck.splice(0, k));
  S.deals = (S.deals || 0) + 1;
  S.pile = null;
  S.trick = [];
  S.order = [];
  S.gone = []; // gone: kartu yang sudah keluar, diketahui semua pemain
  S.threes = null;
  S.gift = null;
  S.passed = [false, false, false, false];
  S.opening = true;
  S.shown = null;
  S.until = null;
  S.turn = 0; // giliran belum ditentukan, supaya pemegang 4♣ tidak bocor
  S.ask = cfg.redeal ? [0, 1, 2, 3].filter((s) => canRedeal(S.hands[s])) : [];
  if (S.ask.length) {
    S.phase = 'ask';
    S.seq++;
  } else {
    begin(S);
  }
}
function begin(S) {
  // kartu sudah pasti: buang 3, hukuman juara 4, atau langsung main
  const gift = S.cfg.penalty && S.prev;
  S.until = null;
  if (S.round === 1) {
    S.phase = 'discard';
    S.threes = S.hands.map((h) => h.filter((c) => rank(c) === 3));
    S.turn = S.hands.findIndex((h) => h.includes(C4));
  } else {
    S.turn = S.prev[0];
    S.phase = gift ? 'gift' : 'play';
    if (gift) {
      S.gift = { from: S.prev[3], to: S.prev[0], card: null };
      S.turn = S.prev[3];
    }
  }
  S.seq++;
}
// Jawaban pemain yang boleh minta kocok ulang. Kartu peminta ditunjukkan ke semua pemain (fase 'shown') sebelum dikocok.
export function answerRedeal(S, seat, yes) {
  if (S.phase !== 'ask' || !S.ask.includes(seat)) {
    return { err: 'Tidak bisa minta kocok ulang sekarang.' };
  }
  if (yes) {
    S.shown = { by: seat, cards: [...S.hands[seat]].sort((a, b) => a - b) };
    S.phase = 'shown';
    S.ask = [];
    S.until = null;
    S.seq++;
  } else {
    S.ask = S.ask.filter((s) => s !== seat);
    if (!S.ask.length) {
      begin(S);
    }
  }
  return { ok: true };
}
export function finishShown(S) {
  if (S.phase === 'shown') {
    share(S);
  }
}
export function finishDiscard(S) {
  if (S.phase !== 'discard') {
    return;
  }
  S.hands = S.hands.map((h) => h.filter((c) => rank(c) !== 3));
  S.gone = [0, 1, 2, 3];
  S.phase = 'play';
  S.seq++;
}
export function giftOptions(hand) {
  const m = Math.max(...hand.map(rank));
  return hand.filter((c) => rank(c) === m);
}
export function giveGift(S, seat, card) {
  if (S.phase !== 'gift' || seat !== S.gift.from || !giftOptions(S.hands[seat]).includes(card)) {
    return { err: 'Pilih salah satu kartu terbesarmu.' };
  }
  S.hands[seat] = S.hands[seat].filter((c) => c !== card);
  S.hands[S.gift.to].push(card);
  S.gift.card = card;
  S.turn = S.gift.to;
  S.phase = 'play';
  S.seq++;
  return { ok: true };
}

const active = (S, s) => S.hands[s].length > 0;
function advance(S, from) {
  for (let k = 1; k <= 4; k++) {
    const s = (from + k) % 4;
    if (active(S, s) && s !== S.pile.by && !S.passed[s]) {
      S.turn = s;
      return;
    }
  }
  // tidak ada lagi yang bisa melawan (yang skip menunggu meja bersih): meja bersih, pemilik kartu terakhir membuka lagi (atau pemain berikutnya bila dia sudah habis)
  let lead = S.pile.by;
  while (!active(S, lead)) {
    lead = (lead + 1) % 4;
  }
  S.pile = null;
  S.trick = [];
  S.passed = [false, false, false, false];
  S.turn = lead;
}

export function play(S, seat, cards) {
  if (S.phase !== 'play' || S.turn !== seat) {
    return { err: 'Belum giliranmu.' };
  }
  const r = check(S, S.hands[seat], cards);
  if (r.err) {
    return r;
  }
  const sorted = [...cards].sort((a, b) => a - b);
  S.hands[seat] = S.hands[seat].filter((c) => !cards.includes(c));
  S.pile = { ...r.play, by: seat };
  S.trick.push({ by: seat, cards: sorted });
  S.gone?.push(...sorted);
  S.opening = false;
  S.seq++;
  if (!active(S, seat)) {
    S.order.push(seat);
    if (S.order.length === 3) {
      return endRound(S);
    }
  }
  advance(S, seat);
  return { ok: true };
}
export function pass(S, seat) {
  if (S.phase !== 'play' || S.turn !== seat) {
    return { err: 'Belum giliranmu.' };
  }
  if (!S.pile) {
    return { err: 'Kamu pembuka, tidak bisa skip.' };
  }
  S.passed[seat] = true;
  S.seq++;
  advance(S, seat);
  return { ok: true };
}
export const deadFine = (cfg, hand) =>
  cfg.joker && cfg.end !== 'endless' ? hand.filter(isJoker).length * cfg.dead : 0;
function endRound(S) {
  S.order.push([0, 1, 2, 3].find((s) => !S.order.includes(s)));
  const pts = S.cfg.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0];
  if (S.cfg.end !== 'endless') {
    S.order.forEach((s, i) => (S.scores[s] += pts[i]));
  }
  S.scores[S.order[3]] -= deadFine(S.cfg, S.hands[S.order[3]]);
  S.wins[S.order[0]]++;
  S.prev = [...S.order];
  const c = S.cfg;
  S.phase =
    (c.end === 'rounds' && S.round >= c.rounds) ||
    (c.end === 'points' && Math.max(...S.scores) >= c.target)
      ? 'over'
      : 'end';
  return { ok: true };
}

// Yang boleh dilihat semua orang, dan yang hanya boleh dilihat satu kursi.
export function publicView(S) {
  return {
    cfg: S.cfg,
    seats: S.seats.map((s) => ({ name: s.name, bot: !!s.bot, away: !!s.away, av: s.av })),
    round: S.round,
    scores: S.scores,
    wins: S.wins,
    phase: S.phase,
    seq: S.seq,
    turn: S.turn,
    pile: S.pile,
    trick: S.trick.slice(-4),
    passed: S.passed,
    order: S.order,
    opening: S.opening,
    deals: S.deals,
    shown: S.phase === 'shown' ? S.shown : null,
    threes: S.phase === 'discard' ? S.threes : null,
    gift: S.gift && { from: S.gift.from, to: S.gift.to, done: S.gift.card !== null },
    counts: S.hands.map((h) => h.length),
    left: S.phase === 'end' || S.phase === 'over' ? S.hands[S.order[3]] : null
  };
}
export function privateView(S, seat) {
  return {
    me: seat,
    hand: S.hands[seat],
    ask: S.phase === 'ask' && S.ask.includes(seat),
    giftCard: S.gift && (S.gift.from === seat || S.gift.to === seat) ? S.gift.card : null
  };
}
