// Bot tingkat medium: memecah tangan menjadi langkah sesedikit mungkin, dan menahan kartu besar untuk merebut meja.
import { allCombos, legalPlays, rank, isJoker, giftOptions, deadFine } from './engine.js';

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
const power = (c) =>
  isJoker(c) ? 9 : rank(c) === 15 ? 6 : rank(c) === 14 ? 4 : rank(c) === 13 ? 2 : 0;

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
  const pool = Array.from({ length: t.cfg.joker ? 54 : 52 }, (_, i) => i).filter(
    (c) => !known.has(c)
  );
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
// Satu ronde khayalan dengan pemain cepat. have[kursi][kartu] = 1 kalau dipegang. Hasilnya poinku di akhir ronde.
function playout(t, hand, pool, move) {
  const { cfg, me } = t;
  const left = [...t.counts];
  const passed = [...t.passed];
  const order = [...t.order];
  const pts = cfg.points === 'win' ? [5, 0, 0, 0] : [5, 3, 1, 0];
  let at = 0;
  let pile = t.pile;
  let turn = me;
  const have = left.map((n, s) => {
    const h = new Uint8Array(54);
    for (const c of s === me ? hand : pool.slice(at, (at += n))) {
      h[c] = 1;
    }
    return h;
  });
  for (let guard = 0; guard < 400; guard++) {
    const m = guard
      ? pile
        ? answer(have[turn], pile, left, turn, cfg)
        : lead(have[turn], left[turn], cfg)
      : move;
    if (m) {
      for (const c of m) {
        have[turn][c] = 0;
      }
      left[turn] -= m.length;
      pile = { ...shape(m), by: turn };
      if (!left[turn]) {
        order.push(turn);
        if (turn === me) {
          return pts[order.length - 1];
        }
        if (order.length === 3) {
          return (
            pts[3] -
            deadFine(
              cfg,
              [52, 53].filter((c) => have[me][c])
            )
          );
        }
      }
    } else {
      passed[turn] = true;
    }
    let next = -1;
    for (let k = 1; k <= 4; k++) {
      const s = (turn + k) % 4;
      if (left[s] && s !== pile.by && !passed[s]) {
        next = s;
        break;
      }
    }
    if (next < 0) {
      next = pile.by;
      while (!left[next]) {
        next = (next + 1) % 4;
      }
      pile = null;
      passed.fill(false);
    }
    turn = next;
  }
  return 0;
}
const card = (r, s) => (r - 3) * 4 + s;
function shape(m) {
  const n = m.length;
  const last = m[n - 1];
  if (isJoker(last)) {
    return { type: 'single', rank: 16, len: 1, suits: 0 };
  }
  let suits = 0;
  let top = 0;
  for (const c of m) {
    suits |= 1 << (c & 3);
    top = Math.max(top, rank(c));
  }
  return {
    type: n === 1 ? 'single' : rank(m[0]) !== rank(m[1]) ? 'run' : ['pair', 'trips', 'quad'][n - 2],
    rank: top,
    len: n,
    suits
  };
}
function answer(h, pile, left, me, cfg) {
  // lawan dengan yang terkecil; kartu besar kadang ditahan selama belum ada yang hampir habis
  const danger = left.some((n, i) => i !== me && n > 0 && n <= 3);
  const hold = !danger && left[me] > 4 && Math.random() < 0.5;
  if (pile.rank === 16 || pile.type === 'quad') {
    for (let r = pile.rank === 16 ? 3 : pile.rank + 1; r <= 15; r++) {
      if (
        h[card(r, 0)] &&
        h[card(r, 1)] &&
        h[card(r, 2)] &&
        h[card(r, 3)] &&
        !(r === 3 && cfg.law3 && left[me] !== 4)
      ) {
        return [0, 1, 2, 3].map((s) => card(r, s));
      }
    }
    return null;
  }
  const { suits, len } = pile;
  if (pile.type === 'run') {
    const s = 31 - Math.clz32(suits);
    let n = 0;
    for (let r = pile.rank - len + 2; r <= 13; r++) {
      n = h[card(r, s)] ? n + 1 : 0;
      if (n >= len && r > pile.rank) {
        return Array.from({ length: len }, (_, i) => card(r - len + 1 + i, s));
      }
    }
    return null;
  }
  const ss = [0, 1, 2, 3].filter((s) => (suits >> s) & 1);
  for (let r = pile.rank + 1; r <= 15; r++) {
    if (ss.every((s) => h[card(r, s)])) {
      return hold && r >= 14 ? null : ss.map((s) => card(r, s));
    }
  }
  if (len === 1) {
    const j = suits === 1 || suits === 4 ? 53 : 52;
    if (h[j] && !hold) {
      return [j];
    }
  }
  return null;
}
function lead(h, n, cfg) {
  // buka dengan kombinasi terpanjang yang memuat kartu terkecil
  let first = -1;
  let jokers = 0;
  let threes = 0;
  for (let c = 0; c < 4; c++) {
    threes += h[c];
  }
  jokers = h[52] + h[53];
  // joker hampir pasti merebut meja
  if (jokers && n <= jokers + 1) {
    return [h[52] ? 52 : 53];
  }
  const skip3 = cfg.law3 && threes && threes < n;
  for (let c = skip3 ? 4 : 0; c < 52; c++) {
    if (h[c]) {
      first = c;
      break;
    }
  }
  if (first < 0) {
    return h[52] ? [52] : h[53] ? [53] : null;
  }
  const r = rank(first);
  let best = [0, 1, 2, 3].map((s) => card(r, s)).filter((c) => h[c]);
  if (best.length === 2 && cfg.clean && (best[0] & 1) !== (best[1] & 1)) {
    best = [first];
  }
  for (const c of best) {
    const run = [c];
    for (let k = c + 4; rank(k) <= 13 && h[k]; k += 4) {
      run.push(k);
    }
    if (run.length >= 3 && run.length > best.length) {
      best = run;
    }
  }
  // seri penutup yang memuat 3
  if (skip3) {
    for (let s = 0; s < 4; s++) {
      if (h[s]) {
        const run = [s];
        for (let k = s + 4; rank(k) <= 13 && h[k]; k += 4) {
          run.push(k);
        }
        if (run.length >= 3 && run.length === n) {
          return run;
        }
      }
    }
  }
  return best;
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
