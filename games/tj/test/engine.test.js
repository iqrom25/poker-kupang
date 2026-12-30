// Menguji aturan TJ, lalu memainkan banyak ronde antar bot. Penghitung kombinasi dibandingkan dengan versi yang ditulis ulang secara terpisah.
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { chooseMove } from '../src/bot.js';
import { turnInfo } from '../src/room.js';

const k = (s) => {
  const n = { A: 1, K: 13, Q: 12, J: 11 }[s.slice(0, -1)] ?? +s.slice(0, -1);
  return E.cardOf(n, E.SUITS.indexOf(s.slice(-1)));
};
const kk = (s) => (s ? s.split(' ').map(k) : []);
const seats = [0, 1, 2, 3].map((i) => ({ name: 'P' + i, av: [] }));
for (let c = 0; c < 52; c++) {
  assert.equal(E.cardOf(E.cardValue(c), E.suit(c)), c);
  assert.equal(k(E.cardLabel(c)), c);
}
{
  // joker: tiga kartu lain yang seangka dengan kartu terbuka
  assert.deepEqual(new Set(E.jokersOf(k('5♥'))), new Set(kk('5♦ 5♣ 5♠')));
}
{
  // pair dan seri, dengan kartu terbuka 5♥
  const kind = (s) => E.meldKind(kk(s), k('5♥'));
  for (const s of ['9♠ 9♥ 9♦', '9♠ 9♥ 9♦ 9♣', '9♠ 9♥ 5♦', '9♠ 5♣ 5♦', '5♠ 5♣ 5♦', '9♠ 5♠ 5♣ 5♦']) {
    assert.equal(kind(s), 'set', s);
  }
  for (const s of [
    'A♥ 2♥ 3♥',
    'J♥ Q♥ K♥',
    '3♠ 4♠ 5♠',
    '3♠ 5♦ 4♠',
    '8♠ 5♦ 10♠',
    'Q♠ K♠ 5♦',
    '7♣ 8♣ 9♣ 10♣ J♣ Q♣ K♣',
    '6♣ 5♦ 5♣ 9♣'
  ]) {
    assert.equal(kind(s), 'run', s);
  }
  for (const s of [
    '9♠ 9♥',
    'Q♥ K♥ A♥',
    'K♥ A♥ 2♥',
    '6♥ 7♥ 8♠',
    '6♥ 7♥ 9♥',
    '9♠ 9♥ 9♦ 5♦ 5♣',
    '6♠ 5♦ 9♠'
  ]) {
    assert.equal(kind(s), null, s);
  }
}
{
  // susunan terbaik dan nilai sisanya
  const total = (s, open = '5♥') => E.arrange(kk(s), k(open)).total;
  assert.equal(total('9♠ 9♥ 9♦ A♥ 2♥ 3♥ 4♥'), 0);
  assert.equal(total('7♣ 8♣ 9♣ 10♣ J♣ Q♣ K♣'), 0);
  assert.equal(total('9♠ 9♥ 5♦ A♥ 5♣ 5♠ 4♥'), 0);
  assert.equal(total('9♠ 9♥ 9♦ A♥ K♠ Q♦ 2♣'), 23);
  assert.equal(total('9♠ 7♥ K♦ A♥ J♠ Q♦ 2♣', '3♥'), 9 + 7 + 10 + 1 + 10 + 10 + 2);
  // joker selalu dipakai kalau bisa, dan bernilai 15 kalau tidak
  assert.equal(total('9♠ 9♥ 5♦ A♥ K♠ 7♦ 3♣'), 1 + 10 + 7 + 3);
  assert.equal(total('9♠ 6♥ 5♦ A♣ K♥ 2♦ 7♣'), 9 + 6 + 15 + 1 + 10 + 2 + 7);
  assert.deepEqual(E.arrange(kk('8♠ 5♦ 10♠ Q♠ K♠ 5♣ 2♦'), k('5♥')).melds, [
    { kind: 'run', cards: kk('8♠ 5♦ 10♠') },
    { kind: 'run', cards: kk('5♣ Q♠ K♠') }
  ]);
}
// Penghitung kedua: mencoba semua pembagian tanpa jalan pintas, dengan joker diganti satu per satu.
function slowTotal(hand, open) {
  const isWild = (c) => E.cardLabel(c).slice(0, -1) === E.cardLabel(open).slice(0, -1);
  const isMeld = (cards) => {
    const jokers = cards.filter(isWild).length;
    const rest = cards.filter((c) => !isWild(c));
    const size = cards.length;
    for (let s = 0; s < 4; s++) {
      for (let low = 1; low + size - 1 <= 13; low++) {
        const wanted = Array.from({ length: size }, (_, i) => E.cardOf(low + i, s));
        if (rest.every((c) => wanted.includes(c)) && wanted.length === rest.length + jokers) {
          return true;
        }
      }
    }
    return size <= 4 && rest.every((c) => E.cardValue(c) === E.cardValue(rest[0]));
  };
  const cost = (c) => (isWild(c) ? 15 : Math.min(10, E.cardValue(c)));
  const search = (left) => {
    if (!left.length) {
      return 0;
    }
    const [first, ...others] = left;
    let best = cost(first) + search(others);
    for (let m = 0; m < 1 << others.length; m++) {
      const cards = [first, ...others.filter((_, i) => m & (1 << i))];
      if (cards.length >= 3 && isMeld(cards)) {
        best = Math.min(best, search(others.filter((_, i) => !(m & (1 << i)))));
      }
    }
    return best;
  };
  return search(hand);
}
{
  let melded = 0;
  for (let n = 0; n < 1500; n++) {
    const S = E.newMatch({}, seats);
    E.deal(S);
    // campuran acak, dan campuran satu gambar supaya serinya sering muncul
    const pool = n % 2 ? S.hands.flat().filter((c) => E.suit(c) < 2) : S.hands.flat();
    const hand = [...pool.slice(0, 5), ...E.jokersOf(S.open).slice(0, n % 3)]
      .filter((c, i, a) => a.indexOf(c) === i)
      .slice(0, 7);
    const best = E.arrange(hand, S.open);
    assert.equal(best.total, slowTotal(hand, S.open), hand.map(E.cardLabel).join(' '));
    best.melds.forEach((m) => assert.equal(E.meldKind(m.cards, S.open), m.kind));
    assert.deepEqual(new Set([...best.rest, ...best.melds.flatMap((m) => m.cards)]), new Set(hand));
    assert.equal(
      best.rest.reduce((a, c) => a + E.penalty(c, S.open), 0),
      best.total
    );
    melded += best.melds.length;
  }
  assert(melded > 300);
}

const setup = (hands, x = {}) => {
  const S = E.newMatch({ rounds: 1, ...x.cfg }, seats);
  E.deal(S);
  return Object.assign(
    S,
    { phase: 'play', result: null, turn: 0, open: k('5♥'), hands: hands.map(kk) },
    x,
    { cfg: S.cfg, scores: [0, 0, 0, 0], wins: [0, 0, 0, 0] }
  );
};
const JUNK = [
  'K♣ 9♦ 7♠ 3♥ A♣ J♦ 8♥',
  'K♦ 9♣ 7♥ 3♠ A♦ J♣ 8♠',
  'Q♣ 10♦ 7♦ 4♥ 2♣ 9♠ J♥',
  'Q♦ 10♣ 7♣ 4♠ 2♦ 9♥ J♠'
];
{
  // bagi kartu: 7 kartu tiap pemain, 1 terbuka, 23 di tumpukan
  const S = E.newMatch({}, seats);
  E.deal(S);
  assert.deepEqual(
    S.hands.map((h) => h.length),
    [7, 7, 7, 7]
  );
  assert.equal(S.stock.length, 23);
  assert.equal(new Set([...S.hands.flat(), ...S.stock, S.open]).size, 52);
}
{
  // ambil dulu baru buang, buangan hanya dari pemain tepat sebelumnya, dan giliran searah jarum jam
  const S = setup(JUNK, { stock: kk('Q♥ 2♥ 10♥ K♥') });
  assert(E.discard(S, 0, k('K♣')).err);
  assert(E.draw(S, 0, 'discard').err);
  assert(E.draw(S, 0, 'x').err);
  assert(E.draw(S, 1, 'stock').err);
  assert(E.draw(S, 0, 'stock').ok);
  assert(E.draw(S, 0, 'stock').err);
  assert.deepEqual(E.privateView(S, 0).drawn, { c: k('K♥'), from: 'stock' });
  assert.equal(E.privateView(S, 1).drawn, null);
  assert.equal(E.publicView(S).last.c, undefined);
  assert(!JSON.stringify(E.publicView(S)).includes('"stock":['));
  assert(E.discard(S, 0, k('Q♣')).err);
  assert(E.discard(S, 0, k('K♣')).ok);
  assert.equal(S.turn, 1);
  assert.equal(E.offeredCard(S), k('K♣'));
  assert(E.draw(S, 1, 'discard').ok);
  assert.deepEqual(S.discards[0], []);
  assert.deepEqual(S.known[1], kk('K♣'));
  assert(E.discard(S, 1, k('K♣')).err); // tidak boleh langsung dibuang lagi
  assert(E.discard(S, 1, k('9♣')).ok);
  assert.equal(E.offeredCard(S), k('9♣'));
  assert.equal(S.stock.length, 3);
  E.draw(S, 2, 'stock');
  E.discard(S, 2, k('10♥'));
  assert.equal(E.offeredCard(S), k('10♥')); // bukan 9♣ milik pemain kedua
}
{
  // pengaturan joker buangan
  const hands = ['5♣ 9♦ 7♠ 3♥ A♣ J♦ 8♥', ...JUNK.slice(1)];
  const discardJoker = (cfg) => {
    const S = setup(hands, { cfg, stock: kk('Q♥ 2♥ 10♥ K♥') });
    E.draw(S, 0, 'stock');
    const { err } = E.discard(S, 0, k('5♣'));
    return err ?? E.draw(S, 1, 'discard').ok;
  };
  assert.equal(discardJoker({ discardJoker: true }), true);
  assert.equal(discardJoker({ discardJoker: false }), 'Joker tidak boleh dibuang.');
}
{
  // hafalkan joker: terlihat dulu, lalu ditutup sampai ronde selesai
  const S = E.newMatch({ hideJoker: true, discardJoker: false }, seats);
  do {
    E.deal(S);
  } while (S.phase !== 'peek');
  assert.equal(E.publicView(S).open, S.open);
  assert(E.draw(S, S.turn, 'stock').err);
  E.closeJoker(S);
  assert.equal(E.publicView(S).open, null);
  // tidak ada tanda joker dari tampilan pemain, dan kombinasi tanpa joker tetap terbaca
  assert.deepEqual(E.jokersOf(null), []);
  assert.equal(E.isJoker(k('3♥'), null), false);
  assert.equal(E.arrange(kk('4♥ 5♥ 6♥ K♠'), null).total, 10);
  Object.assign(S, {
    turn: 0,
    open: k('5♥'),
    hands: ['5♣ 9♦ 7♠ 3♥ A♣ J♦ 8♥', ...JUNK.slice(1)].map(kk)
  });
  S.stock = kk('Q♥ 2♥ 10♥ K♥');
  E.draw(S, 0, 'stock');
  assert(E.discard(S, 0, k('5♣')).ok); // ditolak berarti membocorkan joker
  // sesudah ronde selesai kartunya dibuka lagi
  S.stock = [];
  E.draw(S, 1, 'discard');
  E.discard(S, 1, k('K♦'));
  assert.equal(S.result.reason === 'stock' && E.publicView(S).open, k('5♥'));
}
{
  // tujuh kartu jadi sesudah membuang: ronde selesai, yang lain diurutkan dari sisa terkecil
  const S = setup(
    [
      '9♠ 9♥ 9♦ A♥ 2♥ 3♥ K♣',
      '4♠ 4♦ 4♣ 5♦ 2♣ A♦ A♣',
      'K♦ Q♣ 10♦ 9♣ 8♥ 7♣ 6♠',
      '5♣ 6♦ 6♥ K♠ Q♦ J♣ 8♠'
    ],
    {
      stock: kk('10♠ 4♥')
    }
  );
  E.draw(S, 0, 'stock');
  assert.equal(S.phase, 'play'); // baru menang sesudah membuang
  E.discard(S, 0, k('K♣'));
  assert.equal(S.phase, 'over');
  assert.deepEqual(S.result, {
    reason: 'complete',
    penalties: [0, 1, 60, 38],
    places: [1, 2, 4, 3],
    earned: [5, 3, 0, 1]
  });
  assert.deepEqual(S.scores, [5, 3, 0, 1]);
  assert.deepEqual(E.publicView(S).result.hands, S.hands);
}
{
  // tumpukan habis: pengambil terakhir tetap membuang, lalu ronde dihitung. Nilai sama berarti juara sama.
  const S = setup(JUNK, { stock: kk('10♥') });
  E.draw(S, 0, 'stock');
  assert.equal(S.phase, 'play');
  E.discard(S, 0, k('10♥'));
  assert.equal(S.phase, 'over');
  assert.equal(S.result.reason, 'stock');
  assert.equal(S.result.penalties[0], S.result.penalties[1]);
  assert.deepEqual(S.result.places, [1, 1, 3, 3]);
  assert.deepEqual(S.result.earned, [5, 5, 1, 1]);
  // ronde berikutnya dibuka salah satu juara 1
  const starters = new Set();
  for (let i = 0; i < 60; i++) {
    const next = structuredClone(S);
    E.deal(next);
    if (next.phase === 'play') {
      starters.add(next.turn);
    }
  }
  assert.deepEqual([...starters].sort(), [0, 1]);
}
{
  // pembuka ronde pertama diundi, dan pengaturan yang tidak dikenal kembali ke bawaan
  const starters = new Set();
  for (let i = 0; i < 200; i++) {
    const S = E.newMatch({ discardJoker: 'x', timer: 7 }, seats);
    assert.deepEqual(S.cfg, E.DEFAULT_CFG);
    E.deal(S);
    starters.add(S.turn);
  }
  assert.equal(starters.size, 4);
}

// Ronde penuh antar bot. Mengembalikan rata-rata poin tiap kursi.
function simulate(levels, rounds, cfg) {
  const S = E.newMatch({ end: 'endless', ...cfg }, seats);
  const points = [0, 0, 0, 0];
  const reasons = new Set();
  for (let r = 0; r < rounds; r++) {
    E.deal(S);
    let steps = 0;
    while (S.phase === 'play') {
      assert(++steps < 1000);
      const { a, from, c } = chooseMove(turnInfo(S), S.hands[S.turn], levels[S.turn]);
      const result = a === 'draw' ? E.draw(S, S.turn, from) : E.discard(S, S.turn, c);
      assert(result.ok, result.err);
      const cards = [...S.hands.flat(), ...S.stock, ...S.discards.flat(), S.open];
      assert.equal(cards.length, 52);
    }
    assert(S.hands.every((h) => h.length === E.HAND_SIZE));
    reasons.add(S.result.reason);
    S.result.earned.forEach((x, i) => (points[i] += x / rounds));
  }
  assert(reasons.has('complete') && reasons.has('stock'));
  return points;
}
const [m1, e1, m2, e2] = simulate(['medium', 'easy', 'medium', 'easy'], 500);
assert(m1 + m2 > e1 + e2);
simulate(['easy', 'medium', 'hard', 'medium'], 80, { discardJoker: false });
console.log(
  `OK: aturan TJ, medium ${((m1 + m2) / 2).toFixed(2)} dan easy ${((e1 + e2) / 2).toFixed(2)} poin per ronde.`
);
