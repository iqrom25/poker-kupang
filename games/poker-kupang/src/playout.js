// Ronde khayalan yang cepat untuk bot tingkat hard. Tangan disimpan sebagai have[kartu] = 1 kalau dipegang, supaya ribuan ronde selesai dalam sekejap.
import { rank, isJoker, deadFine } from './engine.js';

const MAX_TURNS = 400;
const JOKER_BLACK = 52;
const JOKER_RED = 53;
const card = (r, s) => (r - 3) * 4 + s;

function dealHands(t, hand, pool) {
  let at = 0;
  return t.counts.map((n, seat) => {
    const have = new Uint8Array(54);
    for (const c of seat === t.me ? hand : pool.slice(at, (at += n))) {
      have[c] = 1;
    }
    return have;
  });
}
// Pemain berikutnya yang masih boleh melawan, atau -1 kalau meja bersih.
function nextToAnswer(turn, left, pile, passed) {
  for (let k = 1; k <= 4; k++) {
    const seat = (turn + k) % 4;
    if (left[seat] && seat !== pile.by && !passed[seat]) {
      return seat;
    }
  }
  return -1;
}
function nextToLead(seat, left) {
  while (!left[seat]) {
    seat = (seat + 1) % 4;
  }
  return seat;
}
// Satu ronde khayalan dengan pemain cepat, dibuka dengan langkah move. Hasilnya poinku di akhir ronde.
export function playout(t, hand, pool, move) {
  const { cfg, me } = t;
  const have = dealHands(t, hand, pool);
  const left = [...t.counts];
  const passed = [...t.passed];
  const points = cfg.points === 'win' ? [5, 0, 0, 0] : [5, 3, 1, 0];
  let finished = t.order.length;
  let { pile } = t;
  let turn = me;
  let cards = move;
  for (let guard = 0; guard < MAX_TURNS; guard++) {
    if (cards) {
      for (const c of cards) {
        have[turn][c] = 0;
      }
      left[turn] -= cards.length;
      pile = { ...shape(cards), by: turn };
      if (!left[turn]) {
        finished++;
        if (turn === me) {
          return points[finished - 1];
        }
        if (finished === 3) {
          const jokers = [JOKER_BLACK, JOKER_RED].filter((c) => have[me][c]);
          return points[3] - deadFine(cfg, jokers);
        }
      }
    } else {
      passed[turn] = true;
    }
    const next = nextToAnswer(turn, left, pile, passed);
    if (next < 0) {
      turn = nextToLead(pile.by, left);
      pile = null;
      passed.fill(false);
      cards = lead(have[turn], left[turn], cfg);
    } else {
      turn = next;
      cards = answer(have[turn], pile, left, turn, cfg);
    }
  }
  return 0;
}

function shapeType(cards) {
  if (cards.length === 1) {
    return 'single';
  }
  return rank(cards[0]) !== rank(cards[1]) ? 'run' : ['pair', 'trips', 'quad'][cards.length - 2];
}
function shape(cards) {
  if (isJoker(cards.at(-1))) {
    return { type: 'single', rank: 16, len: 1, suits: 0 };
  }
  let suits = 0;
  let top = 0;
  for (const c of cards) {
    suits |= 1 << (c & 3);
    top = Math.max(top, rank(c));
  }
  return { type: shapeType(cards), rank: top, len: cards.length, suits };
}

function answerQuad(have, pile, count, cfg) {
  for (let r = pile.rank === 16 ? 3 : pile.rank + 1; r <= 15; r++) {
    const cards = [0, 1, 2, 3].map((s) => card(r, s));
    const breaksLaw3 = r === 3 && cfg.law3 && count !== 4;
    if (!breaksLaw3 && cards.every((c) => have[c])) {
      return cards;
    }
  }
  return null;
}
function answerRun(have, { suits, len, rank: top }) {
  const s = 31 - Math.clz32(suits);
  let n = 0;
  for (let r = top - len + 2; r <= 13; r++) {
    n = have[card(r, s)] ? n + 1 : 0;
    if (n >= len && r > top) {
      return Array.from({ length: len }, (_, i) => card(r - len + 1 + i, s));
    }
  }
  return null;
}
// Melawan dengan yang terkecil. Kartu besar kadang ditahan selama belum ada yang hampir habis.
function answer(have, pile, left, me, cfg) {
  const danger = left.some((n, i) => i !== me && n > 0 && n <= 3);
  const hold = !danger && left[me] > 4 && Math.random() < 0.5;
  if (pile.rank === 16 || pile.type === 'quad') {
    return answerQuad(have, pile, left[me], cfg);
  }
  if (pile.type === 'run') {
    return answerRun(have, pile);
  }
  const suits = [0, 1, 2, 3].filter((s) => (pile.suits >> s) & 1);
  for (let r = pile.rank + 1; r <= 15; r++) {
    if (suits.every((s) => have[card(r, s)])) {
      return hold && r >= 14 ? null : suits.map((s) => card(r, s));
    }
  }
  const joker = pile.suits === 1 || pile.suits === 4 ? JOKER_RED : JOKER_BLACK;
  return pile.len === 1 && have[joker] && !hold ? [joker] : null;
}

function runFrom(have, start) {
  const run = [start];
  for (let c = start + 4; rank(c) <= 13 && have[c]; c += 4) {
    run.push(c);
  }
  return run.length >= 3 ? run : [];
}
function anyJoker(have) {
  return [JOKER_BLACK, JOKER_RED].filter((c) => have[c]).slice(0, 1);
}
// Seri penutup yang memuat 3 dan menghabiskan tangan.
function lastRunWithThree(have, count) {
  return [0, 1, 2, 3]
    .filter((c) => have[c])
    .map((c) => runFrom(have, c))
    .find((run) => run.length === count);
}
// Membuka dengan kombinasi terpanjang yang memuat kartu terkecil.
function lead(have, count, cfg) {
  const jokers = have[JOKER_BLACK] + have[JOKER_RED];
  // joker hampir pasti merebut meja
  if (jokers && count <= jokers + 1) {
    return anyJoker(have);
  }
  const threes = have[0] + have[1] + have[2] + have[3];
  const keepThrees = cfg.law3 && threes && threes < count;
  const first = have.indexOf(1, keepThrees ? 4 : 0);
  if (first < 0) {
    return null;
  }
  if (first >= JOKER_BLACK) {
    return anyJoker(have);
  }
  const r = rank(first);
  let best = [0, 1, 2, 3].map((s) => card(r, s)).filter((c) => have[c]);
  if (best.length === 2 && cfg.clean && (best[0] & 1) !== (best[1] & 1)) {
    best = [first];
  }
  for (const c of best) {
    const run = runFrom(have, c);
    if (run.length > best.length) {
      best = run;
    }
  }
  return (keepThrees && lastRunWithThree(have, count)) || best;
}
