// Juara dan poin ronde, untuk permainan yang pemenangnya diurutkan dari angka terkecil.

// Angka yang sama berarti juara yang sama, dan urutan sesudahnya dilewati: 1, 1, 3, 4.
export const placings = (totals) => totals.map((x) => 1 + totals.filter((y) => y < x).length);

const ROUND_POINTS = { win: [1, 0, 0, 0], rank: [5, 3, 1, 0] };

// Mencatat hasil ronde di keadaan S: poin, jumlah juara 1, dan apakah permainan sudah selesai.
// Mengembalikan poin yang didapat tiap kursi. Juara yang sama mendapat poin yang sama.
export function scoreRound(S, places) {
  const { points, end, rounds, target } = S.cfg;
  const earned = places.map((place) => ROUND_POINTS[points][place - 1]);
  if (end !== 'endless') {
    S.scores = S.scores.map((x, i) => x + earned[i]);
  }
  S.wins = S.wins.map((x, i) => x + (places[i] === 1 ? 1 : 0));
  const over =
    (end === 'rounds' && S.round >= rounds) ||
    (end === 'points' && Math.max(...S.scores) >= target);
  S.phase = over ? 'over' : 'end';
  return earned;
}
