// Menguji penyaring mic: bising saja harus senyap, nada tidak meledak, dan suara keluar dalam rentang wajar.
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { FRAME, loadDenoiser, createGate } from '../public/js/miccore.js';
const module = new WebAssembly.Module(readFileSync(new URL('../public/vendor/rnnoise.wasm', import.meta.url)));
const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length), quiet = new Float32Array(FRAME);
{ const g = createGate(loadDenoiser(module)); let peak = 0; for (let i = 0; i < 500; i++) { const f = Float32Array.from({ length: FRAME }, () => (Math.random() - .5) * .1); g.frame(f, quiet); peak = Math.max(peak, rms(f)); } assert.equal(peak, 0); }
// Gerbang dengan pendeteksi tiruan: gema tertahan, suara dekat lolos, dan awal kata tidak terpotong.
const run = (level, far, n = 60) => { const g = createGate(() => .95), out = []; for (let i = 0; i < n; i++) { const f = new Float32Array(FRAME).fill(level); g.frame(f, new Float32Array(FRAME).fill(far)); out.push(rms(f)); } return out; };
assert.equal(Math.max(...run(.02, .1)), 0); assert(run(.09, .1).at(-1) > .089); assert(run(.03, 0).at(-1) > .029); assert(run(.03, 0)[4] > .02); assert.equal(Math.max(...run(.004, 0)), 0); assert(Math.max(...run(.9, 0)) < 1);
console.log('OK: penyaring mic menahan bising dan gema.');
