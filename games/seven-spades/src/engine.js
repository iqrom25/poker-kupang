// Mesin aturan 7 Sekop. Murni data (bisa di-JSON), tanpa DOM, dipakai host, klien, bot, dan tes.
import { SUITS, SUIT_NAMES, rank, suit, isRed, cardLabel } from '@dudumain/shared/cards/deck.js';
import { ARENAS } from '@dudumain/shared/scene/arenas.js';
import { cleanCfg } from './config.js';
import { shuffle } from '@dudumain/shared/cards/shuffle.js';
export * from './config.js';
export { SUITS, SUIT_NAMES, suit, isRed, cardLabel, ARENAS };

// Nilai kartu di susunan: 2 sampai K = 2..13, dan A = 14. A adalah kartu penutup: turun di bawah 2 atau di atas K.
export const cardValue = (c) => (rank(c) === 15 ? 2 : rank(c));
export const cardOf = (n, s) => (n === 2 ? 12 : n - 3) * 4 + s;
export const S7 = cardOf(7, 3); // 7 sekop, pembuka permainan
export const A = 14;

// Sebutan sisi A untuk pemain.
export const SIDE_NAMES = { high: 'atas', low: 'bawah' };

// Nilai kartu yang ditutup atau mati di tangan. Jumlah terkecil menjadi juara 1. Kartu lain bernilai sesuai angkanya.
export const CARD_PENALTY = { 6: 60, 7: 100, 8: 80, 11: 11, 12: 12, 13: 13 };
export const ACE_PENALTY = { high: 15, low: 1, none: 1 }; // none: tidak ada A yang turun sampai ronde selesai
export const penalty = (c, aceSide) =>
  cardValue(c) === A
    ? ACE_PENALTY[aceSide ?? 'none']
    : (CARD_PENALTY[cardValue(c)] ?? cardValue(c));
export const totalPenalty = (cards, aceSide) => cards.reduce((n, c) => n + penalty(c, aceSide), 0);

// Meja: baris[gambar] = null (belum dibuka) atau { lo, hi, as }: kartu terendah dan tertinggi yang sudah turun, dan letak A ('atas', 'bawah', atau null).
// arah = letak A pertama yang turun. A gambar lain wajib mengikutinya.
// Begitu A turun, gambar itu selesai: sisi seberangnya juga tidak bisa disambung lagi, dan sisa kartunya hanya bisa ditutup.
export const emptyBoard = () => ({ rows: [null, null, null, null], aceSide: null });

export const copyBoard = (m) => ({ rows: m.rows.map((b) => b && { ...b }), aceSide: m.aceSide });

// Di mana kartu c boleh turun: [] tidak bisa, ['atas', 'bawah'] kalau A bisa di dua sisi dan pemain harus memilih.
export function placements(board, c) {
  const n = cardValue(c);
  const b = board.rows[suit(c)];
  if (n === 7) {
    return b ? [] : ['open'];
  }
  if (!b || b.ace) {
    return [];
  }
  if (n === A) {
    return ['low', 'high'].filter(
      (a) => (a === 'high' ? b.hi === 13 : b.lo === 2) && (!board.aceSide || board.aceSide === a)
    );
  }
  if (n === b.hi + 1) {
    return ['high'];
  }
  return n === b.lo - 1 ? ['low'] : [];
}
// Menaruh kartu di meja tanpa memeriksa aturan. Dipakai juga oleh bot untuk mencoba-coba.
export function placeCard(board, c, side) {
  const s = suit(c);
  const n = cardValue(c);
  const b = board.rows[s];
  if (n === 7) {
    board.rows[s] = { lo: 7, hi: 7, ace: null };
  } else if (n === A) {
    b.ace = side;
    board.aceSide ??= side;
  } else if (n > 7) {
    b.hi = n;
  } else {
    b.lo = n;
  }
}
// t = { meja, pembuka }. pembuka = belum ada kartu turun, jadi hanya 7 sekop yang boleh.
export const playableCards = (t, hand) =>
  t.opening ? hand.filter((c) => c === S7) : hand.filter((c) => placements(t.board, c).length);
// Alasan kartu c tidak bisa turun.
function placementError(board, c) {
  const s = SUITS[suit(c)];
  const row = board.rows[suit(c)];
  if (!row) {
    return `7${s} belum dibuka.`;
  }
  if (row.ace) {
    return `${s} sudah ditutup A, tidak bisa disambung lagi.`;
  }
  if (cardValue(c) !== A) {
    return `${cardLabel(c)} belum bersambung dengan susunan ${s}.`;
  }
  return board.aceSide
    ? `A harus ditutup di ${SIDE_NAMES[board.aceSide]}, sesudah ${board.aceSide === 'high' ? 'K' : '2'}${s}.`
    : `A${s} turun sesudah 2${s} atau K${s}.`;
}
// Memeriksa satu langkah: m = { c, side?, closed? }. Mengembalikan { side } (side 'closed' kalau ditutup) atau { err }.
export function check(t, hand, { c, side, closed } = {}) {
  if (!hand.includes(c)) {
    return { err: 'Kartu itu tidak ada di tanganmu.' };
  }
  if (closed) {
    return playableCards(t, hand).length
      ? { err: 'Masih ada kartu yang bisa kamu turunkan.' }
      : { side: 'closed' };
  }
  if (t.opening && c !== S7) {
    return { err: 'Pembuka harus menurunkan 7♠.' };
  }
  const l = placements(t.board, c);
  if (!l.length) {
    return { err: placementError(t.board, c) };
  }
  if (l.length > 1 && !l.includes(side)) {
    return { err: 'Pilih A ditutup di atas atau di bawah.', choices: l };
  }
  return { side: l.length > 1 ? side : l[0] };
}

export function newMatch(cfg, seats) {
  return {
    cfg: cleanCfg(cfg),
    seats,
    round: 0,
    scores: [0, 0, 0, 0],
    wins: [0, 0, 0, 0],
    phase: 'lobby',
    seq: 0,
    turn: 0,
    hands: [[], [], [], []],
    closed: [[], [], [], []],
    missing: [[], [], [], []],
    board: emptyBoard(),
    opening: true,
    result: null,
    last: null
  };
}
export function deal(S) {
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i)); // tanpa joker, 13 kartu tiap pemain
  S.round++;
  S.hands = [0, 1, 2, 3].map(() => deck.splice(0, 13));
  S.closed = [[], [], [], []]; // kartu yang ditutup tiap pemain, isinya rahasia sampai ronde selesai
  S.missing = [[], [], [], []]; // kartu yang pasti tidak dipegang tiap pemain: siapa pun yang menutup kartu berarti tidak punya kartu yang bisa turun. Diketahui semua orang.
  S.board = emptyBoard();
  S.opening = true;
  S.result = null;
  S.last = null;
  S.turn = S.hands.findIndex((h) => h.includes(S7));
  S.phase = 'play';
  S.seq++;
}
// Kartu satu gambar yang sudah turun, dari yang tertinggi. A selalu terakhir, jadi di meja ia paling depan dan menandai gambar yang sudah selesai.
export function suitCards(board, s) {
  const b = board.rows[s];
  if (!b) {
    return [];
  }
  return [
    ...Array.from({ length: b.hi - b.lo + 1 }, (_, i) => b.hi - i),
    ...(b.ace ? [A] : [])
  ].map((n) => cardOf(n, s));
}
export const openCards = (board) => [0, 1, 2, 3].flatMap((s) => suitCards(board, s));

export function play(S, seat, m) {
  if (S.phase !== 'play' || S.turn !== seat) {
    return { err: 'Belum giliranmu.' };
  }
  const r = check(S, S.hands[seat], m);
  if (r.err) {
    return r;
  }
  const { c } = m;
  S.hands[seat] = S.hands[seat].filter((x) => x !== c);
  S.seq++;
  if (r.side === 'closed') {
    const allCards = Array.from({ length: 52 }, (_, i) => i);
    S.missing[seat] = [...new Set([...S.missing[seat], ...playableCards(S, allCards)])];
    S.closed[seat].push(c);
    S.last = { by: seat, closed: true };
  } else {
    S.board = copyBoard(S.board);
    placeCard(S.board, c, r.side); // disalin supaya tampilan bisa membandingkan keadaan lama dan baru
    S.opening = false;
    S.last = { by: seat, c, side: r.side };
  }
  // habis tanpa pernah menutup: permainan langsung berakhir
  if (!S.hands[seat].length && !S.closed[seat].length) {
    return finishRound(S, seat);
  }
  for (let k = 1; k <= 4; k++) {
    const s = (seat + k) % 4;
    if (S.hands[s].length) {
      S.turn = s;
      return { ok: true };
    }
  }
  return finishRound(S, null);
}
// Urutan dari angka terkecil. Angka yang sama berarti juara yang sama, dan urutan sesudahnya dilewati: 1, 1, 3, 4.
export const placings = (p) => p.map((x) => 1 + p.filter((y) => y < x).length);
function finishRound(S, cleanSeat) {
  // cleanSeat = kursi yang menghabiskan kartu tanpa menutup, atau null
  const c = S.cfg;
  const totals = S.hands.map((h, s) => totalPenalty([...h, ...S.closed[s]], S.board.aceSide));
  const places = placings(totals);
  const earned = places.map((j) => (c.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0])[j - 1]); // juara yang sama mendapat poin yang sama
  S.result = { cleanSeat, penalties: totals, places, earned };
  if (c.end !== 'endless') {
    S.scores = S.scores.map((x, i) => x + earned[i]);
  }
  S.wins = S.wins.map((x, i) => x + (places[i] === 1 ? 1 : 0));
  S.phase =
    (c.end === 'rounds' && S.round >= c.rounds) ||
    (c.end === 'points' && Math.max(...S.scores) >= c.target)
      ? 'over'
      : 'end';
  return { ok: true };
}

// Yang boleh dilihat semua orang, dan yang hanya boleh dilihat satu kursi.
export function publicView(S) {
  const finished = S.phase === 'end' || S.phase === 'over';
  return {
    cfg: S.cfg,
    seats: S.seats.map((s) => ({ name: s.name, bot: !!s.bot, away: !!s.away, av: s.av })),
    round: S.round,
    scores: S.scores,
    wins: S.wins,
    phase: S.phase,
    seq: S.seq,
    turn: S.turn,
    board: S.board,
    opening: S.opening,
    last: S.last,
    counts: S.hands.map((h) => h.length),
    closedCounts: S.closed.map((t) => t.length),
    result: finished ? { ...S.result, closed: S.closed, left: S.hands } : null
  };
}
export function privateView(S, seat) {
  return { me: seat, hand: S.hands[seat], myClosed: S.closed[seat] };
}
