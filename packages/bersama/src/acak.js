// Pengacak untuk semua permainan.
// Angka acak 0..n-1 dari pengacak kriptografis. Nilai sisa di ujung dibuang supaya semua angka persis sama peluangnya.
const buf = new Uint32Array(64);
let at = buf.length;
export function randomInt(n) {
  const max = 2 ** 32 - (2 ** 32 % n);
  for (;;) {
    if (at === buf.length) {
      crypto.getRandomValues(buf);
      at = 0;
    }
    const x = buf[at++];
    if (x < max) {
      return x % n;
    }
  }
}
export function shuffle(a) {
  // Fisher-Yates: setiap urutan sama peluangnya
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
