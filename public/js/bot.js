// Bot: memecah tangan menjadi langkah sesedikit mungkin, dan menahan kartu besar untuk merebut meja.
import { allCombos, legalPlays, rank, isJoker, giftOptions, deadFine } from './engine.js';

// Perkiraan jumlah giliran untuk menghabiskan kartu.
function turnsLeft(hand, cfg) {
  const h = [...hand].sort((a, b) => a - b), idx = new Map(h.map((c, i) => [c, i]));
  const groups = h.map(() => []);
  for (const g of allCombos(h, cfg)) {
    const m = g.reduce((s, c) => s | 1 << idx.get(c), 0);
    groups[31 - Math.clz32(m & -m)].push(m);
  }
  const memo = new Map([[0, 0]]);
  const f = m => {
    if (memo.has(m)) return memo.get(m);
    let best = 99;
    for (const g of groups[31 - Math.clz32(m & -m)]) if ((g & m) === g) best = Math.min(best, 1 + f(m & ~g));
    memo.set(m, best);
    return best;
  };
  return f((1 << h.length) - 1);
}
const HURRY = 14;
const power = c => isJoker(c) ? 9 : rank(c) === 15 ? 6 : rank(c) === 14 ? 4 : rank(c) === 13 ? 2 : 0;

// t = { cfg, pile, round, opening, counts, me }. Mengembalikan daftar kartu, atau null untuk skip.
export function chooseMove(t, hand) {
  const plays = legalPlays(t, hand);
  if (!plays.length) return null;
  const danger = Math.min(...t.counts.filter((n, i) => i !== t.me && n > 0)) <= 3;
  const has3 = t.cfg.law3 && hand.some(c => rank(c) === 3);
  let best = null, score = t.pile ? turnsLeft(hand, t.cfg) * 10 + (danger ? 14 : 3) : Infinity;
  for (const p of plays) {
    const rest = hand.filter(c => !p.includes(c));
    if (!rest.length) return p;
    let s = turnsLeft(rest, t.cfg) * 10 + Math.max(...p.map(rank)) * .5 - p.length * .5;
    s += p.reduce((a, c) => a + power(c), 0) * (danger ? .4 : 1) * (has3 ? 1.3 : 1) * (rest.length < 5 ? .5 : 1);
    if (p.some(isJoker) && deadFine(t.cfg, p)) s -= danger ? HURRY : 4; // jangan sampai joker mati di tangan
    if (s < score) { score = s; best = p; }
  }
  return best;
}
export function chooseGift(hand, cfg) {
  return giftOptions(hand).map(c => [turnsLeft(hand.filter(x => x !== c), cfg), c]).sort((a, b) => a[0] - b[0])[0][1];
}
