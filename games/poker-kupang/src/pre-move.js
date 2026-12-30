// Aturan pre-move Poker Kupang: langkah apa yang boleh disiapkan sebelum giliran, dan apakah langkah itu masih sah saat giliran tiba.
// Langkah = { cards } untuk menurunkan kartu, atau { skip: true }.
import { check, classify } from './combos.js';

// Alasan kartu ini tidak bisa disiapkan, atau undefined. t = keadaan meja seperti di check(), ditambah passed.
export function prepareError(t, hand, cards) {
  const { pile } = t;
  // Meja bisa bersih dulu sebelum giliranku, jadi kartu di meja sekarang belum tentu yang harus dilawan.
  const mayClear = !pile || pile.by === t.me || t.passed[t.me];
  // Satuan di meja bisa berubah menjadi joker, yang hanya kalah oleh 4 daun.
  const mayMeetJoker =
    t.cfg.joker && pile?.type === 'single' && classify(cards, t.cfg)?.type === 'quad';
  const table = mayClear || mayMeetJoker ? { ...t, pile: null, opening: false } : t;
  return check(table, hand, cards).err;
}

// Alasan langkah yang disiapkan tidak sah di giliranku, atau undefined.
export function turnError(t, hand, move) {
  if (move.skip) {
    return t.pile ? undefined : 'Meja bersih, jadi kamu yang membuka.';
  }
  return check(t, hand, move.cards).err;
}
