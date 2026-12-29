// Menguji API main bersama untuk 7 Sekop: satu server untuk dua permainan, kerahasiaan kartu, batas waktu, dan satu permainan penuh berempat.
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import * as R from '../src/room.js';
import { legalMoves } from '../src/bot.js';
delete process.env.KV_REST_API_URL;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.VERCEL;
let now = 1e12;
Date.now = () => now;
const { POST } = await import('../../../api/room.js');
const call = async (b) => {
  const r = await POST(
    new Request('http://x', { method: 'POST', body: JSON.stringify({ f: 2, ...b }) })
  );
  return { status: r.status, ...(await r.json()) };
};

const a = await call({
  a: 'create',
  game: 'sekop',
  name: 'Ana',
  cfg: { end: 'points', target: 10, joker: true }
});
const code = a.code;
assert.deepEqual(a.state.cfg, { ...E.DEFAULT_CFG, end: 'points', target: 10 });
{
  // kode undangan tahu permainannya sendiri; klien lama tanpa nama permainan berarti Poker Kupang
  const oldRoom = await call({ a: 'create', name: 'Lama' });
  assert('law3' in oldRoom.state.cfg);
  assert.equal((await call({ a: 'cek', code })).game, 'sekop');
  assert.equal((await call({ a: 'cek', code: oldRoom.code })).game, 'kupang');
  assert.equal((await call({ a: 'cek', code: 'ZZZZZ' })).status, 404);
  for (const [c, game, wanted] of [
    [code, undefined, 'sekop'],
    [code, 'kupang', 'sekop'],
    [oldRoom.code, 'sekop', 'kupang']
  ]) {
    const r = await call({ a: 'join', code: c, game, name: 'X' });
    assert.deepEqual([r.status, r.game, r.state], [409, wanted, undefined]);
  }
  assert.equal((await call({ a: 'join', code: oldRoom.code, name: 'Y' })).status, 200);
  for (const game of ['catur', '__proto__', 'constructor', null, 5]) {
    assert.equal((await call({ a: 'create', game })).status, 400);
  }
}
const others = [];
for (const name of ['Beni', 'Caca', 'Dedi']) {
  others.push(await call({ a: 'join', game: 'sekop', code, name }));
}
assert.equal((await call({ a: 'join', game: 'sekop', code, name: 'Kelima' })).status, 409);
const P = [a, ...others].map((p) => ({ token: p.token, me: p.state.me }));
const act = (p, m) => call({ a: 'act', code, token: p.token, m });
assert((await act(P[1], { a: 'next' })).err);
await act(P[0], { a: 'next' });
let moves = 0;
let rounds = 0;
for (;;) {
  now += 300;
  const st = (await Promise.all(P.map((p) => call({ a: 'poll', code, token: p.token })))).map(
    (r) => r.state
  );
  const s = st[0];
  assert(++moves < 3000);
  st.forEach((x, i) => {
    assert.equal(x.me, P[i].me);
    assert(!('hands' in x) && !('closed' in x) && !('missing' in x));
    P.forEach((p) => assert(!JSON.stringify(x).includes(p.token)));
    if (x.phase === 'play') {
      assert.equal(x.result, null);
      assert.equal(x.myClosed.length, x.closedCounts[x.me]);
    }
  });
  if (s.phase === 'end') {
    rounds++;
    assert(Math.max(...s.scores) < 10);
    await act(P[0], { a: 'next' });
    continue;
  }
  if (s.phase === 'over') {
    rounds++;
    assert(Math.max(...s.scores) >= 10);
    break;
  }
  const p = P.find((p) => p.me === s.turn);
  const mine = st[P.indexOf(p)];
  const other = P.find((p) => p.me !== s.turn);
  assert((await act(other, { a: 'close', c: st[P.indexOf(other)].hand[0] })).err);
  for (const c of ['x', null, -1, 99, [mine.hand[0]]]) {
    assert((await act(p, { a: 'play', c })).err);
  }
  const m = legalMoves(mine, mine.hand).at(-1);
  const r = await act(p, m.closed ? { a: 'close', c: m.c } : { a: 'play', c: m.c, side: m.side });
  assert(!r.err, r.err);
}
{
  // batas waktu: satu kartu turun sendiri. Tanpa manusia lain, tidak ada batas waktu.
  let t = 1000;
  const room = R.createRoom({ name: 'A', token: 'a', code: 'AAAAA', now: t });
  R.act(room, 0, { a: 'next' }, t);
  while (room.S.turn) {
    t = room.due;
    assert(R.tick(room, t));
  }
  assert.equal(room.due, null);
  R.join(room, 'B', 'b', t);
  assert.equal(room.due, t + 30000);
  assert(room.limit);
  room.seen = room.seen.map(() => t + 30000);
  const n = room.S.hands[0].length;
  assert(!R.tick(room, t + 29999));
  assert(R.tick(room, t + 30000));
  assert.equal(room.S.hands[0].length, n - 1);
}
console.log(`OK: 7 Sekop main bersama 4 orang, ${rounds} ronde, ${moves} langkah.`);
