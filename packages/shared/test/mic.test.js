// Menguji penyaring mic: bising saja harus senyap, nada tidak meledak, dan suara keluar dalam rentang wajar.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAME, loadDenoiser, createGate } from '../src/audio/mic-core.js';
const module = new WebAssembly.Module(
  readFileSync(new URL('../assets/rnnoise.wasm', import.meta.url))
);
const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const quiet = new Float32Array(FRAME);
for (const loud of [0.3, 0.1, 0.02, 0.004]) {
  for (let k = 0; k < 4; k++) {
    const g = createGate(loadDenoiser(module));
    let peak = 0;
    for (let i = 0; i < 500; i++) {
      const f = Float32Array.from({ length: FRAME }, () => (Math.random() - 0.5) * loud);
      g.frame(f, quiet);
      peak = Math.max(peak, rms(f));
    }
    assert.equal(peak, 0);
  }
}
// Gerbang dengan pendeteksi tiruan: gema tertahan, suara dekat lolos, dan awal kata tidak terpotong.
const run = (level, far, n = 71) => {
  const g = createGate(() => 0.95);
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = new Float32Array(FRAME).fill(i % 12 < 3 ? level * 0.1 : level); // suara tiruan naik turun seperti suku kata
    g.frame(f, new Float32Array(FRAME).fill(far));
    out.push(rms(f));
  }
  return out;
};
assert.equal(Math.max(...run(0.02, 0.1)), 0);
assert(run(0.09, 0.1).at(-1) > 0.05);
assert(run(0.03, 0).at(-1) > 0.05);
assert(run(0.03, 0)[9] > 0.02);
assert(Math.max(...run(0.9, 0)) < 1);
assert(run(0.0025, 0, 400).at(-1) > 0.02);
assert.equal(Math.max(...run(0.0003, 0)), 0); // mic laptop yang sangat pelan tetap terkirim dan dikuatkan
// tombol ditahan: selalu terkirim
{
  const g = createGate(() => 0.95);
  g.force = true;
  let f;
  for (let i = 0; i < 9; i++) {
    f = new Float32Array(FRAME).fill(0.001);
    g.frame(f, new Float32Array(FRAME).fill(0.1));
  }
  assert(rms(f) > 0);
}
console.log('OK: penyaring mic menahan bising dan gema.');
