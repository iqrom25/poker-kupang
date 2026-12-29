// Kartu yang dimainkan belakangan harus selalu di atas, untuk semua urutan pemain dan jumlah kartu.
import assert from 'node:assert/strict';
import { pileSpots, depth } from '../src/cards/pile.js';
let n = 0;
for (const o of [undefined, { z: 2.45, gap: 0.26 }]) {
  for (const cards of [1, 2, 3, 4, 7, 11]) {
    for (let len = 1; len <= 4; len++) {
      for (let q = 0; q < 4 ** len; q++) {
        const all = pileSpots(
          Array.from({ length: len }, (_, i) => ({ rel: (q >> (i * 2)) & 3, n: cards })),
          1.47,
          (k) => Math.min(0.64, 3 / k) * 1.9,
          o
        ).flat();
        n++;
        // jarak aman supaya tidak berkedip
        for (let i = 1; i < all.length; i++) {
          assert(depth(all[i]) > depth(all[i - 1]) + 0.01);
        }
      }
    }
  }
}
console.log(`OK: urutan tumpukan benar di ${n} susunan.`);
