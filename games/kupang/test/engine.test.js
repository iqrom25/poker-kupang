import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import { chooseMove, chooseGift } from '../src/bot.js';
const id = (s) => {
  if (s === 'JB') {
    return 52;
  }
  if (s === 'JR') {
    return 53;
  }
  const r = { J: 11, Q: 12, K: 13, A: 14, 2: 15 }[s.slice(0, -1)] || +s.slice(0, -1);
  return (r - 3) * 4 + 'dchs'.indexOf(s.at(-1));
};
const H = (s) => s.split(' ').map(id);
const cfg = (o) => ({ ...E.DEFAULT_CFG, ...o });
const T = (pile, o = {}, x = {}) => ({
  cfg: cfg(o),
  pile: pile && { ...E.classify(H(pile), cfg(o)), by: 1 },
  mustC4: false,
  ...x
});
const ok = (t, hand, cards) => !!E.check(t, H(hand), H(cards)).play;
assert.equal(E.cardLabel(E.C4), '4♣');
assert.equal(E.cleanCfg({ rounds: 7 }).rounds, 7);
assert.equal(E.cleanCfg({ target: 137 }).target, 137);
for (const x of [0, -1, 2.5, 101, '7', null, NaN]) {
  assert.equal(E.cleanCfg({ rounds: x }).rounds, 5);
}
assert.equal(E.cleanCfg({}).arena, 'pantai');
assert.equal(E.cleanCfg({ arena: 'bulan' }).arena, 'pantai');
for (const [a] of E.ARENAS) {
  assert.equal(E.cleanCfg({ arena: a }).arena, a);
}
// satuan: segambar dan lebih besar; urutan ... K A 2 Joker
assert(ok(T('7c'), '8c 8d', '8c'));
assert(!ok(T('7c'), '8c 8d', '8d'));
assert(!ok(T('7c'), '6c', '6c'));
assert(ok(T('Ac'), '2c', '2c'));
assert(!ok(T('2c'), 'Ac', 'Ac'));
// joker: sesuai warna, sendirian, boleh membuka kecuali putaran pertama
assert(ok(T('2c'), 'JB 4c', 'JB'));
assert(ok(T('2s'), 'JB 4c', 'JB'));
assert(!ok(T('2h'), 'JB 4c', 'JB'));
assert(ok(T('2h'), 'JR 4c', 'JR'));
assert(!ok(T('2s'), 'JR 4c', 'JR'));
assert(!ok(T('JB'), 'JR 4c', 'JR'));
assert(!ok(T('5c 5d'), 'JB JR', 'JB JR'));
assert(!ok(T('5c 5d'), 'JB JR', 'JB'));
assert(ok(T(null), 'JB 4c', 'JB'));
assert(!ok(T(null, {}, { opening: true, round: 2 }), 'JB 4c', 'JB'));
// 2 daun & 3 daun: angka lebih besar dan gambar sama
assert(ok(T('5c 5d'), '6c 6d', '6c 6d'));
assert(!ok(T('5c 5d'), '6h 6d', '6h 6d'));
assert(!ok(T('6c 6d'), '5c 5d', '5c 5d'));
assert(ok(T('5c 5d 5h'), '6c 6d 6h', '6c 6d 6h'));
assert(!ok(T('5c 5d 5h'), '6c 6d 6s', '6c 6d 6s'));
assert(ok(T('5c 5d 5h 5s'), '6c 6d 6h 6s', '6c 6d 6h 6s'));
assert(!ok(T('5c 5d'), '6c 6d 6h', '6c 6d 6h'));
assert(!ok(T('2c'), '6c 6d 6h 6s', '6c 6d 6h 6s'));
assert(!ok(T(null, { clean: true }), '6c 6d', '6c 6d'));
assert(ok(T(null, { clean: true }), '6c 6s', '6c 6s'));
assert(ok(T(null), '6c 6d', '6c 6d'));
// 4 daun mengalahkan joker (merah atau hitam); hanya 4 daun, dan sesudahnya hanya kalah oleh 4 daun yang lebih besar
for (const j of ['JB', 'JR']) {
  for (const law3 of [false, true]) {
    const t = T(j, { joker: true, law3 });
    const four = '6c 6d 6h 6s';
    const threes = '3c 3d 3h 3s';
    assert(ok(t, four + ' 9c', four));
    assert(!ok(t, '6c 6d 6h', '6c 6d 6h'));
    assert(!ok(t, '6c 6d', '6c 6d'));
    assert(!ok(t, '4c 5c 6c 7c', '4c 5c 6c 7c'));
    assert(!ok(t, '2c', '2c'));
    assert(ok(t, threes, threes));
    assert.equal(ok(t, threes + ' 9c', threes), !law3);
    assert.equal(E.legalPlays(t, H(threes + ' 9c')).length, law3 ? 0 : 1);
  }
}
assert(ok(T('6c 6d 6h 6s'), '7c 7d 7h 7s', '7c 7d 7h 7s'));
assert(!ok(T('6c 6d 6h 6s'), '5c 5d 5h 5s', '5c 5d 5h 5s'));
assert(!ok(T('6c 6d 6h 6s'), 'JB JR', 'JB'));
{
  const S = E.newMatch(cfg({ joker: true }), [{}, {}, {}, {}]);
  Object.assign(S, {
    phase: 'play',
    round: 2,
    turn: 0,
    hands: [H('JR 5c'), H('8c 9c'), H('6c 6d 6h 6s 4c'), H('7c 8d')]
  });
  E.play(S, 0, H('JR'));
  E.pass(S, 1);
  assert(E.play(S, 2, H('6c 6d 6h 6s')).ok);
  assert.equal(S.pile.type, 'quad');
  E.pass(S, 3);
  E.pass(S, 0);
  assert.equal(S.turn, 2);
  assert.equal(S.pile, null);
}
// seri: satu gambar, lawan sama panjang dan sama gambar, tanpa A dan 2
assert(ok(T('4c 5c 6c'), '7c 8c 9c', '7c 8c 9c'));
assert(!ok(T('4c 5c 6c'), '5d 6d 7d', '5d 6d 7d'));
assert(!ok(T('4c 5c 6c'), '7c 8c 9c 10c', '7c 8c 9c 10c'));
assert(!ok(T(null), '5d 6c 7d', '5d 6c 7d'));
assert(ok(T(null), 'Jd Qd Kd', 'Jd Qd Kd'));
assert(!ok(T(null), 'Qd Kd Ad', 'Qd Kd Ad'));
assert(!ok(T(null), 'Kd Ad 2d', 'Kd Ad 2d'));
assert(!ok(T(null), 'Ad 2d 3d', 'Ad 2d 3d'));
// 4 keriting pembuka ronde 1: 4♣, 44, atau 456
const first = T(null, {}, { opening: true, round: 1 });
for (const c of ['4c', '4c 4d', '4c 5c 6c']) {
  assert(ok(first, '4c 4d 5c 6c 9h', c));
}
assert(!ok(first, '4c 4d 9h', '9h'));
assert(ok(T(null, {}, { opening: true, round: 2 }), '4c 9h', '9h'));
// hukum 3: 3 terakhir harus jadi penutup, 3 lainnya boleh turun lebih dulu
const l = T(null, { law3: true });
assert(!ok(l, '3c 9h', '3c'));
assert(ok(l, '3c', '3c'));
assert(ok(l, '3c 4c 5c', '3c 4c 5c'));
assert(!ok(l, '3c 4c 5c 9h', '3c 4c 5c'));
assert(ok(l, '3c 3d', '3c 3d'));
assert(ok(l, '3c 3d 9h', '3c'));
assert(!ok(l, '3c 3d 9h', '3c 3d'));
assert(ok(T(null), '3c 9h', '3c'));
// pemain habis: yang bisa melawan jalan dulu; kalau tidak ada, sebelahnya membuka
{
  const S = E.newMatch(cfg({}), [{}, {}, {}, {}]);
  Object.assign(S, {
    phase: 'play',
    round: 2,
    turn: 0,
    hands: [H('5c'), H('6d 7d'), H('6c 9c'), H('7c 8d')]
  });
  assert(E.pass(S, 0).err);
  E.play(S, 0, H('5c'));
  assert.equal(S.turn, 1);
  E.pass(S, 1);
  E.pass(S, 2);
  E.pass(S, 3);
  assert.equal(S.turn, 1);
  assert.equal(S.pile, null);
}
{
  // skip terkunci sampai meja bersih
  const S = E.newMatch(cfg({}), [{}, {}, {}, {}]);
  Object.assign(S, {
    phase: 'play',
    turn: 0,
    hands: [H('5c 9c 4d'), H('6c 4h'), H('7c 5h'), H('8c 6h')]
  });
  E.play(S, 0, H('5c'));
  E.pass(S, 1);
  E.play(S, 2, H('7c'));
  E.pass(S, 3);
  E.play(S, 0, H('9c'));
  assert.equal(S.turn, 2);
  E.pass(S, 2);
  assert.equal(S.turn, 0);
  assert.equal(S.pile, null);
  E.play(S, 0, H('4d'));
  assert.equal(S.turn, 1);
}
// giliran jalan ke kursi berikutnya, joker terbesar seri -> pemberi memilih
assert.deepEqual(E.giftOptions(H('JB JR 2c')), [52, 53]);
assert.deepEqual(E.giftOptions(H('2c 2d Ac')).length, 2);
{
  // target poin dan endless
  for (const [end, target] of [
    ['points', 5],
    ['points', 10],
    ['endless', 5]
  ]) {
    const S = E.newMatch(cfg({ end, target }), [{}, {}, {}, {}]);
    const fin = () => {
      S.round++;
      Object.assign(S, {
        phase: 'play',
        turn: 0,
        order: [1, 2],
        pile: null,
        passed: [false, false, false, false],
        hands: [H('9c'), [], [], H('4d')]
      });
      E.play(S, 0, H('9c'));
    };
    S.scores = [4, 0, 0, 0];
    fin();
    assert.equal(S.phase, end === 'points' && target === 5 ? 'over' : 'end');
    assert.deepEqual(S.scores, end === 'endless' ? [4, 0, 0, 0] : [5, 5, 3, 0]);
  }
}
{
  // joker mati tangan: hanya juara 4, per joker, dan tidak di endless
  assert.equal(E.cleanCfg({}).dead, 5);
  assert.equal(E.cleanCfg({ dead: 0 }).dead, 0);
  assert.equal(E.cleanCfg({ dead: 17 }).dead, 17);
  for (const x of [-5, 101, 2.5, '5']) {
    assert.equal(E.cleanCfg({ dead: x }).dead, 5);
  }
  for (const [o, left, want] of [
    [{}, 'JB 4d', -5],
    [{}, 'JB JR', -10],
    [{ dead: 17 }, 'JR', -17],
    [{ dead: 0 }, 'JR', 0],
    [{}, '4d 2c', 0],
    [{ points: 'win' }, 'JR', -5],
    [{ joker: false }, 'JR', 0],
    [{ end: 'endless' }, 'JR', 0]
  ]) {
    const S = E.newMatch(cfg({ joker: true, ...o }), [{}, {}, {}, {}]);
    Object.assign(S, {
      phase: 'play',
      round: 1,
      turn: 0,
      order: [1, 2],
      hands: [H('9c'), [], [], H(left)]
    });
    E.play(S, 0, H('9c'));
    assert.equal(S.order[3], 3);
    assert.equal(S.scores[3], want);
    assert.equal(S.scores[1], o.end ? 0 : o.points ? 1 : 5);
  }
}
{
  // level bot: semua langkah sah, dan tiap tingkat lebih kuat dari tingkat di bawahnya
  assert.equal(E.cleanCfg({}).bot, 'medium');
  assert.equal(E.cleanCfg({ bot: 'dewa' }).bot, 'medium');
  for (const [low, high, n] of [
    ['easy', 'medium', 400],
    ['medium', 'hard', 70]
  ]) {
    let w = 0;
    for (let i = 0; i < n; i++) {
      const S = E.newMatch(cfg({ joker: i % 2 > 0, law3: i % 3 > 0, redeal: false, rounds: 100 }), [
        {},
        {},
        {},
        {}
      ]);
      E.deal(S);
      E.finishDiscard(S);
      while (S.phase === 'play') {
        const s = S.turn;
        const m = chooseMove(
          {
            cfg: S.cfg,
            pile: S.pile,
            round: S.round,
            opening: S.opening,
            counts: S.hands.map((h) => h.length),
            me: s,
            passed: S.passed,
            order: S.order,
            gone: S.gone
          },
          S.hands[s],
          (s + i) % 2 ? high : low
        );
        const r = m ? E.play(S, s, m) : E.pass(S, s);
        assert(r.ok, r.err);
      }
      w += (S.order[0] + i) % 2;
    }
    assert(w > n * 0.5, `${high} menang ${w}/${n} lawan ${low}`);
  }
}
// simulasi penuh di semua gabungan pengaturan
let asked = 0;
let rounds = 0;
let moves = 0;
let slow = 0;
const bools = [false, true];
const win = [0, 0];
for (let rep = 0; rep < 4; rep++) {
  for (const law3 of bools) {
    for (const joker of bools) {
      for (const clean of bools) {
        for (const penalty of bools) {
          const S = E.newMatch(
            cfg({ law3, joker, clean, penalty, rounds: 20, points: penalty ? 'win' : 'rank' }),
            [{}, {}, {}, {}]
          );
          while (S.phase !== 'over') {
            const prev = S.prev;
            E.deal(S);
            rounds++;
            const no = S.round;
            while (S.phase === 'ask') {
              // yang tidak punya J, Q, K, joker ditanya dulu, sebelum kartu 3 dibuang dan sebelum hukuman
              asked++;
              const ask = [...S.ask];
              const hand = [...S.hands[ask[0]]];
              assert(!hand.some((c) => 'JQK'.includes(E.cardLabel(c)[0])));
              assert.equal(E.publicView(S).turn, 0);
              for (const s of [0, 1, 2, 3]) {
                if (!ask.includes(s)) {
                  assert(E.answerRedeal(S, s, true).err);
                  assert(S.hands[s].some((c) => 'JQK'.includes(E.cardLabel(c)[0])));
                }
              }
              if (rep % 2) {
                for (const s of ask) {
                  assert.equal(S.phase, 'ask');
                  assert(E.answerRedeal(S, s, false).ok);
                }
                assert.deepEqual(S.hands[ask[0]], hand);
                assert.notEqual(S.phase, 'ask');
              } else {
                assert(E.answerRedeal(S, ask[0], true).ok);
                assert.equal(S.phase, 'shown');
                assert.deepEqual([...E.publicView(S).shown.cards].sort(), hand.sort());
                E.finishShown(S);
                assert.equal(S.round, no);
                assert.equal(E.publicView(S).shown, null);
              }
            }
            const total = S.hands.flat();
            assert.equal(new Set(total).size, joker ? 54 : 52);
            if (S.round === 1) {
              assert.equal(S.phase, 'discard');
              assert(S.hands[S.turn].includes(E.C4));
              E.finishDiscard(S);
              assert(!S.hands.flat().some((c) => E.rank(c) === 3));
            }
            if (S.phase === 'gift') {
              if (!joker) {
                assert.deepEqual([S.hands[prev[0]].length, S.hands[prev[3]].length], [12, 14]);
              }
              const g = chooseGift(S.hands[S.turn], S.cfg);
              assert(E.giveGift(S, S.turn, g).ok);
              if (!joker) {
                assert(S.hands.every((h) => h.length === 13));
              }
            }
            if (S.round > 1) {
              assert.equal(S.turn, prev[0]);
            }
            let guard = 0;
            while (S.phase === 'play') {
              assert(++guard < 600, 'macet');
              moves++;
              const s = S.turn;
              const t = {
                cfg: S.cfg,
                pile: S.pile,
                round: S.round,
                opening: S.opening,
                counts: S.hands.map((h) => h.length),
                me: s
              };
              let m;
              if (s % 2) {
                // kursi ganjil: pemain acak
                const L = E.legalPlays(t, S.hands[s]);
                m = L.length ? L[Math.floor(Math.random() * L.length)] : null;
              } else {
                const a = performance.now();
                m = chooseMove(t, S.hands[s]);
                slow = Math.max(slow, performance.now() - a);
              }
              const had3 = law3 && S.hands[s].some((c) => E.rank(c) === 3);
              const r = m ? E.play(S, s, m) : E.pass(S, s);
              assert(r.ok, r.err);
              if (m && had3 && !S.hands[s].length) {
                assert(m.some((c) => E.rank(c) === 3));
              }
            }
            win[S.order[0] % 2]++;
            assert.deepEqual([...S.order].sort(), [0, 1, 2, 3]);
            assert(JSON.stringify(E.publicView(S)).length < 2500);
          }
        }
      }
    }
  }
}
assert(asked > 20);
{
  const S = E.newMatch(cfg({ redeal: false }), [{}, {}, {}, {}]);
  for (let i = 0; i < 400; i++) {
    S.round = 0;
    E.deal(S);
    assert.equal(S.phase, 'discard');
  }
}
console.log(
  `OK: ${rounds} ronde, ${asked} kali boleh kocok ulang, ${moves} langkah. Juara 1: bot ${win[0]}, pemain acak ${win[1]}. Langkah bot terlama ${slow.toFixed(0)} ms.`
);
