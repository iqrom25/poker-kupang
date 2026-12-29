import { cardValue, suit, penalty, cardOf, A } from './engine.js';

const RIVAL_AHEAD = 25;
// Ronde khayalan yang cepat. Tangan disimpan sebagai bit: tangan[kursi * 4 + gambar], bit ke-n = memegang kartu bernilai n.
const countBits = (m) => {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
};
const P = Array.from({ length: 15 }, (_, n) => (n < 2 ? 0 : penalty(cardOf(n, 0), 'low')));
const AS = 1 << A;
const CLOSED = 0;
const BELOW = 1;
const ABOVE = 2;
const SIDE_BITS = { low: BELOW, high: ABOVE };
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
let aceSide = 0; // 0 = belum ada A yang turun
function loadRound(t, startHands) {
  T.fill(0);
  D.fill(0);
  aceSide = SIDE_BITS[t.board.aceSide] ?? 0;
  t.board.rows.forEach((b, s) => {
    lo[s] = b?.lo ?? 0;
    hi[s] = b?.hi ?? 0;
    as[s] = b?.ace ? 1 : 0;
  });
  startHands.forEach((h, p) => {
    const closed = p === t.me ? 0 : t.closedCounts[p];
    handCount[p] = h.length - closed;
    closedCount[p] = t.closedCounts[p];
    h.forEach((c, i) => {
      (i < closed ? D : T)[p * 4 + suit(c)] |= 1 << cardValue(c);
    });
  });
  for (const c of t.myClosed) {
    D[t.me * 4 + suit(c)] |= 1 << cardValue(c);
  }
}
// Kursi berikutnya yang masih memegang kartu, atau -1 kalau semua sudah habis.
function nextSeat(p) {
  for (let k = 1; k <= 4; k++) {
    if (handCount[(p + k) % 4]) {
      return (p + k) % 4;
    }
  }
  return -1;
}
function finalPenalty(p) {
  let total = 0;
  for (let s = 0; s < 4; s++) {
    const cards = T[p * 4 + s] | D[p * 4 + s];
    total += bitsPenalty(cards) + (aceSide === ABOVE && cards & AS ? 14 : 0);
  }
  return total;
}
// Hasilnya untukku, makin kecil makin baik: nilai kartuku yang mati, ditambah untuk tiap lawan yang nilainya di bawahku karena yang dihitung adalah urutan juara.
export function simulate(t, startHands, m) {
  const { me } = t;
  loadRound(t, startHands);
  applyMove(me, suit(m.c), cardValue(m.c), m.closed ? CLOSED : (SIDE_BITS[m.side] ?? BELOW));
  // yang habis tanpa menutup langsung mengakhiri ronde
  for (let p = me; handCount[p] || closedCount[p];) {
    p = nextSeat(p);
    if (p < 0) {
      break;
    }
    quickMove(p);
  }
  const mine = finalPenalty(me);
  const ahead = [0, 1, 2, 3].filter((p) => p !== me && finalPenalty(p) < mine).length;
  return mine + ahead * RIVAL_AHEAD;
}
// side: CLOSED, BELOW, atau ABOVE
function applyMove(p, s, n, side) {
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
// Kartu yang dipegang di belakang kartu n: mask = bit kartunya, total = semua kartu di belakang n, reach = jarak ke yang terjauh.
function scanBehind(h, n) {
  let mask = 0;
  let total = 0;
  let reach = 0;
  if (n >= 7) {
    const x = h & (above(n) | (aceSide === ABOVE ? AS : 0));
    mask |= x;
    total += 13 - n + (aceSide === ABOVE ? 1 : 0);
    if (x) {
      reach = 31 - Math.clz32(x) - n;
    }
  }
  if (n <= 7) {
    const x = h & below(n);
    const ace = aceSide !== ABOVE && h & AS;
    mask |= x | ace;
    total += n - 2 + (aceSide !== ABOVE ? 1 : 0);
    if (ace) {
      reach = Math.max(reach, n - 1);
    } else if (x) {
      reach = Math.max(reach, n - (31 - Math.clz32(x & -x)));
    }
  }
  return [mask, total, reach];
}
// Langkah terbaik sejauh ini, diisi oleh consider().
const best = { value: 0, suit: 0, card: 0, side: CLOSED };
function consider(value, s, n, side) {
  const v = value + Math.random() * 2;
  if (v > best.value) {
    best.value = v;
    best.suit = s;
    best.card = n;
    best.side = side;
  }
}
const SIX_OR_EIGHT = (1 << 6) | (1 << 8);
function considerCard(h, s, n) {
  const [mask, total, reach] = scanBehind(h, n);
  const mine = countBits(mask);
  let v = mine * 3 + reach * 1.2 - (total - mine) * 1.1;
  if (n === 7) {
    v += mask & SIX_OR_EIGHT ? 6 : -4;
  }
  consider(v + P[n] / 25, s, n, n > 7 ? ABOVE : BELOW);
}
// A mematikan sisa kartu gambar ini, punyaku dan punya lawan.
function considerAce(h, s) {
  const left = h & ~AS;
  const v = 4 - bitsPenalty(left) + (12 - (hi[s] - lo[s] + 1) - countBits(left)) * 1.5;
  if (lo[s] === 2 && aceSide !== ABOVE) {
    consider(v, s, A, BELOW);
  }
  if (hi[s] === 13 && aceSide !== BELOW) {
    consider(aceSide ? v : v - 4, s, A, ABOVE);
  }
}
function considerPlaying(h, s) {
  if (!hi[s]) {
    if (h & (1 << 7)) {
      considerCard(h, s, 7);
    }
    return;
  }
  if (as[s]) {
    return;
  }
  if (hi[s] < 13 && h & (2 << hi[s])) {
    considerCard(h, s, hi[s] + 1);
  }
  if (lo[s] > 2 && h & (1 << (lo[s] - 1))) {
    considerCard(h, s, lo[s] - 1);
  }
  if (h & AS) {
    considerAce(h, s);
  }
}
function considerClosing(h, s) {
  for (let left = h; left; left &= left - 1) {
    const n = 31 - Math.clz32(left & -left);
    if (n === A) {
      consider(aceSide === ABOVE ? -15 : -1, s, n, CLOSED);
    } else if (as[s]) {
      consider(-P[n], s, n, CLOSED);
    } else {
      const [mask, total] = scanBehind(h, n);
      const v = -P[n] - bitsPenalty(mask) + (total - countBits(mask)) * 0.8;
      consider(v, s, n, CLOSED);
    }
  }
}
// Pertimbangan yang sama dengan medium, ditambah sedikit acak.
function quickMove(p) {
  best.value = -Infinity;
  best.card = 0;
  for (let s = 0; s < 4; s++) {
    considerPlaying(T[p * 4 + s], s);
  }
  if (!best.card) {
    for (let s = 0; s < 4; s++) {
      considerClosing(T[p * 4 + s], s);
    }
  }
  applyMove(p, best.suit, best.card, best.side);
}
