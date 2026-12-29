// Mesin aturan 7 Sekop. Murni data (bisa di-JSON), tanpa DOM, dipakai host, klien, bot, dan tes.
import { SUITS, SUIT_NAMES, rank, suit, isRed, cardLabel } from '@dudumain/bersama/deck.js';
import { ARENAS } from '@dudumain/bersama/arenas.js';
import { shuffle } from '@dudumain/bersama/acak.js';
export { SUITS, SUIT_NAMES, suit, isRed, cardLabel, ARENAS };

// Nilai kartu di susunan: 2 sampai K = 2..13, dan A = 14. A adalah kartu penutup: turun di bawah 2 atau di atas K.
export const nilai = (c) => (rank(c) === 15 ? 2 : rank(c));
export const kartu = (n, s) => (n === 2 ? 12 : n - 3) * 4 + s;
export const S7 = kartu(7, 3); // 7 sekop, pembuka permainan
export const A = 14;

// Nilai kartu yang ditutup atau mati di tangan. Jumlah terkecil menjadi juara 1. Kartu lain bernilai sesuai angkanya.
export const BEBAN = { 6: 60, 7: 100, 8: 80, 11: 11, 12: 12, 13: 13 };
export const BEBAN_A = { atas: 15, bawah: 1, belum: 1 }; // belum: tidak ada A yang turun sampai ronde selesai
export const beban = (c, arah) =>
  nilai(c) === A ? BEBAN_A[arah ?? 'belum'] : (BEBAN[nilai(c)] ?? nilai(c));
export const jumlah = (cards, arah) => cards.reduce((n, c) => n + beban(c, arah), 0);

export const DEFAULT_CFG = {
  arena: 'pantai', // latar tempat main, tidak mengubah aturan
  hint: false, // tombol Saran yang memilihkan kartu
  bot: 'medium', // kepintaran bot: easy, medium, hard
  points: 'rank', // 'win': juara 1 = 1 poin | 'rank': 5-3-1-0
  end: 'rounds', // 'rounds': sesudah sekian ronde | 'points': sampai target poin | 'endless' (tanpa hitung poin)
  rounds: 5,
  target: 20,
  timer: 30 // detik per giliran, hanya saat main bersama
};
const CHOICES = {
  arena: ARENAS.map((a) => a[0]),
  hint: [true, false],
  bot: ['easy', 'medium', 'hard'],
  points: ['win', 'rank'],
  end: ['rounds', 'points', 'endless'],
  timer: [0, 15, 30, 60]
};
export const LIMITS = { rounds: [1, 100], target: [1, 500] }; // angka bebas dalam rentang ini
export function cleanCfg(c) {
  const o = { ...DEFAULT_CFG };
  for (const k in CHOICES) {
    if (c && CHOICES[k].includes(c[k])) {
      o[k] = c[k];
    }
  }
  for (const k in LIMITS) {
    if (c && Number.isInteger(c[k]) && c[k] >= LIMITS[k][0] && c[k] <= LIMITS[k][1]) {
      o[k] = c[k];
    }
  }
  return o;
}

// Meja: baris[gambar] = null (belum dibuka) atau { lo, hi, as }: kartu terendah dan tertinggi yang sudah turun, dan letak A ('atas', 'bawah', atau null).
// arah = letak A pertama yang turun. A gambar lain wajib mengikutinya.
// Begitu A turun, gambar itu selesai: sisi seberangnya juga tidak bisa disambung lagi, dan sisa kartunya hanya bisa ditutup.
export const mejaKosong = () => ({ baris: [null, null, null, null], arah: null });

export const salinMeja = (m) => ({ baris: m.baris.map((b) => b && { ...b }), arah: m.arah });

// Di mana kartu c boleh turun: [] tidak bisa, ['atas', 'bawah'] kalau A bisa di dua sisi dan pemain harus memilih.
export function letak(meja, c) {
  const n = nilai(c);
  const b = meja.baris[suit(c)];
  if (n === 7) {
    return b ? [] : ['buka'];
  }
  if (!b || b.as) {
    return [];
  }
  if (n === A) {
    return ['bawah', 'atas'].filter(
      (a) => (a === 'atas' ? b.hi === 13 : b.lo === 2) && (!meja.arah || meja.arah === a)
    );
  }
  return n === b.hi + 1 ? ['atas'] : n === b.lo - 1 ? ['bawah'] : [];
}
// Menaruh kartu di meja tanpa memeriksa aturan. Dipakai juga oleh bot untuk mencoba-coba.
export function taruh(meja, c, sisi) {
  const s = suit(c);
  const n = nilai(c);
  const b = meja.baris[s];
  if (n === 7) {
    meja.baris[s] = { lo: 7, hi: 7, as: null };
  } else if (n === A) {
    b.as = sisi;
    meja.arah ??= sisi;
  } else if (n > 7) {
    b.hi = n;
  } else {
    b.lo = n;
  }
}
// t = { meja, pembuka }. pembuka = belum ada kartu turun, jadi hanya 7 sekop yang boleh.
export const bisaTurun = (t, hand) =>
  t.pembuka ? hand.filter((c) => c === S7) : hand.filter((c) => letak(t.meja, c).length);
// Memeriksa satu langkah: m = { c, sisi?, tutup? }. Mengembalikan { sisi } (sisi 'tutup' kalau ditutup) atau { err }.
export function check(t, hand, { c, sisi, tutup } = {}) {
  if (!hand.includes(c)) {
    return { err: 'Kartu itu tidak ada di tanganmu.' };
  }
  if (tutup) {
    return bisaTurun(t, hand).length
      ? { err: 'Masih ada kartu yang bisa kamu turunkan.' }
      : { sisi: 'tutup' };
  }
  if (t.pembuka && c !== S7) {
    return { err: 'Pembuka harus menurunkan 7♠.' };
  }
  const l = letak(t.meja, c);
  if (!l.length) {
    const s = SUITS[suit(c)];
    const b = t.meja.baris[suit(c)];
    if (!b) {
      return { err: `7${s} belum dibuka.` };
    }
    if (b.as) {
      return { err: `${s} sudah ditutup A, tidak bisa disambung lagi.` };
    }
    if (nilai(c) === A) {
      return {
        err: !t.meja.arah
          ? `A${s} turun sesudah 2${s} atau K${s}.`
          : `A harus ditutup di ${t.meja.arah}, sesudah ${t.meja.arah === 'atas' ? 'K' : '2'}${s}.`
      };
    }
    return { err: `${cardLabel(c)} belum bersambung dengan susunan ${s}.` };
  }
  if (l.length > 1 && !l.includes(sisi)) {
    return { err: 'Pilih A ditutup di atas atau di bawah.', pilih: l };
  }
  return { sisi: l.length > 1 ? sisi : l[0] };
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
    tutup: [[], [], [], []],
    tanpa: [[], [], [], []],
    meja: mejaKosong(),
    pembuka: true,
    akhir: null,
    last: null
  };
}
export function deal(S) {
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => i)); // tanpa joker, 13 kartu tiap pemain
  S.round++;
  S.hands = [0, 1, 2, 3].map(() => deck.splice(0, 13));
  S.tutup = [[], [], [], []]; // kartu yang ditutup tiap pemain, isinya rahasia sampai ronde selesai
  S.tanpa = [[], [], [], []]; // kartu yang pasti tidak dipegang tiap pemain: siapa pun yang menutup kartu berarti tidak punya kartu yang bisa turun. Diketahui semua orang.
  S.meja = mejaKosong();
  S.pembuka = true;
  S.akhir = null;
  S.last = null;
  S.turn = S.hands.findIndex((h) => h.includes(S7));
  S.phase = 'play';
  S.seq++;
}
// Kartu satu gambar yang sudah turun, dari yang tertinggi. A selalu terakhir, jadi di meja ia paling depan dan menandai gambar yang sudah selesai.
export function susunan(meja, s) {
  const b = meja.baris[s];
  if (!b) {
    return [];
  }
  return [...Array.from({ length: b.hi - b.lo + 1 }, (_, i) => b.hi - i), ...(b.as ? [A] : [])].map(
    (n) => kartu(n, s)
  );
}
export const terbuka = (meja) => [0, 1, 2, 3].flatMap((s) => susunan(meja, s));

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
  if (r.sisi === 'tutup') {
    const semua = Array.from({ length: 52 }, (_, i) => i);
    S.tanpa[seat] = [...new Set([...S.tanpa[seat], ...bisaTurun(S, semua)])];
    S.tutup[seat].push(c);
    S.last = { by: seat, tutup: true };
  } else {
    S.meja = salinMeja(S.meja);
    taruh(S.meja, c, r.sisi); // disalin supaya tampilan bisa membandingkan keadaan lama dan baru
    S.pembuka = false;
    S.last = { by: seat, c, sisi: r.sisi };
  }
  // habis tanpa pernah menutup: permainan langsung berakhir
  if (!S.hands[seat].length && !S.tutup[seat].length) {
    return selesai(S, seat);
  }
  for (let k = 1; k <= 4; k++) {
    const s = (seat + k) % 4;
    if (S.hands[s].length) {
      S.turn = s;
      return { ok: true };
    }
  }
  return selesai(S, null);
}
// Urutan dari angka terkecil. Angka yang sama berarti juara yang sama, dan urutan sesudahnya dilewati: 1, 1, 3, 4.
export const peringkat = (p) => p.map((x) => 1 + p.filter((y) => y < x).length);
function selesai(S, bersih) {
  // bersih = kursi yang menghabiskan kartu tanpa menutup, atau null
  const c = S.cfg;
  const nilaiKartu = S.hands.map((h, s) => jumlah([...h, ...S.tutup[s]], S.meja.arah));
  const juara = peringkat(nilaiKartu);
  const dapat = juara.map((j) => (c.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0])[j - 1]); // juara yang sama mendapat poin yang sama
  S.akhir = { bersih, nilai: nilaiKartu, juara, dapat };
  if (c.end !== 'endless') {
    S.scores = S.scores.map((x, i) => x + dapat[i]);
  }
  S.wins = S.wins.map((x, i) => x + (juara[i] === 1 ? 1 : 0));
  S.phase =
    (c.end === 'rounds' && S.round >= c.rounds) ||
    (c.end === 'points' && Math.max(...S.scores) >= c.target)
      ? 'over'
      : 'end';
  return { ok: true };
}

// Yang boleh dilihat semua orang, dan yang hanya boleh dilihat satu kursi.
export function publicView(S) {
  const usai = S.phase === 'end' || S.phase === 'over';
  return {
    cfg: S.cfg,
    seats: S.seats.map((s) => ({ name: s.name, bot: !!s.bot, away: !!s.away, av: s.av })),
    round: S.round,
    scores: S.scores,
    wins: S.wins,
    phase: S.phase,
    seq: S.seq,
    turn: S.turn,
    meja: S.meja,
    pembuka: S.pembuka,
    last: S.last,
    counts: S.hands.map((h) => h.length),
    tertutup: S.tutup.map((t) => t.length),
    akhir: usai ? { ...S.akhir, tutup: S.tutup, sisa: S.hands } : null
  };
}
export function privateView(S, seat) {
  return { me: seat, hand: S.hands[seat], tutupku: S.tutup[seat] };
}
