// Bot tingkat medium: memecah tangan menjadi langkah sesedikit mungkin, dan menahan kartu besar untuk merebut meja.
import { allCombos, legalPlays, rank, isJoker, giftOptions, deadFine } from './engine.js';
import { playout } from './playout.js';

// Perkiraan jumlah giliran untuk menghabiskan kartu.
function turnsLeft(hand, cfg) {
  const h = [...hand].sort((a, b) => a - b);
  const idx = new Map(h.map((c, i) => [c, i]));
  const groups = h.map(() => []);
  for (const g of allCombos(h, cfg)) {
    const m = g.reduce((s, c) => s | (1 << idx.get(c)), 0);
    groups[31 - Math.clz32(m & -m)].push(m);
  }
  const memo = new Map([[0, 0]]);
  const f = (m) => {
    if (memo.has(m)) {
      return memo.get(m);
    }
    let best = 99;
    for (const g of groups[31 - Math.clz32(m & -m)]) {
      if ((g & m) === g) {
        best = Math.min(best, 1 + f(m & ~g));
      }
    }
    memo.set(m, best);
    return best;
  };
  return f((1 << h.length) - 1);
}
const HURRY = 14;
const POWER = { 13: 2, 14: 4, 15: 6, 16: 9 }; // nilai menahan K, A, 2, dan joker
const power = (c) => POWER[rank(c)] ?? 0;

function medium(t, hand) {
  const plays = legalPlays(t, hand);
  if (!plays.length) {
    return null;
  }
  const danger = Math.min(...t.counts.filter((n, i) => i !== t.me && n > 0)) <= 3;
  const has3 = t.cfg.law3 && hand.some((c) => rank(c) === 3);
  let best = null;
  let score = t.pile ? turnsLeft(hand, t.cfg) * 10 + (danger ? 14 : 3) : Infinity;
  for (const p of plays) {
    const rest = hand.filter((c) => !p.includes(c));
    if (!rest.length) {
      return p;
    }
    let s = turnsLeft(rest, t.cfg) * 10 + Math.max(...p.map(rank)) * 0.5 - p.length * 0.5;
    s +=
      p.reduce((a, c) => a + power(c), 0) *
      (danger ? 0.4 : 1) *
      (has3 ? 1.3 : 1) *
      (rest.length < 5 ? 0.5 : 1);
    // jangan sampai joker mati di tangan
    if (p.some(isJoker) && deadFine(t.cfg, p)) {
      s -= danger ? HURRY : 4;
    }
    if (s < score) {
      score = s;
      best = p;
    }
  }
  return best;
}
// Easy: pemula. Menurunkan yang terkecil, tidak menghemat kartu besar, dan kadang skip padahal bisa melawan.
function easy(t, hand) {
  const plays = legalPlays(t, hand);
  if (!plays.length) {
    return null;
  }
  const all = plays.find((p) => p.length === hand.length);
  if (all) {
    return all;
  }
  if (t.pile && Math.random() < 0.3) {
    return null;
  }
  if (Math.random() < 0.35) {
    return plays[Math.floor(Math.random() * plays.length)];
  }
  return plays.reduce((a, b) =>
    rank(b[0]) < rank(a[0]) || (rank(b[0]) === rank(a[0]) && b.length < a.length) ? b : a
  );
}

// Hard: menebak kartu lawan dari yang belum keluar (tidak mengintip), lalu memainkan ronde sampai habis berkali-kali untuk tiap pilihan.
const DEALS = 90;
const BUDGET_MS = 45;
function hard(t, hand) {
  const plays = legalPlays(t, hand);
  if (!plays.length) {
    return null;
  }
  const all = plays.find((p) => p.length === hand.length);
  if (all) {
    return all;
  }
  if (plays.length === 1 && !t.pile) {
    return plays[0];
  }
  const known = new Set([...hand, ...(t.gone || [])]);
  const deckSize = t.cfg.joker ? 54 : 52;
  const pool = Array.from({ length: deckSize }, (_, i) => i).filter((c) => !known.has(c));
  if (!t.passed || pool.length !== t.counts.reduce((a, n, i) => a + (i === t.me ? 0 : n), 0)) {
    return medium(t, hand);
  }
  const first = medium(t, hand);
  const moves = [
    first,
    ...plays
      .filter((p) => String(p) !== String(first))
      .sort((a, b) => b.length - a.length || rank(a[0]) - rank(b[0]))
      .slice(0, 11),
    ...(t.pile && first ? [null] : [])
  ];
  const sum = moves.map(() => 0);
  const end = performance.now() + BUDGET_MS;
  let n = 0;
  for (; n < DEALS && (n < 8 || performance.now() < end); n++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    moves.forEach((m, k) => {
      sum[k] += playout(t, hand, pool, m);
    });
  }
  let best = 0;
  // pilihan medium dipakai kecuali ada yang jelas lebih baik
  sum.forEach((x, k) => {
    if (x > sum[best] + (best === 0 ? n * 0.06 : 0)) {
      best = k;
    }
  });
  return moves[best];
}
// t = { cfg, pile, round, opening, counts, me }, untuk hard ditambah { passed, order, gone }. Mengembalikan daftar kartu, atau null untuk skip.
export const chooseMove = (t, hand, level = 'medium') => ({ easy, medium, hard })[level](t, hand);
export function chooseGift(hand, cfg) {
  return giftOptions(hand)
    .map((c) => [
      turnsLeft(
        hand.filter((x) => x !== c),
        cfg
      ),
      c
    ])
    .sort((a, b) => a[0] - b[0])[0][1];
}
