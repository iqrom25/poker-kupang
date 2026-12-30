// Aturan pre-move 7 Sekop: menyusun langkah yang disiapkan sebelum giliran, dan memeriksanya lagi saat giliran tiba.
// Langkah = { c, side? } untuk menurunkan kartu, atau { c, closed: true } untuk menutupnya.
import { A, SIDE_NAMES, cardValue, check, placements, playableCards } from './engine.js';

// Belum ada kartuku yang bisa turun, jadi yang disiapkan adalah menutup kartu.
// Sebelum 7♠ turun meja masih kosong, jadi belum bisa dipastikan.
export const willClose = (t, hand) => !t.opening && !playableCards(t, hand).length;

export function prepare(t, hand, c, side) {
  if (willClose(t, hand)) {
    return { c, closed: true };
  }
  if (cardValue(c) !== A) {
    return { c };
  }
  const sides = placements(t.board, c);
  return { c, side: sides.length === 1 ? sides[0] : side };
}

// Alasan langkah yang disiapkan tidak sah di giliranku, atau undefined.
export function turnError(t, hand, move) {
  const { err, side } = check(t, hand, move);
  if (err) {
    return err;
  }
  // sisi A bisa berubah kalau A lain turun lebih dulu
  if (move.side && move.side !== side) {
    return `A sekarang harus ditutup di ${SIDE_NAMES[side]}.`;
  }
}
