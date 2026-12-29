// Dek kartu dan nama-namanya. Urutan nilainya mengikuti permainan yang ada: 3 terkecil, 2 terbesar, lalu joker.
// Kartu = angka 0..53. 0..51: nilai 3..15 (J=11 Q=12 K=13 A=14 2=15) x 4 gambar. 52 = joker hitam, 53 = joker merah.
export const SUITS = ['♦', '♣', '♥', '♠'];
export const SUIT_NAMES = ['wajik', 'keriting', 'hati', 'sekop'];
export const JOKER_BLACK = 52;
export const JOKER_RED = 53;

export const isJoker = (c) => c >= 52;
export const rank = (c) => (isJoker(c) ? 16 : 3 + (c >> 2));
export const suit = (c) => (isJoker(c) ? -1 : c & 3);
export const isRed = (c) => c === 53 || (c < 52 && (c & 1) === 0);
export const rankLabel = (r) =>
  ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: 'Joker' })[r] || String(r);
export function cardLabel(c) {
  if (isJoker(c)) {
    return c === JOKER_RED ? 'Joker merah' : 'Joker hitam';
  }
  return rankLabel(rank(c)) + SUITS[suit(c)];
}
