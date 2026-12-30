// Menguji API main bersama untuk TJ: kerahasiaan kartu, batas waktu, dan satu permainan penuh berempat.
import assert from 'node:assert/strict';
import * as E from '../src/engine.js';
import * as R from '../src/room.js';
import { chooseMove } from '../src/bot.js';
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

const cfg = { end: 'points', target: 10, discardJoker: false };
const a = await call({ a: 'create', game: 'tj', name: 'Ana', cfg });
const code = a.code;
assert.deepEqual(a.state.cfg, { ...E.DEFAULT_CFG, ...cfg });
assert.equal((await call({ a: 'cek', code })).game, 'tj');
assert.equal((await call({ a: 'join', game: 'sekop', code, name: 'X' })).game, 'tj');
const others = [];
for (const name of ['Beni', 'Caca', 'Dedi']) {
  others.push(await call({ a: 'join', game: 'tj', code, name }));
}
const P = [a, ...others].map((p) => ({ token: p.token, me: p.state.me }));
const act = (p, m) => call({ a: 'act', code, token: p.token, m });
await act(P[0], { a: 'next' });
let moves = 0;
let rounds = 0;
for (;;) {
  now += 300;
  const views = (await Promise.all(P.map((p) => call({ a: 'poll', code, token: p.token })))).map(
    (r) => r.state
  );
  const s = views[0];
  assert(++moves < 5000);
  views.forEach((x, i) => {
    assert.equal(x.me, P[i].me);
    assert(!('hands' in x) && !('stock' in x) && !('known' in x));
    P.forEach((p) => assert(!JSON.stringify(x).includes(p.token)));
    if (x.phase === 'play') {
      assert.equal(x.result, null);
      assert(x.turn === x.me || x.drawn === null);
    }
  });
  if (s.phase === 'end') {
    rounds++;
    await act(P[0], { a: 'next' });
    continue;
  }
  if (s.phase === 'over') {
    rounds++;
    assert(Math.max(...s.scores) >= 10);
    break;
  }
  const player = P.find((p) => p.me === s.turn);
  const mine = views[P.indexOf(player)];
  const other = P.find((p) => p.me !== s.turn);
  assert((await act(other, { a: 'draw', from: 'stock' })).err);
  for (const c of ['x', null, -1, 99, [mine.hand[0]]]) {
    assert((await act(player, { a: 'discard', c })).err);
  }
  assert((await act(player, { a: 'draw', from: '__proto__' })).err);
  const r = await act(player, chooseMove({ ...mine, known: [[], [], [], []] }, mine.hand));
  assert(!r.err, r.err);
}
{
  // batas waktu: satu langkah jalan sendiri, lalu langkah berikutnya mendapat waktu penuh lagi
  let t = 1000;
  const room = R.createRoom({ name: 'A', token: 'a', code: 'AAAAA', now: t });
  do {
    R.act(room, 0, { a: room.S.phase === 'over' ? 'again' : 'next' }, t);
    while (room.S.phase === 'play' && room.S.turn) {
      t = room.due;
      room.seen[0] = t;
      assert(R.tick(room, t));
    }
  } while (room.S.phase !== 'play');
  assert.equal(room.due, null);
  R.join(room, 'B', 'b', t);
  assert.equal(room.due, t + 30000);
  assert(room.limit);
  room.seen = room.seen.map(() => t + 30000);
  assert(!R.tick(room, t + 29999));
  assert(R.tick(room, t + 30000));
  assert.equal(room.S.hands[0].length, 8);
  assert.equal(room.due, t + 60000);
}
{
  // hafalkan joker: dibuka sebentar untuk semua, tetap sesuai jadwal walau ada yang masuk, lalu hilang dari tampilan
  let t = 5000;
  const room = R.createRoom({
    cfg: { hideJoker: true },
    name: 'A',
    token: 'a',
    code: 'AAAAA',
    now: t
  });
  do {
    R.act(room, 0, { a: 'reset' }, t);
    R.act(room, 0, { a: 'next' }, t);
  } while (room.S.phase !== 'peek');
  assert.equal(room.due, t + R.PEEK_MS);
  assert.equal(R.view(room, 0, t).open, room.S.open);
  R.join(room, 'B', 'b', t + 2000);
  assert.equal(room.due, t + R.PEEK_MS);
  t = room.due;
  assert(R.tick(room, t));
  assert.equal(room.S.phase, 'play');
  assert.equal(R.view(room, 0, t).open, null);
  assert.equal(R.view(room, 1, t).open, null);
}
console.log(`OK: TJ main bersama 4 orang, ${rounds} ronde, ${moves} langkah.`);
