// Bot 7 Sekop. Tidak mengintip: hanya memakai kartu sendiri, meja, jumlah kartu lawan, dan siapa yang pernah menutup kartu.
import {
  playableCards,
  placements,
  cardValue,
  suit,
  penalty,
  openCards,
  cardOf,
  A
} from './engine.js';
import { simulate } from './simulate.js';

// Kartu yang baru bisa turun sesudah c. A ikut kalau sisinya masih mungkin. Kosong kalau gambarnya sudah ditutup A.
function cardsBehind(board, c) {
  const n = cardValue(c);
  const s = suit(c);
  const out = [];
  if (n === A || board.rows[s]?.ace) {
    return out;
  }
  if (n >= 7) {
    for (let k = n + 1; k <= 13; k++) {
      out.push(cardOf(k, s));
    }
    if (board.aceSide === 'high') {
      out.push(cardOf(A, s));
    }
  }
  if (n <= 7) {
    for (let k = n - 1; k >= 2; k--) {
      out.push(cardOf(k, s));
    }
    if (board.aceSide !== 'high') {
      out.push(cardOf(A, s));
    }
  }
  return out;
}
// Semua langkah sah: { c, sisi } atau { c, tutup: true }.
export function legalMoves(t, hand) {
  const p = playableCards(t, hand);
  return p.length
    ? p.flatMap((c) => placements(t.board, c).map((side) => ({ c, side })))
    : hand.map((c) => ({ c, closed: true }));
}
const randomItem = (a) => a[Math.floor(Math.random() * a.length)];

// Easy: pemula. Menurunkan sembarang kartu, dan menutup kartu bernilai kecil tanpa memikirkan akibatnya.
function easy(t, hand) {
  const m = legalMoves(t, hand);
  if (!m[0].closed || Math.random() < 0.3) {
    return randomItem(m);
  }
  return m.reduce((a, b) =>
    penalty(b.c, t.board.aceSide) < penalty(a.c, t.board.aceSide) ? b : a
  );
}

// A mematikan sisa kartu gambar itu, dan sisinya menentukan nilai A lain yang mungkin mati di tanganku.
function scoreAce(board, hand, m) {
  const b = board.rows[suit(m.c)];
  const dead = hand.filter((c) => c !== m.c && suit(c) === suit(m.c));
  const otherAces = hand.filter((c) => cardValue(c) === A && c !== m.c).length;
  let sideScore = 0;
  if (!board.aceSide) {
    sideScore = m.side === 'low' ? otherAces * 2 : -otherAces * 6;
  }
  return (
    4 -
    dead.reduce((a, c) => a + penalty(c, board.aceSide), 0) +
    (12 - (b.hi - b.lo + 1) - dead.length) * 1.5 +
    sideScore
  );
}
// Medium: dahulukan kartu yang membuka jalan untuk kartunya sendiri, dan tahan kartu yang hanya membuka jalan untuk lawan.
function scoreMove(t, hand, m) {
  const { board } = t;
  const n = cardValue(m.c);
  const behind = cardsBehind(board, m.c);
  const mine = behind.filter((c) => hand.includes(c));
  const rivalCards = behind.length - mine.length;
  // menutup kartu mematikan semua kartu di belakangnya
  if (m.closed) {
    return (
      -penalty(m.c, board.aceSide) -
      mine.reduce((a, c) => a + penalty(c, board.aceSide), 0) +
      rivalCards * 0.8
    );
  }
  if (n === A) {
    return scoreAce(board, hand, m);
  }
  const reach = mine.reduce(
    (a, c) =>
      Math.max(
        a,
        Math.abs((cardValue(c) === A && n <= 7 && board.aceSide !== 'high' ? 1 : cardValue(c)) - n)
      ),
    0
  );
  let v = mine.length * 3 + reach * 1.2 - rivalCards * 1.1;
  if (n === 7) {
    v += mine.some((c) => [6, 8].includes(cardValue(c))) ? 6 : -4;
  }
  return v + penalty(m.c, board.aceSide) / 25; // 6, 7, dan 8 mahal kalau mati di tangan
}
function medium(t, hand) {
  return legalMoves(t, hand)
    .map((m) => [scoreMove(t, hand, m), m])
    .reduce((a, b) => (b[0] > a[0] ? b : a))[1];
}

// Hard: membagikan kartu yang belum terlihat ke lawan secara acak, sesuai yang sudah diketahui, lalu memainkan ronde sampai habis ratusan kali untuk tiap pilihan.
export const HARD = { rounds: 500, ms: 45 }; // paling banyak sekian ronde khayalan, dan paling lama sekian milidetik. Tes memperkecilnya supaya cepat.
const CONFIDENCE = 0.7;
function hard(t, hand) {
  const fallback = medium(t, hand);
  const options = [
    fallback,
    ...legalMoves(t, hand).filter((m) => m.c !== fallback.c || m.side !== fallback.side)
  ];
  if (options.length === 1) {
    return fallback;
  }
  const seen = new Set([...hand, ...t.myClosed, ...openCards(t.board)]);
  const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !seen.has(c));
  const needed = t.counts.map((n, i) => (i === t.me ? 0 : n + t.closedCounts[i]));
  if (unseen.length !== needed.reduce((a, b) => a + b, 0)) {
    return fallback;
  }
  const diffs = options.map(() => 0);
  const squares = options.map(() => 0);
  const end = performance.now() + HARD.ms;
  let n = 0;
  for (; n < HARD.rounds && (n < 30 || performance.now() < end); n++) {
    const hands = guessHands(unseen, needed, t);
    hands[t.me] = hand;
    let baseline = 0;
    options.forEach((m, k) => {
      const x = simulate(t, hands, m);
      if (!k) {
        baseline = x;
      } else {
        diffs[k] += x - baseline;
        squares[k] += (x - baseline) ** 2;
      }
    });
  }
  // Pilihan medium dipakai kecuali ada yang jelas lebih baik, supaya hasil acak yang kebetulan bagus tidak terpilih.
  let best = 0;
  let v = 0;
  for (let k = 1; k < options.length; k++) {
    const x = diffs[k] / n;
    const error = Math.sqrt(squares[k]) / n;
    if (x + CONFIDENCE * error < 0 && x < v) {
      v = x;
      best = k;
    }
  }
  return options[best];
}
// Satu kemungkinan pembagian. Kartu yang pasti tidak dipegang seorang pemain sebisanya tidak diberikan kepadanya.
function guessHands(unseen, needed, t) {
  const ordered = unseen
    .map((c) => {
      const allowed = [0, 1, 2, 3].filter((s) => needed[s] && !t.missing[s].includes(c));
      return { c, allowed, u: allowed.length + Math.random() * 0.9 };
    })
    .sort((a, b) => a.u - b.u);
  const left = [...needed];
  const h = [[], [], [], []];
  for (const { c, allowed } of ordered) {
    let candidates = allowed.filter((s) => left[s]);
    if (!candidates.length) {
      candidates = [0, 1, 2, 3].filter((s) => left[s]);
    }
    let x = Math.random() * candidates.reduce((a, s) => a + left[s], 0);
    let s = candidates[0];
    for (const k of candidates) {
      s = k;
      x -= left[k];
      if (x < 0) {
        break;
      }
    }
    h[s].push(c);
    left[s]--;
  }
  // Dari kartu yang tidak terlihat, yang ditutup lebih mungkin kartu bernilai kecil.
  return h.map((x, s) =>
    t.closedCounts[s]
      ? x
          .map((c) => [penalty(c, t.board.aceSide) * (0.5 + Math.random()), c])
          .sort((a, b) => a[0] - b[0])
          .map((y) => y[1])
      : x
  );
}

// t = { meja, pembuka, counts, tertutup, tanpa, tutupku, me }. Mengembalikan { c, sisi } atau { c, tutup: true }.
export const chooseMove = (t, hand, level = 'medium') => ({ easy, medium, hard })[level](t, hand);
