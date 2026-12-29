// Kombinasi kartu Poker Kupang: bentuk yang sah, mana yang mengalahkan mana, dan pemeriksaan satu langkah.
import { SUITS, isJoker, rank, suit, isRed } from '@dudumain/shared/cards/deck.js';

export const C4 = 5; // 4 keriting
export const TYPE_NAMES = {
  single: 'Satuan',
  pair: '2 daun',
  trips: '3 daun',
  run: 'Seri',
  quad: '4 daun'
};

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

// Semua kombinasi yang bisa disusun dari tangan.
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

// Alasan sekumpulan kartu bukan kombinasi sah.
function shapeError(cards) {
  const ranks = cards.map(rank);
  const top = Math.max(...ranks);
  if (cards.some(isJoker)) {
    return 'Joker hanya bisa keluar sendirian.';
  }
  if (cards.length === 2 && ranks[0] === ranks[1]) {
    return 'Mode bersih: 2 daun harus sewarna.';
  }
  const inSequence =
    cards.length > 2 &&
    new Set(ranks).size === cards.length &&
    top - Math.min(...ranks) === cards.length - 1;
  if (inSequence) {
    return top > 13 ? 'A dan 2 tidak bisa masuk seri.' : 'Seri harus satu gambar.';
  }
  return 'Kartu ini belum membentuk kombinasi.';
}
// Alasan kombinasi play tidak boleh membuka meja, atau undefined.
function openingError(t, play, cards) {
  if (t.opening && t.round === 1 && !cards.includes(C4)) {
    return 'Pembuka harus memakai 4♣.';
  }
  if (t.opening && play.rank === 16) {
    return 'Joker tidak boleh membuka putaran pertama.';
  }
}
// Alasan kombinasi play tidak mengalahkan kartu di meja, atau undefined.
function answerError(play, pile) {
  if (beats(play, pile)) {
    return;
  }
  if (pile.rank === 16) {
    return 'Joker hanya bisa dilawan dengan 4 daun.';
  }
  if (play.type !== pile.type || play.len !== pile.len) {
    return `Harus dilawan dengan ${describe(pile)}.`;
  }
  if (play.rank === 16) {
    return `Joker ${play.red ? 'merah hanya melawan ♦ dan ♥' : 'hitam hanya melawan ♣ dan ♠'}.`;
  }
  if (play.suits !== pile.suits) {
    return `Gambarnya harus ${suitsText(pile.suits)}.`;
  }
  return 'Kartunya kurang besar.';
}
// t = { cfg, pile, round, opening }. opening = belum ada kartu turun di ronde ini. Mengembalikan { play } atau { err }.
export function check(t, hand, cards) {
  if (!Array.isArray(cards) || !cards.length) {
    return { err: 'Pilih kartu dulu.' };
  }
  if (new Set(cards).size !== cards.length || cards.some((c) => !hand.includes(c))) {
    return { err: 'Kartu itu tidak ada di tanganmu.' };
  }
  const play = classify(cards, t.cfg);
  if (!play) {
    return { err: shapeError(cards) };
  }
  if (t.cfg.law3 && !law3ok(hand, cards)) {
    return { err: 'Hukum 3: kartu terakhirmu harus 3, jangan habiskan dulu.' };
  }
  const err = t.pile ? answerError(play, t.pile) : openingError(t, play, cards);
  return err ? { err } : { play };
}
export function describe(p) {
  if (p.type === 'run') {
    return `seri ${p.len} kartu`;
  }
  return p.type === 'single' ? 'kartu satuan' : TYPE_NAMES[p.type];
}
export const legalPlays = (t, hand) => allCombos(hand, t.cfg).filter((c) => check(t, hand, c).play);
