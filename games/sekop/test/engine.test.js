// Menguji aturan 7 Sekop, lalu memainkan banyak ronde antar bot. Tiap langkah dibandingkan dengan aturan yang ditulis ulang secara terpisah.
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { chooseMove, langkahSah, HARD } from '../src/bot.js';
import { turnInfo } from '../src/room.js';

const k = (s) => {
  const n = { A: 14, K: 13, Q: 12, J: 11 }[s.slice(0, -1)] ?? +s.slice(0, -1);
  return E.kartu(n, E.SUITS.indexOf(s.slice(-1)));
};
const kk = (s) => (s ? s.split(' ').map(k) : []);
const seats = [0, 1, 2, 3].map((i) => ({ name: 'P' + i, av: [] }));
for (let c = 0; c < 52; c++) {
  assert.equal(E.kartu(E.nilai(c), E.suit(c)), c);
  assert.equal(k(E.cardLabel(c)), c);
}
assert.equal(E.cardLabel(E.S7), '7♠');

// meja dari daftar kartu yang sudah turun
const meja = (s, sisi = {}) => {
  const m = E.mejaKosong();
  for (const x of s.split(' ')) {
    E.taruh(m, k(x), sisi[x]);
  }
  return m;
};
const boleh = (m, s) => E.letak(m, k(s));
{
  // urutan naik dan turun, 7 baru, dan kartu yang belum bersambung
  const m = meja('7♠ 8♠ 6♠');
  assert.deepEqual(
    ['9♠', '5♠', '10♠', '4♠', '7♥', '8♥', '7♠', 'A♠'].map((x) => boleh(m, x).length),
    [1, 1, 0, 0, 1, 0, 0, 0]
  );
}
{
  // A: penutup atas atau bawah, dan arah pertama diikuti semua gambar
  const semua = (s) =>
    ['7', '8', '9', '10', 'J', 'Q', 'K', '6', '5', '4', '3', '2'].map((n) => n + s).join(' ');
  const m = meja(semua('♠') + ' ' + semua('♥') + ' 7♦ 6♦ 5♦ 4♦ 3♦ 2♦ 7♣ 8♣ 9♣ 10♣ J♣ Q♣ K♣');
  assert.deepEqual(boleh(m, 'A♠'), ['bawah', 'atas']);
  assert.deepEqual(boleh(m, 'A♦'), ['bawah']);
  assert.deepEqual(boleh(m, 'A♣'), ['atas']);
  const t = { meja: m, pembuka: false };
  assert(E.check(t, kk('A♠'), { c: k('A♠') }).pilih);
  assert.equal(E.check(t, kk('A♠'), { c: k('A♠'), sisi: 'atas' }).sisi, 'atas');
  assert(E.check(t, kk('A♠'), { c: k('A♠'), sisi: 'x' }).err);
  E.taruh(m, k('A♠'), 'bawah');
  assert.equal(m.arah, 'bawah');
  assert.deepEqual(boleh(m, 'A♠'), []);
  assert.deepEqual(boleh(m, 'A♥'), ['bawah']);
  assert.deepEqual(boleh(m, 'A♦'), ['bawah']);
  assert.deepEqual(boleh(m, 'A♣'), []);
  assert.deepEqual(boleh(m, '8♦'), ['atas']);
  E.taruh(m, k('A♦'), 'bawah');
  assert.deepEqual(boleh(m, '8♦'), []); // A mematikan gambar itu, termasuk sisi seberangnya
  const mati = { meja: m, pembuka: false };
  assert(/sudah ditutup A/.test(E.check(mati, kk('8♦'), { c: k('8♦') }).err));
  assert.equal(E.check(mati, kk('8♦ K♦'), { c: k('8♦'), tutup: true }).sisi, 'tutup');
  assert.equal(E.susunan(m, 0).at(-1), k('A♦'));
}
{
  // poin
  assert.deepEqual(
    ['2♠', '5♦', '9♥', '10♣', 'J♠', 'Q♠', 'K♠', '6♥', '7♥', '8♥'].map((x) => E.beban(k(x), null)),
    [2, 5, 9, 10, 11, 12, 13, 60, 100, 80]
  );
  assert.deepEqual(
    ['atas', 'bawah', null].map((a) => E.beban(k('A♠'), a)),
    [15, 1, 1]
  );
  assert.deepEqual(E.peringkat([5, 0, 5, 30]), [2, 1, 2, 4]);
}
const siap = (hands, x = {}) => {
  const S = E.newMatch({ rounds: 1, ...x.cfg }, seats);
  return Object.assign(S, { phase: 'play', round: 1, pembuka: false, hands: hands.map(kk) }, x, {
    cfg: S.cfg
  });
};
{
  // pembuka wajib 7♠, giliran searah jarum jam, dan menutup hanya kalau tidak punya pilihan
  const S = siap(['7♠ 7♥ 2♣', '8♠ K♦', '3♦ 4♦', '9♠ 5♣'], { pembuka: true, turn: 0 });
  assert(E.play(S, 0, { c: k('7♥') }).err);
  assert(E.play(S, 0, { c: k('7♠'), tutup: true }).err);
  assert(E.play(S, 1, { c: k('8♠') }).err);
  assert(E.play(S, 0, { c: k('7♠') }).ok);
  assert.equal(S.turn, 1);
  assert(E.play(S, 1, { c: k('K♦'), tutup: true }).err);
  assert(E.play(S, 1, { c: k('K♦') }).err);
  assert(E.play(S, 1, { c: k('8♠') }).ok);
  assert(E.play(S, 2, { c: k('3♦') }).err);
  assert(E.play(S, 2, { c: k('3♦'), tutup: true }).ok);
  assert.deepEqual(S.tutup[2], kk('3♦'));
  assert.equal(S.turn, 3);
  assert.deepEqual(new Set(S.tanpa[2]), new Set(kk('9♠ 6♠ 7♦ 7♣ 7♥')));
  for (const s of [0, 1, 3]) {
    assert(!JSON.stringify({ ...E.publicView(S), ...E.privateView(S, s) }).includes('"tutup":['));
  }
  assert.deepEqual(E.publicView(S).tertutup, [0, 0, 1, 0]);
  assert.deepEqual(E.privateView(S, 2).tutupku, kk('3♦'));
  assert.equal(E.publicView(S).last.c, undefined);
}
{
  // habis tanpa menutup: langsung berakhir, sisa kartu lain mati dan dihitung bersama yang ditutup
  const S = siap(['8♠', 'K♦ 7♦', '6♠ A♣', '9♠'], {
    turn: 0,
    meja: meja('7♠'),
    tutup: [[], [], kk('Q♥'), kk('5♥')]
  });
  E.play(S, 0, { c: k('8♠') });
  assert.equal(S.phase, 'over');
  assert.deepEqual(S.akhir, {
    bersih: 0,
    nilai: [0, 113, 73, 14],
    juara: [1, 4, 3, 2],
    dapat: [5, 0, 1, 3]
  });
  assert.deepEqual(S.scores, [5, 0, 1, 3]);
  assert.deepEqual(S.wins, [1, 0, 0, 0]);
}
{
  // habis tetapi pernah menutup: yang lain tetap bermain sampai kartunya habis
  const S = siap(['8♠', '9♠', '10♠', 'K♦'], {
    turn: 0,
    meja: meja('7♠'),
    tutup: [kk('2♥'), kk('3♥'), kk('4♥'), []]
  });
  E.play(S, 0, { c: k('8♠') });
  assert.equal(S.phase, 'play');
  E.play(S, 1, { c: k('9♠') });
  E.play(S, 2, { c: k('10♠') });
  assert.equal(S.turn, 3);
  E.play(S, 3, { c: k('K♦'), tutup: true });
  assert.deepEqual(S.akhir, {
    bersih: null,
    nilai: [2, 3, 4, 13],
    juara: [1, 2, 3, 4],
    dapat: [5, 3, 1, 0]
  });
}
{
  // tiga cara permainan berakhir
  const habis = (cfg) => {
    const S = siap(['8♠', '9♠', '10♠', '6♥'], { cfg, turn: 0, meja: meja('7♠') });
    E.play(S, 0, { c: k('8♠') });
    return [S.phase, S.scores];
  };
  assert.deepEqual(habis({ end: 'rounds', rounds: 1 }), ['over', [5, 3, 1, 0]]);
  assert.equal(habis({ end: 'rounds', rounds: 2 })[0], 'end');
  assert.equal(habis({ end: 'points', target: 5 })[0], 'over');
  assert.equal(habis({ end: 'points', target: 6 })[0], 'end');
  assert.deepEqual(habis({ end: 'endless' }), ['end', [0, 0, 0, 0]]);
  assert.deepEqual(habis({ points: 'win' })[1], [1, 0, 0, 0]);
  const seri = siap(['8♠', '9♠', '10♠ 2♥', '2♦ K♠'], {
    turn: 0,
    meja: meja('7♠'),
    tutup: [[], kk('3♦'), [], []]
  });
  E.play(seri, 0, { c: k('8♠') });
  // seri: juara dan poinnya sama
  assert.deepEqual(
    [seri.akhir.nilai, seri.akhir.juara, seri.akhir.dapat],
    [
      [0, 12, 12, 15],
      [1, 2, 2, 4],
      [5, 3, 3, 0]
    ]
  );
}
assert.deepEqual(E.cleanCfg({ end: 'x', rounds: 0, target: 1.5, bot: 'hard' }), {
  ...E.DEFAULT_CFG,
  bot: 'hard'
});

// Simulasi. pemeriksa: aturan ditulis ulang dengan himpunan kartu, tanpa memakai letak().
function sah(turun, arah, c) {
  const n = E.nilai(c);
  const s = E.suit(c);
  const ada = (x) => turun.has(E.kartu(x, s));
  if (!turun.size) {
    return c === E.S7;
  }
  if (ada(14)) {
    return false;
  }
  if (n === 14) {
    return (ada(13) && arah !== 'bawah') || (ada(2) && arah !== 'atas');
  }
  return n === 7 || (n > 7 ? ada(n - 1) : ada(n + 1));
}
const N = +process.argv[2] || 200;
const menang = { easy: 0, medium: 0, hard: 0 };
const total = { easy: 0, medium: 0, hard: 0 };
const main = { easy: 0, medium: 0, hard: 0 };
let lama = 0;
let langsung = 0;
let sisa7 = 0;
let tanpaA = 0;
for (let g = 0; g < N; g++) {
  // beberapa ronde pertama memakai bot hard yang penuh
  if (g === 8) {
    HARD.ulang = 40;
  }
  const S = E.newMatch({ end: 'endless' }, seats);
  const level = ['hard', 'medium', 'easy', 'medium'].map((_, i, a) => a[(i + g) % 4]);
  E.deal(S);
  const awal = S.hands.map((h) => [...h]);
  const turun = new Set();
  let arah = null;
  assert.deepEqual(
    awal.map((h) => h.length),
    [13, 13, 13, 13]
  );
  assert.equal(new Set(awal.flat()).size, 52);
  assert(awal[S.turn].includes(E.S7));
  while (S.phase === 'play') {
    const s = S.turn;
    const h = [...S.hands[s]];
    const bisa = h.filter((c) => sah(turun, arah, c));
    assert.deepEqual(new Set(E.bisaTurun(S, h)), new Set(bisa));
    S.tanpa.forEach((t, i) => assert(!t.some((c) => S.hands[i].includes(c)))); // kesimpulan bot tentang lawan selalu benar
    const t0 = performance.now();
    const m = chooseMove(turnInfo(S), h, level[s]);
    lama = Math.max(lama, performance.now() - t0);
    assert(langkahSah(S, h).some((x) => x.c === m.c && !!x.tutup === !!m.tutup));
    assert.equal(!!m.tutup, !bisa.length);
    assert(E.play(S, s, m).ok);
    if (!m.tutup) {
      turun.add(m.c);
      if (E.nilai(m.c) === 14) {
        arah ??= m.sisi;
      }
    }
    assert(turun.size + S.tutup.flat().length <= 52);
  }
  const { nilai, juara, bersih } = S.akhir;
  assert.equal(turun.size + S.hands.flat().length + S.tutup.flat().length, 52);
  assert.deepEqual(new Set(E.terbuka(S.meja)), turun);
  if (bersih !== null) {
    langsung++;
    assert.equal(nilai[bersih], 0);
    assert.equal(juara[bersih], 1);
  } else {
    assert(S.hands.every((h) => !h.length));
  }
  if ([...S.hands.flat()].some((c) => E.nilai(c) === 7)) {
    sisa7++;
  }
  if (!S.meja.arah) {
    tanpaA++;
  }
  level.forEach((l, i) => {
    main[l]++;
    total[l] += nilai[i];
    if (juara[i] === 1) {
      menang[l]++;
    }
  });
}
const rata = (l) => Math.round(total[l] / main[l]);
const juara1 = (l) => Math.round((100 * menang[l]) / main[l]) + '%';
console.log(
  `OK: ${N} ronde, ${langsung} berakhir langsung, ${sisa7} dengan 7 tersisa, ${tanpaA} tanpa A turun. Juara 1 dan rata-rata nilai kartu: ${['easy', 'medium', 'hard'].map((l) => `${l} ${juara1(l)}, ${rata(l)}`).join(' | ')}. Langkah bot terlama ${Math.round(lama)} ms.`
);
// selisih medium dan hard kecil, baru terlihat di ribuan ronde
if (N >= 100) {
  assert(rata('medium') < rata('easy') && rata('hard') < rata('easy'), 'easy harus paling lemah');
}
