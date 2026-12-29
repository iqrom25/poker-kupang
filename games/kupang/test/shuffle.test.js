// Uji statistik kocokan: tiap kartu, pasangan kartu, dan urutan ronde harus sama peluangnya untuk semua kursi. Jumlah ulangan bisa diisi: node test/shuffle.test.js 1000000
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
const N = +process.argv[2] || 60000;
const out = [];
// z = seberapa jauh khi-kuadrat dari nilai harapannya, dalam simpangan baku. Acak murni hampir selalu di antara -4 dan 4.
const test = (name, counts, df = counts.length - 1, k = 1) => {
  const n = counts.reduce((a, b) => a + b, 0);
  const chi =
    counts.reduce((a, c) => a + (c - n / counts.length) ** 2 / (n / counts.length), 0) * k;
  const z = (chi - df) / Math.sqrt(2 * df);
  out.push([name, +z.toFixed(2)]);
  assert(Math.abs(z) < 6, `${name}: z = ${z}`);
};
const same = (name, hit, n, p) => {
  const z = (hit - n * p) / Math.sqrt(n * p * (1 - p));
  out.push([name, +z.toFixed(2)]);
  assert(Math.abs(z) < 5.5, `${name}: z = ${z}`);
};
for (const joker of [false, true]) {
  const D = joker ? 54 : 52;
  const tag = joker ? 'joker: ' : 'biasa: ';
  const S = E.newMatch({ ...E.DEFAULT_CFG, joker, redeal: true, end: 'endless' }, [{}, {}, {}, {}]);
  const seat = Array.from({ length: D }, () => [0, 0, 0, 0]);
  const extra = Array(16).fill(0);
  const re = [0, 0, 0, 0];
  let old = null;
  let stay = 0;
  let n = 0;
  let pair = 0;
  let both = 0;
  for (let i = 0; i < N; i++) {
    S.round = 1;
    S.prev = [i % 4, (i + 1) % 4, (i + 2) % 4, (i + 3) % 4];
    const again = i % 5 === 4; // pemenang ronde lalu berganti-ganti, dan sebagian lewat jalur kocok ulang
    if (again) {
      S.phase = 'shown';
      E.finishShown(S);
    } else {
      E.deal(S);
    }
    const at = Array(D);
    S.hands.forEach((h, s) => h.forEach((c) => (at[c] = s)));
    assert.equal(at.filter((x) => x !== undefined).length, D);
    for (let c = 0; c < D; c++) {
      seat[c][at[c]]++;
      if (old) {
        n++;
        stay += at[c] === old[c];
      }
    }
    old = at;
    if (at[20] === at[24]) {
      pair++;
    }
    if (again) {
      re[at[51]]++;
    }
    if (joker) {
      const big = [0, 1, 2, 3].filter((s) => S.hands[s].length === 14);
      assert.equal(big.length, 2);
      extra[big[0] * 4 + big[1]]++;
      both += at[52] === at[53];
    }
  }
  test(tag + 'tiap kartu ke tiap kursi', seat.flat(), 3 * (D - 1), (D - 1) / D);
  /* jumlah kartu tiap kursi sudah tetap, jadi derajat bebasnya lebih kecil */ test(
    tag + 'sesudah kocok ulang',
    re
  );
  same(tag + 'kartu kembali ke pemain yang sama di ronde berikutnya', stay, n, 0.25);
  const p = joker ? (2 * (13 * 12 + 14 * 13)) / (54 * 53) : 12 / 51;
  same(tag + 'dua kartu di pemain yang sama', pair, N, p);
  if (joker) {
    same('joker: dua joker di pemain yang sama', both, N, p);
    test(
      'joker: siapa yang dapat 14 kartu',
      extra.filter((x) => x)
    );
  }
}
{
  const k = {};
  for (let i = 0; i < N * 2; i++) {
    const s = E.shuffle([0, 1, 2, 3]).join('');
    k[s] = (k[s] || 0) + 1;
  }
  assert.equal(Object.keys(k).length, 24);
  test('semua 24 urutan dari 4 kartu', Object.values(k));
}
if (process.argv[2]) {
  console.table(out);
}
console.log(
  `OK: kocokan merata di ${N * 2} pembagian, simpangan terbesar ${Math.max(...out.map((o) => Math.abs(o[1])))}.`
);
