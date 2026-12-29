// Menguji penerjemah data lama. fixtures/old-rooms.json direkam dari versi situs sebelum nama field 7 Sekop diganti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../src/engine.js';
import * as R from '../src/room.js';
import { upgradeMove } from '../src/legacy.js';

const samples = JSON.parse(readFileSync(new URL('./fixtures/old-rooms.json', import.meta.url)));
const OLD_NAMES =
  /"(meja|baris|arah|pembuka|tutup|tanpa|akhir|tertutup|tutupku|bersih|nilai|juara|dapat|sisa|sisi|as)":/;

for (const { room: old, view, now } of Object.values(samples)) {
  const room = R.upgrade(structuredClone(old));
  assert(!OLD_NAMES.test(JSON.stringify(room)), 'masih ada nama lama');
  assert.deepEqual(Object.keys(room.S).sort(), Object.keys(E.newMatch({}, [])).sort());
  assert.equal(R.upgrade(room), room);
  // Halaman lama menerima tampilan yang sama persis seperti dulu.
  assert.deepEqual(R.legacyView(R.view(room, 0, now)), view);
}
{
  // Permainan lama diteruskan sampai selesai.
  let { now } = samples.play;
  const room = R.upgrade(structuredClone(samples.play.room));
  for (let i = 0; i < 100 && room.S.phase === 'play'; i++) {
    now += 3000;
    room.seen = room.seen.map(() => now);
    room.due ??= now;
    R.tick(room, now);
  }
  assert.equal(room.S.phase, 'over');
}
assert.deepEqual(upgradeMove({ a: 'tutup', c: 5 }), { a: 'close', c: 5 });
assert.deepEqual(upgradeMove({ a: 'play', c: 5, sisi: 'atas' }), { a: 'play', c: 5, side: 'high' });
assert.deepEqual(upgradeMove({ a: 'play', c: 5, side: 'low' }), { a: 'play', c: 5, side: 'low' });
console.log('OK: data 7 Sekop versi lama terbaca, dan halaman lama tetap menerima bentuk lamanya.');
