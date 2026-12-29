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

// Kartu yang baru bisa turun sesudah c. A ikut kalau sisinya masih mungkin. Kosong kalau gambarnya sudah ditutup A.
function cardsBehind(board, c) {
  const n = cardValue(c);
  const s = suit(c);
  const out = [];
  if (n === A || board.baris[s]?.as) {
    return out;
  }
  if (n >= 7) {
    for (let k = n + 1; k <= 13; k++) {
      out.push(cardOf(k, s));
    }
    if (board.arah === 'atas') {
      out.push(cardOf(A, s));
    }
  }
  if (n <= 7) {
    for (let k = n - 1; k >= 2; k--) {
      out.push(cardOf(k, s));
    }
    if (board.arah !== 'atas') {
      out.push(cardOf(A, s));
    }
  }
  return out;
}
// Semua langkah sah: { c, sisi } atau { c, tutup: true }.
export function legalMoves(t, hand) {
  const p = playableCards(t, hand);
  return p.length
    ? p.flatMap((c) => placements(t.meja, c).map((side) => ({ c, sisi: side })))
    : hand.map((c) => ({ c, tutup: true }));
}
const randomItem = (a) => a[Math.floor(Math.random() * a.length)];

// Easy: pemula. Menurunkan sembarang kartu, dan menutup kartu bernilai kecil tanpa memikirkan akibatnya.
function easy(t, hand) {
  const m = legalMoves(t, hand);
  if (!m[0].tutup || Math.random() < 0.3) {
    return randomItem(m);
  }
  return m.reduce((a, b) => (penalty(b.c, t.meja.arah) < penalty(a.c, t.meja.arah) ? b : a));
}

// Medium: dahulukan kartu yang membuka jalan untuk kartunya sendiri, dan tahan kartu yang hanya membuka jalan untuk lawan.
function scoreMove(t, hand, m) {
  const { meja: board } = t;
  const n = cardValue(m.c);
  const behind = cardsBehind(board, m.c);
  const mine = behind.filter((c) => hand.includes(c));
  const rivalCards = behind.length - mine.length;
  // menutup kartu mematikan semua kartu di belakangnya
  if (m.tutup) {
    return (
      -penalty(m.c, board.arah) -
      mine.reduce((a, c) => a + penalty(c, board.arah), 0) +
      rivalCards * 0.8
    );
  }
  if (n === A) {
    // A mematikan sisa kartu gambar itu, dan sisinya menentukan nilai A lain yang mungkin mati di tanganku
    const b = board.baris[suit(m.c)];
    const dead = hand.filter((c) => c !== m.c && suit(c) === suit(m.c));
    const otherAces = hand.filter((c) => cardValue(c) === A && c !== m.c).length;
    return (
      4 -
      dead.reduce((a, c) => a + penalty(c, board.arah), 0) +
      (12 - (b.hi - b.lo + 1) - dead.length) * 1.5 +
      (board.arah ? 0 : m.sisi === 'bawah' ? otherAces * 2 : -otherAces * 6)
    );
  }
  const reach = mine.reduce(
    (a, c) =>
      Math.max(
        a,
        Math.abs((cardValue(c) === A && n <= 7 && board.arah !== 'atas' ? 1 : cardValue(c)) - n)
      ),
    0
  );
  let v = mine.length * 3 + reach * 1.2 - rivalCards * 1.1;
  if (n === 7) {
    v += mine.some((c) => [6, 8].includes(cardValue(c))) ? 6 : -4;
  }
  return v + penalty(m.c, board.arah) / 25; // 6, 7, dan 8 mahal kalau mati di tangan
}
function medium(t, hand) {
  return legalMoves(t, hand)
    .map((m) => [scoreMove(t, hand, m), m])
    .reduce((a, b) => (b[0] > a[0] ? b : a))[1];
}

// Hard: membagikan kartu yang belum terlihat ke lawan secara acak, sesuai yang sudah diketahui, lalu memainkan ronde sampai habis ratusan kali untuk tiap pilihan.
export const HARD = { rounds: 500, ms: 45 }; // paling banyak sekian ronde khayalan, dan paling lama sekian milidetik. Tes memperkecilnya supaya cepat.
const CONFIDENCE = 0.7;
const RIVAL_AHEAD = 25;
function hard(t, hand) {
  const fallback = medium(t, hand);
  const options = [
    fallback,
    ...legalMoves(t, hand).filter((m) => m.c !== fallback.c || m.sisi !== fallback.sisi)
  ];
  if (options.length === 1) {
    return fallback;
  }
  const seen = new Set([...hand, ...t.tutupku, ...openCards(t.meja)]);
  const unseen = Array.from({ length: 52 }, (_, c) => c).filter((c) => !seen.has(c));
  const needed = t.counts.map((n, i) => (i === t.me ? 0 : n + t.tertutup[i]));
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
      const allowed = [0, 1, 2, 3].filter((s) => needed[s] && !t.tanpa[s].includes(c));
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
    t.tertutup[s]
      ? x
          .map((c) => [penalty(c, t.meja.arah) * (0.5 + Math.random()), c])
          .sort((a, b) => a[0] - b[0])
          .map((y) => y[1])
      : x
  );
}

// Ronde khayalan yang cepat. Tangan disimpan sebagai bit: tangan[kursi * 4 + gambar], bit ke-n = memegang kartu bernilai n.
const countBits = (m) => {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
};
const P = Array.from({ length: 15 }, (_, n) => (n < 2 ? 0 : penalty(cardOf(n, 0), 'bawah')));
const AS = 1 << A;
const T = new Int32Array(16);
const D = new Int32Array(16);
const lo = [0, 0, 0, 0];
const hi = [0, 0, 0, 0];
const as = [0, 0, 0, 0];
const closedCount = [0, 0, 0, 0];
const handCount = [0, 0, 0, 0];
// A dihitung 1, selisihnya ditambahkan di akhir
const bitsPenalty = (m) => {
  let x = 0;
  while (m) {
    const n = 31 - Math.clz32(m);
    x += P[n];
    m &= ~(1 << n);
  }
  return x;
};
let aceSide = 0; // 0 belum, 1 bawah, 2 atas
function simulate(t, startHands, m) {
  // hasilnya untukku, makin kecil makin baik: nilai kartuku yang mati, ditambah untuk tiap lawan yang nilainya di bawahku karena yang dihitung adalah urutan juara
  const { me } = t;
  T.fill(0);
  D.fill(0);
  aceSide = t.meja.arah ? (t.meja.arah === 'atas' ? 2 : 1) : 0;
  t.meja.baris.forEach((b, s) => {
    lo[s] = b?.lo ?? 0;
    hi[s] = b?.hi ?? 0;
    as[s] = b?.as ? 1 : 0;
  });
  startHands.forEach((h, p) => {
    const n = p === me ? 0 : t.tertutup[p];
    handCount[p] = h.length - n;
    closedCount[p] = t.tertutup[p];
    h.forEach((c, i) => {
      (i < n ? D : T)[p * 4 + suit(c)] |= 1 << cardValue(c);
    });
  });
  for (const c of t.tutupku) {
    D[me * 4 + suit(c)] |= 1 << cardValue(c);
  }
  let p = me;
  applyMove(p, suit(m.c), cardValue(m.c), m.tutup ? 0 : m.sisi === 'atas' ? 2 : 1);
  while (handCount[p] || closedCount[p]) {
    // yang habis tanpa menutup langsung mengakhiri ronde
    let k = 1;
    while (k <= 4 && !handCount[(p + k) % 4]) {
      k++;
    }
    if (k > 4) {
      break;
    }
    p = (p + k) % 4;
    quickMove(p);
  }
  const totals = [0, 0, 0, 0];
  for (let q = 0; q < 4; q++) {
    for (let s = 0; s < 4; s++) {
      const x = T[q * 4 + s] | D[q * 4 + s];
      totals[q] += bitsPenalty(x) + (aceSide === 2 && x & AS ? 14 : 0);
    }
  }
  let v = totals[me];
  for (let q = 0; q < 4; q++) {
    if (q !== me && totals[q] < totals[me]) {
      v += RIVAL_AHEAD;
    }
  }
  return v;
}
function applyMove(p, s, n, side) {
  // sisi: 0 ditutup, 1 bawah, 2 atas
  T[p * 4 + s] &= ~(1 << n);
  handCount[p]--;
  if (!side) {
    D[p * 4 + s] |= 1 << n;
    closedCount[p]++;
  } else if (n === 7) {
    lo[s] = hi[s] = 7;
  } else if (n === A) {
    as[s] = 1;
    aceSide ||= side;
  } else if (n > 7) {
    hi[s] = n;
  } else {
    lo[s] = n;
  }
}
// kartu bernilai di atas n sampai K, dan di bawah n sampai 2
const above = (n) => (1 << A) - (2 << n);
const below = (n) => (1 << n) - 4;
// Pertimbangan yang sama dengan medium, ditambah sedikit acak.
function quickMove(p) {
  let best = -Infinity;
  let bs = 0;
  let bn = 0;
  let bk = 0;
  const consider = (v, s, n, k) => {
    v += Math.random() * 2;
    if (v > best) {
      best = v;
      bs = s;
      bn = n;
      bk = k;
    }
  };
  const scanBehind = (h, n) => {
    let mask = 0;
    let total = 0;
    let reach = 0;
    if (n >= 7) {
      const m = above(n) | (aceSide === 2 ? AS : 0);
      const x = h & m;
      mask |= x;
      total += 13 - n + (aceSide === 2 ? 1 : 0);
      if (x) {
        reach = 31 - Math.clz32(x) - n;
      }
    }
    if (n <= 7) {
      const m = below(n);
      const x = h & m;
      const a = aceSide !== 2 && h & AS;
      mask |= x | a;
      total += n - 2 + (aceSide !== 2 ? 1 : 0);
      if (a) {
        reach = Math.max(reach, n - 1);
      } else if (x) {
        reach = Math.max(reach, n - (31 - Math.clz32(x & -x)));
      }
    }
    return [mask, total, reach];
  };
  for (let s = 0; s < 4; s++) {
    const h = T[p * 4 + s];
    if (!h) {
      continue;
    }
    const tryCard = (n) => {
      const [mask, total, reach] = scanBehind(h, n);
      const k = countBits(mask);
      consider(
        k * 3 +
          reach * 1.2 -
          (total - k) * 1.1 +
          (n === 7 ? (mask & 0x140 ? 6 : -4) : 0) +
          P[n] / 25,
        s,
        n,
        n > 7 ? 2 : 1
      );
    };
    if (!hi[s]) {
      if (h & 128) {
        tryCard(7);
      }
      continue;
    }
    if (as[s]) {
      continue;
    }
    if (hi[s] < 13 && h & (2 << hi[s])) {
      tryCard(hi[s] + 1);
    }
    if (lo[s] > 2 && h & (1 << (lo[s] - 1))) {
      tryCard(lo[s] - 1);
    }
    if (h & AS) {
      // A mematikan sisa kartu gambar ini, punyaku dan punya lawan
      const left = h & ~AS;
      const v = 4 - bitsPenalty(left) + (12 - (hi[s] - lo[s] + 1) - countBits(left)) * 1.5;
      if (lo[s] === 2 && aceSide !== 2) {
        consider(v, s, A, 1);
      }
      if (hi[s] === 13 && aceSide !== 1) {
        consider(aceSide ? v : v - 4, s, A, 2);
      }
    }
  }
  if (!bn) {
    for (let s = 0; s < 4; s++) {
      for (let h = T[p * 4 + s], left = h; left; left &= left - 1) {
        const n = 31 - Math.clz32(left & -left);
        if (n === A) {
          consider(aceSide === 2 ? -15 : -1, s, n, 0);
          continue;
        }
        if (as[s]) {
          consider(-P[n], s, n, 0);
          continue;
        }
        const [mask, total] = scanBehind(h, n);
        consider(-P[n] - bitsPenalty(mask) + (total - countBits(mask)) * 0.8, s, n, 0);
      }
    }
  }
  applyMove(p, bs, bn, bk);
}

// t = { meja, pembuka, counts, tertutup, tanpa, tutupku, me }. Mengembalikan { c, sisi } atau { c, tutup: true }.
export const chooseMove = (t, hand, level = 'medium') => ({ easy, medium, hard })[level](t, hand);
