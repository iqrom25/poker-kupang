// Menguji API main bersama: penyimpanan bersamaan, kerahasiaan kartu, pemain pergi dan kembali.
import assert from 'node:assert/strict';
import http from 'node:http';
import * as E from '../src/engine.js';
import { chooseMove } from '../src/bot.js';
// Redis REST tiruan (GET, SET NX EX, EVAL cas) dengan jeda, supaya jalur Redis yang asli ikut teruji
const db = new Map();
let conflicts = 0;
const srv = http
  .createServer(async (q, s) => {
    let b = '';
    for await (const c of q) {
      b += c;
    }
    const [c, ...a] = JSON.parse(b);
    let result = null;
    assert.equal(q.headers.authorization, 'Bearer rahasia');
    if (c === 'GET') {
      result = db.get(a[0]) ?? null;
    } else if (c === 'SET') {
      if (!db.has(a[0])) {
        db.set(a[0], a[1]);
        result = 'OK';
      }
    } else if (c === 'EVAL' && a[0].includes('DEL')) {
      result = db.get(a[2]) === a[3] ? (db.delete(a[2]), 1) : 0;
    } else if (c === 'EVAL') {
      const [, , k, old, v] = a;
      result = db.get(k) === old ? (db.set(k, v), 1) : (conflicts++, 0);
    }
    setTimeout(() => s.end(JSON.stringify({ result })), 1);
  })
  .listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
process.env.KV_REST_API_URL = `http://127.0.0.1:${srv.address().port}`;
process.env.KV_REST_API_TOKEN = 'rahasia';
let now = 1e12;
Date.now = () => now;
const { POST } = await import('../../../api/room.js');
const call = async (b) => {
  const r = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(b) }));
  return { status: r.status, ...(await r.json()) };
};

const a = await call({
  a: 'create',
  name: 'Ana',
  cfg: { joker: true, law3: true, penalty: true, rounds: 3 }
});
const code = a.code;
assert.equal(a.state.seats[0].av.length, 6); // avatar bawaan
// bergabung bersamaan
const [b, c] = await Promise.all([
  call({ a: 'join', code: code.toLowerCase(), name: 'Beni<b>' }),
  call({ a: 'join', code, name: 'Caca', av: [6, 4, 7, 12, 0, 4] })
]);
assert.notEqual(b.state.me, c.state.me);
assert.equal((await call({ a: 'join', code: 'ZZZZZ' })).status, 404);
const d = await call({ a: 'join', code, name: 'Dedi' });
assert.equal((await call({ a: 'join', code, name: 'Kelima' })).status, 409);
assert.deepEqual(d.state.seats[c.state.me].av, [6, 4, 7, 12, 0, 4]);
// isian rusak ditolak
for (const av of [[99, 0, 0, 0, 0, 0], '<img>', [1, 2], null, [0, 0, 0, 0, 0, 1.5]]) {
  assert.deepEqual(
    (await call({ a: 'act', code, token: d.token, m: { a: 'avatar', av } })).state.seats[d.state.me]
      .av,
    a.state.seats[0].av
  );
}
const P = [a, b, c, d].map((p) => ({ token: p.token, me: p.state.me }));
assert((await call({ a: 'act', code, token: P[1].token, m: { a: 'next' } })).err); // hanya pembuat ruang yang memulai
{
  // chat dan emot
  const say = (p, m, heard) =>
    call({ a: 'act', code, token: p.token, heard, m: { a: 'say', ...m } });
  const look = async (p, heard) =>
    (await call({ a: 'poll', code, token: p.token, heard })).state.chat;
  const due = JSON.parse(db.get('pk:' + code)).due;
  assert(!(await say(P[1], { t: '  halo\n<b>\u202E ' + 'x'.repeat(300) })).err);
  assert(!(await say(P[2], { e: 3 })).err);
  assert((await say(P[1], { t: ' \n ' })).err);
  assert((await say(P[1], { e: 99 })).err);
  assert((await say(P[1], {})).err);
  const all = await look(P[0], 0);
  assert.deepEqual(
    all.map((m) => [m.s, m.n]),
    [
      [P[1].me, 'Beni<b>'],
      [P[2].me, 'Caca']
    ]
  );
  assert.equal([...all[0].t].length, 120);
  assert(all[0].t.startsWith('halo <b>'));
  assert.equal(all[1].e, 3);
  assert.deepEqual(
    (await look(P[0], all[0].i)).map((m) => m.i),
    [all[1].i]
  );
  assert.equal(JSON.parse(db.get('pk:' + code)).due, due); // tidak mengubah batas waktu
  let bad = 0;
  for (let i = 0; i < 9; i++) {
    bad += !!(await say(P[3], { t: 'spam' })).err;
  }
  assert.equal(bad, 4);
  now += 7000;
  assert(!(await say(P[3], { t: 'ok' })).err);
}
{
  // suara: hanya antar pemain yang menyalakan audio, dan hanya sampai ke penerimanya
  const act = (p, m) => call({ a: 'act', code, token: p.token, m });
  const see = async (p, sig = 0) => (await call({ a: 'poll', code, token: p.token, sig })).state;
  const d = { k: 'offer', n: 7, sdp: 'v=0' };
  const [x, y, z] = P;
  await act(x, { a: 'voice', id: 'aaaa1', mic: true });
  await act(y, { a: 'voice', id: 'bbbb1' });
  await act(z, { a: 'voice', id: '<b>' });
  let s = await see(z);
  assert.deepEqual(
    [s.voice[x.me], s.voice[y.me], s.voice[z.me]],
    [{ id: 'aaaa1', mic: true, bad: [] }, { id: 'bbbb1', mic: false, bad: [] }, null]
  );
  await act(x, { a: 'sig', to: y.me, id: 'aaaa1', pid: 'bbbb1', d });
  await act(x, { a: 'sig', to: y.me, id: 'aaaa1', pid: 'lama1', d });
  await act(z, { a: 'sig', to: y.me, id: 'cccc1', pid: 'bbbb1', d });
  assert(
    (
      await act(x, {
        a: 'sig',
        to: y.me,
        id: 'aaaa1',
        pid: 'bbbb1',
        d: { ...d, sdp: 'x'.repeat(12000) }
      })
    ).err
  );
  s = await see(y);
  assert.equal(s.sig.length, 1);
  assert.deepEqual([s.sig[0].from, s.sig[0].d], [x.me, d]);
  assert.equal((await see(y, s.sig[0].i)).sig.length, 0);
  assert.equal((await see(z)).sig.length, 0);
  assert.equal((await see(x)).sig.length, 0);
  await act(x, { a: 'voice', id: 'aaaa1', mic: true, bad: [y.me, x.me, 9, '<b>', y.me] });
  assert.deepEqual((await see(y)).voice[x.me].bad, [y.me]);
  now += 21000;
  assert.equal((await see(y)).sig.length, 0);
  await act(y, { a: 'voice', id: null });
  assert.equal((await see(x)).voice[y.me], null);
  assert.equal(JSON.parse(db.get('pk:' + code)).sig.length, 0);
  assert((await call({ a: 'ice', code, token: x.token })).ice[0].urls[0].startsWith('stun:'));
  assert.equal((await call({ a: 'ice', code, token: 'salah' })).status, 404);
  await act(x, { a: 'voice', id: null });
  now += 1000;
  for (const p of P) {
    await see(p);
  }
}
await call({ a: 'act', code, token: P[0].token, m: { a: 'next' } });
let steps = 0;
const poll = (p) => call({ a: 'poll', code, token: p.token });
for (;;) {
  now += 300;
  const st = (await Promise.all(P.map(poll))).map((r) => r.state);
  assert(++steps < 3000);
  for (const [i, s] of st.entries()) {
    // tidak ada kartu atau token orang lain yang bocor
    assert.equal(s.me, P[i].me);
    assert(!('hands' in s));
    const t = JSON.stringify(s);
    P.forEach((p) => assert(!t.includes(p.token)));
    if (s.gift?.done && ![s.gift.from, s.gift.to].includes(s.me)) {
      assert.equal(s.giftCard, null);
    }
  }
  const s = st[0];
  if (s.phase === 'over') {
    break;
  }
  if (s.phase === 'end') {
    await call({ a: 'act', code, token: P[0].token, m: { a: 'next' } });
    continue;
  }
  const p = P.find((p) => p.me === s.turn);
  const mine = st[P.indexOf(p)];
  const other = P.find((p) => p.me !== s.turn);
  if (s.phase === 'gift') {
    await call({
      a: 'act',
      code,
      token: p.token,
      m: { a: 'gift', c: E.giftOptions(mine.hand)[0] }
    });
    continue;
  }
  if (s.phase !== 'play') {
    continue;
  }
  assert(
    (await call({ a: 'act', code, token: other.token, m: { a: 'play', c: [mine.hand[0]] } })).err
  );
  const m = chooseMove({ ...mine, me: mine.me }, mine.hand);
  const r = await call({
    a: 'act',
    code,
    token: p.token,
    m: m ? { a: 'play', c: m } : { a: 'pass' }
  });
  assert(!r.err, r.err);
}
// main lagi; Beni menghilang -> dimainkan bot; kembali -> kursi yang sama; keluar -> kursinya kosong
await call({ a: 'act', code, token: P[0].token, m: { a: 'again' } });
for (let i = 0; i < 40; i++) {
  now += 1000;
  await Promise.all([poll(P[0]), poll(P[2]), poll(P[3])]);
}
let s = (await poll(P[0])).state;
assert.equal(s.seats[P[1].me].away, true);
s = (await poll(P[1])).state;
assert.equal(s.seats[s.me].away, false);
assert.equal(s.me, P[1].me);
await call({ a: 'leave', code, token: P[0].token });
assert.equal((await poll(P[0])).status, 404);
s = (await poll(P[1])).state;
assert.equal(s.seats[0].bot, true);
assert.equal(s.host, 1);
{
  // reset ke lobby, pemilik berganti saat keluar, dan ruang tanpa manusia dihapus
  const act = (p, m) => call({ a: 'act', code, token: p.token, m });
  const state = async (p) => (await poll(p)).state;
  const [, x, y, z] = P;
  assert.equal((await state(x)).host, x.me);
  assert((await act(y, { a: 'reset' })).err);
  s = (await act(x, { a: 'reset' })).state;
  assert.equal(s.phase, 'lobby');
  assert.deepEqual(s.scores, [0, 0, 0, 0]);
  assert.equal(s.round, 0);
  assert.equal(s.seats[y.me].bot, false);
  assert((await act(x, { a: 'reset' })).err);
  assert.equal((await act(x, { a: 'cfg', cfg: { bot: 'hard', timer: 15 } })).state.cfg.bot, 'hard');
  await act(x, { a: 'next' });
  assert.equal((await state(y)).round, 1);
  const n = await call({ a: 'join', code, name: 'Baru' });
  assert.equal(n.state.me, 0);
  assert.equal(n.state.host, x.me);
  await call({ a: 'leave', code, token: n.token }); // yang baru duduk di kursi 0 tidak merebut kepemilikan
  for (let i = 0; i < 40; i++) {
    now += 1000;
    await Promise.all([poll(y), poll(z)]);
  }
  assert.equal((await state(y)).host, y.me);
  await poll(x);
  assert.equal((await state(y)).host, x.me); // terputus sementara
  await call({ a: 'leave', code, token: x.token });
  assert.equal((await state(y)).host, y.me);
  await call({ a: 'leave', code, token: y.token });
  assert.equal((await state(z)).host, z.me);
  assert(db.has('pk:' + code));
  await call({ a: 'leave', code, token: z.token });
  assert(!db.has('pk:' + code));
  assert.equal((await poll(z)).status, 404);
  assert.equal((await call({ a: 'join', code, name: 'Telat' })).status, 404);
}
{
  // lewat waktu: skip; kalau sedang membuka, kartu satuan terkecil yang turun
  const R = await import('../src/room.js');
  const t = 1000;
  const room = R.createRoom({ name: 'A', token: 'a', code: 'AAAAA', now: t });
  R.join(room, 'B', 'b', t);
  const go = (x) => {
    Object.assign(room.S, {
      phase: 'play',
      round: 2,
      opening: false,
      trick: [],
      passed: [false, false, false, false],
      ...x
    });
    room.due = t + 30000;
    room.limit = true;
    room.seen = [t + 30000, t + 30000, 0, 0];
    assert(!R.tick(room, t + 29999));
    assert(R.tick(room, t + 30000));
  };
  // punya 6♣, tetap skip
  go({
    turn: 1,
    pile: { type: 'single', rank: 5, len: 1, suits: 2, by: 0 },
    hands: [[9, 20], [13, 40], [21], [22]]
  });
  assert.deepEqual([room.S.hands[1].length, room.S.passed[1], room.S.turn], [2, true, 2]);
  go({ turn: 1, pile: null, hands: [[9, 20], [40, 17, 12], [21], [22]] });
  assert.deepEqual([room.S.hands[1], room.S.turn], [[40, 17], 2]);
}
assert.equal(E.DEFAULT_CFG.autoSkip, false);
assert.equal(E.cleanCfg({}).hint, false);
assert.equal(E.cleanCfg({ hint: true }).hint, true);
{
  // tidak ada kartu yang bisa melawan: skip sendiri, juga tanpa batas waktu; kalau ada, tetap menunggu pemain
  const R = await import('../src/room.js');
  for (const [hand, stuck, autoSkip] of [
    [[14, 40], true, true],
    [[13, 40], false, true],
    [[14, 40], false, false]
  ]) {
    // 6♥ atau 6♣, melawan 5♣
    const t = 1000;
    const room = R.createRoom({ name: 'A', cfg: { autoSkip }, now: t });
    room.S.seats[1].bot = false;
    Object.assign(room.S, {
      phase: 'play',
      round: 2,
      opening: true,
      turn: 0,
      hands: [[9, 20], hand, [21], [22]]
    });
    assert(R.act(room, 0, { a: 'play', c: [9] }, t).ok);
    assert.equal(room.S.turn, 1);
    assert(!room.limit);
    assert.equal(room.due, stuck ? t + R.STUCK_MS : null);
    if (stuck) {
      assert(!R.tick(room, t + R.STUCK_MS - 1));
      assert(R.tick(room, t + R.STUCK_MS));
      assert(room.S.passed[1]);
      assert.equal(room.S.hands[1].length, 2);
    }
  }
}
{
  // kocok ulang: 10 detik lalu dianggap lanjut, batasnya tidak mundur; bot selalu minta; kartu ditunjukkan 5 detik
  const R = await import('../src/room.js');
  const low = [5, 8, 9, 12];
  const ask = (seats, bots = []) => {
    const t = 1000;
    const room = R.createRoom({ name: 'A', token: 'a', code: 'AAAAA', now: t });
    R.join(room, 'B', 'b', t);
    R.join(room, 'C', 'c', t);
    Object.assign(room.S, {
      phase: 'ask',
      round: 1,
      deals: 1,
      turn: 0,
      ask: [...seats, ...bots],
      hands: [[...low], [1, 2, 40], [3, 41], [6, 42]]
    });
    R.act(room, 0, { a: 'cfg' }, t);
    R.join(room, 'D', 'd', t);
    if (bots.length) {
      R.leave(room, 3, t);
    }
    room.seen = [t, t, t, t];
    return room;
  };
  let r = ask([0, 1]);
  assert.equal(r.due, 11000);
  assert(R.view(r, 0, 1000).ask && !R.view(r, 2, 1000).ask);
  assert(!JSON.stringify(R.view(r, 2, 1000)).includes('"ask":['));
  assert(R.act(r, 2, { a: 'redeal', yes: true }, 2000).err);
  assert(R.act(r, 0, { a: 'play', c: [5] }, 2000).err);
  assert(R.act(r, 1, { a: 'redeal', yes: false }, 6000).ok);
  assert.equal(r.S.phase, 'ask');
  assert.equal(r.due, 11000);
  assert(!R.tick(r, 10999));
  assert(R.tick(r, 11000));
  assert.equal(r.S.phase, 'discard');
  assert.deepEqual(r.S.hands[0], low);
  r = ask([0]);
  assert(R.act(r, 0, { a: 'redeal', yes: true }, 3000).ok);
  for (const s of [0, 1, 2, 3]) {
    assert.deepEqual(R.view(r, s, 3000).shown, { by: 0, cards: low });
  }
  assert.equal(r.due, 8000);
  assert(R.tick(r, 8000));
  assert.equal(r.S.round, 1);
  assert.equal(r.S.deals, 2);
  assert.equal(r.S.hands.flat().length, 52);
  r = ask([0], [3]);
  assert(r.due < 4000);
  assert(R.tick(r, r.due));
  assert.equal(r.S.shown.by, 3);
}
assert.equal((await POST(new Request('http://x', { method: 'POST', body: '[' }))).status, 400);
console.log(`OK: main bersama 4 orang, ${steps} putaran, ${conflicts} tabrakan simpan teratasi.`);
srv.close();
