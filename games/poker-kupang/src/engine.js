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
import { shuffle, randomInt } from '@dudumain/shared/cards/shuffle.js';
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

export const C4 = 5; // 4 keriting
export const TYPE_NAMES = {
  single: 'Satuan',
  pair: '2 daun',
  trips: '3 daun',
  run: 'Seri',
  quad: '4 daun'
};

export const DEFAULT_CFG = {
  arena: 'pantai', // latar tempat main, tidak mengubah aturan
  law3: false, // hukum 3: selama masih memegang kartu 3, kartu terakhir yang keluar harus memuat 3
  joker: false, // pakai 2 joker (54 kartu, dua pemain acak mendapat 14)
  dead: 5, // joker mati tangan: juara 4 yang masih memegang joker dikurangi sekian poin per joker, 0 = tanpa hukuman
  clean: false, // bersih: 2 daun harus sewarna
  penalty: false, // juara 4 memberi kartu terbesar ke juara 1
  redeal: true, // pemain tanpa J, Q, K, dan joker boleh minta kocok ulang sesudah kartu dibagi
  autoSkip: false, // pemain yang tidak punya kartu untuk melawan langsung skip sendiri
  hint: false, // tombol Saran yang memilihkan kartu
  bot: 'medium', // kepintaran bot: easy, medium, hard
  points: 'rank', // 'win': juara 1 = 1 poin | 'rank': 5-3-1-0
  end: 'rounds', // 'rounds': sesudah sekian ronde | 'points': sampai target poin | 'endless' (tanpa hitung poin)
  rounds: 5,
  target: 20,
  timer: 30 // detik per giliran, hanya saat main bersama
};
const CHOICES = {
  arena: ARENAS.map((a) => a[0]),
  law3: [true, false],
  joker: [true, false],
  clean: [true, false],
  penalty: [true, false],
  redeal: [true, false],
  autoSkip: [true, false],
  hint: [true, false],
  bot: ['easy', 'medium', 'hard'],
  points: ['win', 'rank'],
  end: ['rounds', 'points', 'endless'],
  timer: [0, 15, 30, 60]
};
export const LIMITS = { rounds: [1, 100], target: [1, 500], dead: [0, 100] }; // angka bebas dalam rentang ini
export function cleanCfg(c) {
  const o = { ...DEFAULT_CFG };
  for (const k in CHOICES) {
    if (c && CHOICES[k].includes(c[k])) {
      o[k] = c[k];
    }
  }
  for (const k in LIMITS) {
    if (c && Number.isInteger(c[k]) && c[k] >= LIMITS[k][0] && c[k] <= LIMITS[k][1]) {
      o[k] = c[k];
    }
  }
  return o;
}

// Mengenali bentuk sekumpulan kartu. null = bukan kombinasi sah. suits = himpunan gambar (bit), dipakai untuk aturan "gambar harus sama".
export function classify(cards, cfg) {
  const n = cards.length;
  if (!n) {
    return null;
  }
  if (n === 1 && isJoker(cards[0])) {
    return { type: 'single', rank: 16, len: 1, suits: 0, red: isRed(cards[0]) };
  }
  if (cards.some(isJoker)) {
    return null;
  }
  const rs = cards.map(rank).sort((a, b) => a - b);
  const rank_ = rs[n - 1];
  const suits = cards.reduce((m, c) => m | (1 << suit(c)), 0);
  const shape = (type) => ({ type, rank: rank_, len: n, suits });
  if (rs[0] === rank_) {
    return n === 2 && cfg.clean && isRed(cards[0]) !== isRed(cards[1])
      ? null
      : shape(['', 'single', 'pair', 'trips', 'quad'][n]);
  }
  // seri: minimal 3 kartu, satu gambar, paling tinggi K
  return n >= 3 &&
    rank_ <= 13 &&
    (suits & (suits - 1)) === 0 &&
    rs.every((r, i) => !i || r === rs[i - 1] + 1)
    ? shape('run')
    : null;
}

const suitRed = (m) => m === 1 || m === 4;
export function beats(p, pile) {
  // joker hanya kalah oleh 4 daun; sesudahnya meja menjadi 4 daun biasa
  if (pile.rank === 16) {
    return p.type === 'quad';
  }
  if (p.type !== pile.type || p.len !== pile.len || p.rank <= pile.rank) {
    return false;
  }
  return p.rank === 16 ? p.red === suitRed(pile.suits) : p.suits === pile.suits;
}
export const suitsText = (m) => SUITS.filter((_, i) => (m >> i) & 1).join('');

// Semua kombinasi yang bisa disusun dari tangan .
export function allCombos(hand, cfg) {
  const out = hand.map((c) => [c]);
  const by = {};
  for (const c of hand) {
    if (!isJoker(c)) {
      (by[rank(c)] ??= []).push(c);
    }
  }
  for (const r in by) {
    const g = by[r];
    const k = g.length;
    for (let m = 1; m < 1 << k; m++) {
      const s = g.filter((_, i) => (m >> i) & 1);
      if (s.length > 1 && classify(s, cfg)) {
        out.push(s);
      }
    }
  }
  for (let s = 0; s < 4; s++) {
    for (let a = 3; a <= 11; a++) {
      const run = [];
      for (let r = a; r <= 13; r++) {
        const c = by[r]?.find((c) => suit(c) === s);
        if (c === undefined) {
          break;
        }
        run.push(c);
        if (run.length >= 3) {
          out.push([...run]);
        }
      }
    }
  }
  return out;
}

// Kartu 3 boleh turun kalau menghabiskan tangan, atau masih ada kartu 3 lain untuk penutup.
const law3ok = (hand, cards) =>
  cards.length === hand.length ||
  !cards.some((c) => rank(c) === 3) ||
  hand.some((c) => rank(c) === 3 && !cards.includes(c));

// t = { cfg, pile, round, opening }. opening = belum ada kartu turun di ronde ini. Mengembalikan { play } atau { err }.
export function check(t, hand, cards) {
  if (!Array.isArray(cards) || !cards.length) {
    return { err: 'Pilih kartu dulu.' };
  }
  if (new Set(cards).size !== cards.length || cards.some((c) => !hand.includes(c))) {
    return { err: 'Kartu itu tidak ada di tanganmu.' };
  }
  const p = classify(cards, t.cfg);
  if (!p) {
    const rs = cards.map(rank);
    if (cards.some(isJoker)) {
      return { err: 'Joker hanya bisa keluar sendirian.' };
    }
    if (cards.length === 2 && rs[0] === rs[1]) {
      return { err: 'Mode bersih: 2 daun harus sewarna.' };
    }
    if (
      cards.length > 2 &&
      new Set(rs).size === cards.length &&
      Math.max(...rs) - Math.min(...rs) === cards.length - 1
    ) {
      return {
        err: Math.max(...rs) > 13 ? 'A dan 2 tidak bisa masuk seri.' : 'Seri harus satu gambar.'
      };
    }
    return { err: 'Kartu ini belum membentuk kombinasi.' };
  }
  if (t.cfg.law3 && !law3ok(hand, cards)) {
    return { err: 'Hukum 3: kartu terakhirmu harus 3, jangan habiskan dulu.' };
  }
  if (!t.pile) {
    if (t.opening && t.round === 1 && !cards.includes(C4)) {
      return { err: 'Pembuka harus memakai 4♣.' };
    }
    if (t.opening && p.rank === 16) {
      return { err: 'Joker tidak boleh membuka putaran pertama.' };
    }
    return { play: p };
  }
  if (t.pile.rank === 16) {
    return beats(p, t.pile) ? { play: p } : { err: 'Joker hanya bisa dilawan dengan 4 daun.' };
  }
  if (p.type !== t.pile.type || p.len !== t.pile.len) {
    return { err: `Harus dilawan dengan ${describe(t.pile)}.` };
  }
  if (!beats(p, t.pile)) {
    if (p.rank === 16) {
      return {
        err: `Joker ${p.red ? 'merah hanya melawan ♦ dan ♥' : 'hitam hanya melawan ♣ dan ♠'}.`
      };
    }
    if (p.suits !== t.pile.suits) {
      return { err: `Gambarnya harus ${suitsText(t.pile.suits)}.` };
    }
    return { err: 'Kartunya kurang besar.' };
  }
  return { play: p };
}
export const describe = (p) =>
  p.type === 'run'
    ? `seri ${p.len} kartu`
    : p.type === 'single'
      ? 'kartu satuan'
      : TYPE_NAMES[p.type];
export const legalPlays = (t, hand) => allCombos(hand, t.cfg).filter((c) => check(t, hand, c).play);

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
