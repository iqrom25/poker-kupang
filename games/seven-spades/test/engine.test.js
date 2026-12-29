// Menguji aturan 7 Sekop, lalu memainkan banyak ronde antar bot. Tiap langkah dibandingkan dengan aturan yang ditulis ulang secara terpisah.
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { chooseMove, legalMoves, HARD } from '../src/bot.js';
import { turnInfo } from '../src/room.js';

const k = (s) => {
  const n = { A: 14, K: 13, Q: 12, J: 11 }[s.slice(0, -1)] ?? +s.slice(0, -1);
  return E.cardOf(n, E.SUITS.indexOf(s.slice(-1)));
};
const kk = (s) => (s ? s.split(' ').map(k) : []);
const seats = [0, 1, 2, 3].map((i) => ({ name: 'P' + i, av: [] }));
for (let c = 0; c < 52; c++) {
  assert.equal(E.cardOf(E.cardValue(c), E.suit(c)), c);
  assert.equal(k(E.cardLabel(c)), c);
}
assert.equal(E.cardLabel(E.S7), '7♠');

// meja dari daftar kartu yang sudah turun
const boardOf = (s, side = {}) => {
  const m = E.emptyBoard();
  for (const x of s.split(' ')) {
    E.placeCard(m, k(x), side[x]);
  }
  return m;
};
const placeable = (m, s) => E.placements(m, k(s));
{
  // urutan naik dan turun, 7 baru, dan kartu yang belum bersambung
  const m = boardOf('7♠ 8♠ 6♠');
  assert.deepEqual(
    ['9♠', '5♠', '10♠', '4♠', '7♥', '8♥', '7♠', 'A♠'].map((x) => placeable(m, x).length),
    [1, 1, 0, 0, 1, 0, 0, 0]
  );
}
{
  // A: penutup atas atau bawah, dan arah pertama diikuti semua gambar
  const fullSuit = (s) =>
    ['7', '8', '9', '10', 'J', 'Q', 'K', '6', '5', '4', '3', '2'].map((n) => n + s).join(' ');
  const m = boardOf(
    fullSuit('♠') + ' ' + fullSuit('♥') + ' 7♦ 6♦ 5♦ 4♦ 3♦ 2♦ 7♣ 8♣ 9♣ 10♣ J♣ Q♣ K♣'
  );
  assert.deepEqual(placeable(m, 'A♠'), ['low', 'high']);
  assert.deepEqual(placeable(m, 'A♦'), ['low']);
  assert.deepEqual(placeable(m, 'A♣'), ['high']);
  const t = { board: m, opening: false };
  assert(E.check(t, kk('A♠'), { c: k('A♠') }).choices);
  assert.equal(E.check(t, kk('A♠'), { c: k('A♠'), side: 'high' }).side, 'high');
  assert(E.check(t, kk('A♠'), { c: k('A♠'), side: 'x' }).err);
  E.placeCard(m, k('A♠'), 'low');
  assert.equal(m.aceSide, 'low');
  assert.deepEqual(placeable(m, 'A♠'), []);
  assert.deepEqual(placeable(m, 'A♥'), ['low']);
  assert.deepEqual(placeable(m, 'A♦'), ['low']);
  assert.deepEqual(placeable(m, 'A♣'), []);
  assert.deepEqual(placeable(m, '8♦'), ['high']);
  E.placeCard(m, k('A♦'), 'low');
  assert.deepEqual(placeable(m, '8♦'), []); // A mematikan gambar itu, termasuk sisi seberangnya
  const deadSuit = { board: m, opening: false };
  assert(/sudah ditutup A/.test(E.check(deadSuit, kk('8♦'), { c: k('8♦') }).err));
  assert.equal(E.check(deadSuit, kk('8♦ K♦'), { c: k('8♦'), closed: true }).side, 'closed');
  assert.equal(E.suitCards(m, 0).at(-1), k('A♦'));
}
{
  // poin
  assert.deepEqual(
    ['2♠', '5♦', '9♥', '10♣', 'J♠', 'Q♠', 'K♠', '6♥', '7♥', '8♥'].map((x) => E.penalty(k(x), null)),
    [2, 5, 9, 10, 11, 12, 13, 60, 100, 80]
  );
  assert.deepEqual(
    ['high', 'low', null].map((a) => E.penalty(k('A♠'), a)),
    [15, 1, 1]
  );
  assert.deepEqual(E.placings([5, 0, 5, 30]), [2, 1, 2, 4]);
}
const setup = (hands, x = {}) => {
  const S = E.newMatch({ rounds: 1, ...x.cfg }, seats);
  return Object.assign(S, { phase: 'play', round: 1, opening: false, hands: hands.map(kk) }, x, {
    cfg: S.cfg
  });
};
{
  // pembuka wajib 7♠, giliran searah jarum jam, dan menutup hanya kalau tidak punya pilihan
  const S = setup(['7♠ 7♥ 2♣', '8♠ K♦', '3♦ 4♦', '9♠ 5♣'], { opening: true, turn: 0 });
  assert(E.play(S, 0, { c: k('7♥') }).err);
  assert(E.play(S, 0, { c: k('7♠'), closed: true }).err);
  assert(E.play(S, 1, { c: k('8♠') }).err);
  assert(E.play(S, 0, { c: k('7♠') }).ok);
  assert.equal(S.turn, 1);
  assert(E.play(S, 1, { c: k('K♦'), closed: true }).err);
  assert(E.play(S, 1, { c: k('K♦') }).err);
  assert(E.play(S, 1, { c: k('8♠') }).ok);
  assert(E.play(S, 2, { c: k('3♦') }).err);
  assert(E.play(S, 2, { c: k('3♦'), closed: true }).ok);
  assert.deepEqual(S.closed[2], kk('3♦'));
  assert.equal(S.turn, 3);
  assert.deepEqual(new Set(S.missing[2]), new Set(kk('9♠ 6♠ 7♦ 7♣ 7♥')));
  for (const s of [0, 1, 3]) {
    assert(!JSON.stringify({ ...E.publicView(S), ...E.privateView(S, s) }).includes('"closed":['));
  }
  assert.deepEqual(E.publicView(S).closedCounts, [0, 0, 1, 0]);
  assert.deepEqual(E.privateView(S, 2).myClosed, kk('3♦'));
  assert.equal(E.publicView(S).last.c, undefined);
}
{
  // habis tanpa menutup: langsung berakhir, sisa kartu lain mati dan dihitung bersama yang ditutup
  const S = setup(['8♠', 'K♦ 7♦', '6♠ A♣', '9♠'], {
    turn: 0,
    board: boardOf('7♠'),
    closed: [[], [], kk('Q♥'), kk('5♥')]
  });
  E.play(S, 0, { c: k('8♠') });
  assert.equal(S.phase, 'over');
  assert.deepEqual(S.result, {
    cleanSeat: 0,
    penalties: [0, 113, 73, 14],
    places: [1, 4, 3, 2],
    earned: [5, 0, 1, 3]
  });
  assert.deepEqual(S.scores, [5, 0, 1, 3]);
  assert.deepEqual(S.wins, [1, 0, 0, 0]);
}
{
  // habis tetapi pernah menutup: yang lain tetap bermain sampai kartunya habis
  const S = setup(['8♠', '9♠', '10♠', 'K♦'], {
    turn: 0,
    board: boardOf('7♠'),
    closed: [kk('2♥'), kk('3♥'), kk('4♥'), []]
  });
  E.play(S, 0, { c: k('8♠') });
  assert.equal(S.phase, 'play');
  E.play(S, 1, { c: k('9♠') });
  E.play(S, 2, { c: k('10♠') });
  assert.equal(S.turn, 3);
  E.play(S, 3, { c: k('K♦'), closed: true });
  assert.deepEqual(S.result, {
    cleanSeat: null,
    penalties: [2, 3, 4, 13],
    places: [1, 2, 3, 4],
    earned: [5, 3, 1, 0]
  });
}
{
  // tiga cara permainan berakhir
  const finishWith = (cfg) => {
    const S = setup(['8♠', '9♠', '10♠', '6♥'], { cfg, turn: 0, board: boardOf('7♠') });
    E.play(S, 0, { c: k('8♠') });
    return [S.phase, S.scores];
  };
  assert.deepEqual(finishWith({ end: 'rounds', rounds: 1 }), ['over', [5, 3, 1, 0]]);
  assert.equal(finishWith({ end: 'rounds', rounds: 2 })[0], 'end');
  assert.equal(finishWith({ end: 'points', target: 5 })[0], 'over');
  assert.equal(finishWith({ end: 'points', target: 6 })[0], 'end');
  assert.deepEqual(finishWith({ end: 'endless' }), ['end', [0, 0, 0, 0]]);
  assert.deepEqual(finishWith({ points: 'win' })[1], [1, 0, 0, 0]);
  const tie = setup(['8♠', '9♠', '10♠ 2♥', '2♦ K♠'], {
    turn: 0,
    board: boardOf('7♠'),
    closed: [[], kk('3♦'), [], []]
  });
  E.play(tie, 0, { c: k('8♠') });
  // seri: juara dan poinnya sama
  assert.deepEqual(
    [tie.result.penalties, tie.result.places, tie.result.earned],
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

// Simulasi. pemeriksa: aturan ditulis ulang dengan himpunan kartu, tanpa memakai placements().
function isLegal(played, aceSide, c) {
  const n = E.cardValue(c);
  const s = E.suit(c);
  const has = (x) => played.has(E.cardOf(x, s));
  if (!played.size) {
    return c === E.S7;
  }
  if (has(14)) {
    return false;
  }
  if (n === 14) {
    return (has(13) && aceSide !== 'low') || (has(2) && aceSide !== 'high');
  }
  return n === 7 || (n > 7 ? has(n - 1) : has(n + 1));
}
const N = +process.argv[2] || 200;
const wins = { easy: 0, medium: 0, hard: 0 };
const total = { easy: 0, medium: 0, hard: 0 };
const games = { easy: 0, medium: 0, hard: 0 };
let slowest = 0;
let instantEnds = 0;
let leftSevens = 0;
let withoutAce = 0;
for (let g = 0; g < N; g++) {
  // beberapa ronde pertama memakai bot hard yang penuh
  if (g === 8) {
    HARD.rounds = 40;
  }
  const S = E.newMatch({ end: 'endless' }, seats);
  const level = ['hard', 'medium', 'easy', 'medium'].map((_, i, a) => a[(i + g) % 4]);
  E.deal(S);
  const dealt = S.hands.map((h) => [...h]);
  const played = new Set();
  let aceSide = null;
  assert.deepEqual(
    dealt.map((h) => h.length),
    [13, 13, 13, 13]
  );
  assert.equal(new Set(dealt.flat()).size, 52);
  assert(dealt[S.turn].includes(E.S7));
  while (S.phase === 'play') {
    const s = S.turn;
    const h = [...S.hands[s]];
    const playable = h.filter((c) => isLegal(played, aceSide, c));
    assert.deepEqual(new Set(E.playableCards(S, h)), new Set(playable));
    S.missing.forEach((t, i) => assert(!t.some((c) => S.hands[i].includes(c)))); // kesimpulan bot tentang lawan selalu benar
    const t0 = performance.now();
    const m = chooseMove(turnInfo(S), h, level[s]);
    slowest = Math.max(slowest, performance.now() - t0);
    assert(legalMoves(S, h).some((x) => x.c === m.c && !!x.closed === !!m.closed));
    assert.equal(!!m.closed, !playable.length);
    assert(E.play(S, s, m).ok);
    if (!m.closed) {
      played.add(m.c);
      if (E.cardValue(m.c) === 14) {
        aceSide ??= m.side;
      }
    }
    assert(played.size + S.closed.flat().length <= 52);
  }
  const { penalties: totals, places, cleanSeat } = S.result;
  assert.equal(played.size + S.hands.flat().length + S.closed.flat().length, 52);
  assert.deepEqual(new Set(E.openCards(S.board)), played);
  if (cleanSeat !== null) {
    instantEnds++;
    assert.equal(totals[cleanSeat], 0);
    assert.equal(places[cleanSeat], 1);
  } else {
    assert(S.hands.every((h) => !h.length));
  }
  if ([...S.hands.flat()].some((c) => E.cardValue(c) === 7)) {
    leftSevens++;
  }
  if (!S.board.aceSide) {
    withoutAce++;
  }
  level.forEach((l, i) => {
    games[l]++;
    total[l] += totals[i];
    if (places[i] === 1) {
      wins[l]++;
    }
  });
}
const average = (l) => Math.round(total[l] / games[l]);
const winRate = (l) => Math.round((100 * wins[l]) / games[l]) + '%';
console.log(
  `OK: ${N} ronde, ${instantEnds} berakhir langsung, ${leftSevens} dengan 7 tersisa, ${withoutAce} tanpa A turun. Juara 1 dan rata-rata nilai kartu: ${['easy', 'medium', 'hard'].map((l) => `${l} ${winRate(l)}, ${average(l)}`).join(' | ')}. Langkah bot terlama ${Math.round(slowest)} ms.`
);
// selisih medium dan hard kecil, baru terlihat di ribuan ronde
if (N >= 100) {
  assert(
    average('medium') < average('easy') && average('hard') < average('easy'),
    'easy harus paling lemah'
  );
}
