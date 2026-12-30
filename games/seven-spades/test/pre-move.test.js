// Menguji pre-move: langkah yang disiapkan jalan persis seperti yang dipilih, atau batal.
import assert from 'node:assert/strict';
import { A, S7, cardOf, emptyBoard, placeCard } from '../src/engine.js';
import { prepare, turnError, willClose } from '../src/pre-move.js';

const CLUBS = 1;
const SPADES = 3;
function table(...cards) {
  const board = emptyBoard();
  for (const [c, side] of cards) {
    placeCard(board, c, side);
  }
  return { board, opening: !cards.length };
}
const range = (from, to, s) => {
  const step = from < to ? 1 : -1;
  return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => [cardOf(from + i * step, s)]);
};
const opened = table([S7]);
const nine = cardOf(9, SPADES);
const three = cardOf(3, CLUBS);

// menurunkan: sah kalau sudah tersambung saat giliran tiba
{
  const hand = [cardOf(6, SPADES), nine, three];
  const move = prepare(opened, hand, nine);
  assert.deepEqual(move, { c: nine });
  assert(turnError(opened, hand, move));
  assert.equal(turnError(table([S7], [cardOf(8, SPADES)]), hand, move), undefined);
}
// menutup: batal kalau ternyata ada kartu yang bisa turun
{
  const hand = [nine, three];
  assert(willClose(opened, hand));
  const move = prepare(opened, hand, three);
  assert.deepEqual(move, { c: three, closed: true });
  assert.equal(turnError(opened, hand, move), undefined);
  assert(turnError(table([S7], [cardOf(8, SPADES)]), hand, move));
}
// sebelum 7♠ turun belum bisa dipastikan harus menutup
assert(!willClose(table(), [three]));
assert.deepEqual(prepare(table(), [three], three), { c: three });

// A: sisinya tidak pernah berganti sendiri
{
  const ace = cardOf(A, SPADES);
  const hand = [ace];
  const top = [[S7], ...range(8, 13, SPADES)];
  const bottom = range(6, 2, SPADES);
  const both = table(...top, ...bottom);
  // hanya satu sisi terbuka: sisi itu yang disimpan
  assert.deepEqual(prepare(table(...top), hand, ace), { c: ace, side: 'high' });
  assert.equal(turnError(both, hand, { c: ace, side: 'high' }), undefined);
  // dua sisi terbuka: pakai pilihan pemain
  assert.deepEqual(prepare(both, hand, ace, 'low'), { c: ace, side: 'low' });
  // A lain turun lebih dulu di sisi seberangnya
  const clubs = [[cardOf(7, CLUBS)], ...range(6, 2, CLUBS), [cardOf(A, CLUBS), 'low']];
  const lowOnly = table(...top, ...bottom, ...clubs);
  assert.match(turnError(lowOnly, hand, { c: ace, side: 'high' }), /bawah/);
  assert.equal(turnError(lowOnly, hand, { c: ace, side: 'low' }), undefined);
}
console.log('OK: pre-move 7 Sekop.');
