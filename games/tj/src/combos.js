// Kombinasi TJ: pair (3 atau 4 kartu berangka sama) dan seri (3 kartu atau lebih berurutan, satu gambar).
// Joker = kartu yang angkanya sama dengan kartu terbuka di meja (open). Joker boleh menjadi kartu apa saja.
// open = null: jokernya sedang ditutup, jadi tidak ada kartu yang dianggap joker.
import { rank, suit } from '@dudumain/shared/cards/deck.js';

// A = 1, jadi A-2-3 adalah seri sedangkan Q-K-A bukan.
const LOW_RANKS = { 14: 1, 15: 2 };
export const cardValue = (c) => LOW_RANKS[rank(c)] ?? rank(c);
export const cardOf = (value, s) => (value <= 2 ? value + 10 : value - 3) * 4 + s;

export const HIGHEST_VALUE = 13;
export const JOKER_PENALTY = 15;
export const isJoker = (c, open) => open !== null && cardValue(c) === cardValue(open);
export const jokersOf = (open) =>
  open === null
    ? []
    : [0, 1, 2, 3].map((s) => cardOf(cardValue(open), s)).filter((c) => c !== open);
// Nilai kartu yang tidak masuk kombinasi.
export const penalty = (c, open) => (isJoker(c, open) ? JOKER_PENALTY : Math.min(10, cardValue(c)));

// 'set' (pair), 'run' (seri), atau null kalau bukan kombinasi.
export function meldKind(cards, open) {
  if (cards.length < 3) {
    return null;
  }
  const naturals = cards.filter((c) => !isJoker(c, open));
  const values = naturals.map(cardValue);
  if (cards.length <= 4 && new Set(values).size <= 1) {
    return 'set';
  }
  const oneSuit = new Set(naturals.map(suit)).size === 1;
  const span = Math.max(...values) - Math.min(...values) + 1;
  return oneSuit && span <= cards.length ? 'run' : null;
}

const popCount = (mask) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) {
    n++;
  }
  return n;
};
const lowestIndex = (mask) => 31 - Math.clz32(mask & -mask);
const highestIndex = (mask) => 31 - Math.clz32(mask);

// Semua kombinasi yang mungkin dari cards, sebagai mask bit. cards harus urut dari nilai terkecil.
export function meldMasks(cards, open) {
  let jokers = 0;
  const sameValue = cards.map((c) =>
    cards.reduce((m, x, i) => m | (+(cardValue(x) === cardValue(c)) << i), 0)
  );
  const sameSuit = cards.map((c) =>
    cards.reduce((m, x, i) => m | (+(suit(x) === suit(c)) << i), 0)
  );
  cards.forEach((c, i) => {
    jokers |= +isJoker(c, open) << i;
  });
  const values = cards.map(cardValue);
  const masks = [];
  for (let mask = 7; mask < 1 << cards.length; mask++) {
    const size = popCount(mask);
    if (size < 3) {
      continue;
    }
    const naturals = mask & ~jokers;
    const low = lowestIndex(naturals);
    const isSet = size <= 4 && (!naturals || !(naturals & ~sameValue[low]));
    const isRun =
      naturals &&
      !(naturals & ~sameSuit[low]) &&
      values[highestIndex(naturals)] - values[low] < size;
    if (isSet || isRun) {
      masks.push(mask);
    }
  }
  return masks;
}
export const byValue = (a, b) => cardValue(a) - cardValue(b) || a - b;

// groups = [{ mask, cost }]. Mengembalikan harga termurah untuk tiap himpunan kartu, dan kelompok pertama yang dipakai.
// Kartu yang tidak masuk kelompok berharga singles[i].
export function cheapestCover(singles, groups) {
  const byLowest = singles.map(() => []);
  for (const group of groups) {
    byLowest[lowestIndex(group.mask)].push(group);
  }
  const size = 1 << singles.length;
  const costs = new Float64Array(size);
  const picks = new Array(size).fill(null);
  for (let mask = 1; mask < size; mask++) {
    const i = lowestIndex(mask);
    let cost = singles[i] + costs[mask ^ (1 << i)];
    for (const group of byLowest[i]) {
      if ((mask & group.mask) === group.mask && group.cost + costs[mask ^ group.mask] < cost) {
        cost = group.cost + costs[mask ^ group.mask];
        picks[mask] = group;
      }
    }
    costs[mask] = cost;
  }
  return { costs, picks };
}

// Urutan kartu di dalam satu kombinasi. Joker mengisi tempat yang kosong, lalu ujung atas, lalu ujung bawah.
function orderMeld(cards, kind, open) {
  const jokers = cards.filter((c) => isJoker(c, open));
  const naturals = cards.filter((c) => !isJoker(c, open)).sort(byValue);
  if (kind === 'set') {
    return [...naturals, ...jokers];
  }
  const ordered = [];
  for (const c of naturals) {
    const previous = ordered.length ? cardValue(naturals[0]) + ordered.length : cardValue(c);
    ordered.push(...jokers.splice(0, cardValue(c) - previous), c);
  }
  const roomAbove = HIGHEST_VALUE - cardValue(naturals.at(-1));
  const above = jokers.splice(0, roomAbove);
  return [...jokers, ...ordered, ...above];
}

// Susunan terbaik: { melds: [{ kind, cards }], rest, total }. total = jumlah nilai kartu yang tidak masuk kombinasi.
export function arrange(hand, open) {
  const cards = [...hand].sort(byValue);
  const { costs, picks } = cheapestCover(
    cards.map((c) => penalty(c, open)),
    meldMasks(cards, open).map((mask) => ({ mask, cost: 0 }))
  );
  const melds = [];
  const rest = [];
  const full = (1 << cards.length) - 1;
  for (let mask = full; mask;) {
    const used = picks[mask]?.mask ?? mask & -mask;
    const group = cards.filter((_, i) => used & (1 << i));
    if (picks[mask]) {
      const kind = meldKind(group, open);
      melds.push({ kind, cards: orderMeld(group, kind, open) });
    } else {
      rest.push(...group);
    }
    mask ^= used;
  }
  return { melds, rest, total: costs[full] };
}
export const isComplete = (hand, open) => arrange(hand, open).total === 0;
