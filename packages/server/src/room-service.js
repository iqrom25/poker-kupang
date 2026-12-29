// Layanan ruang main bersama: Request masuk, Response keluar. Tidak bergantung pada Vercel, jadi bisa dijalankan di server mana pun, termasuk Bun.serve.
// { a: 'create'|'join'|'poll'|'act'|'leave'|'ice', code, token, ... }. Setiap langkah diperiksa di sini, dan tiap pemain hanya menerima kartunya sendiri.
//       'cek' menjawab permainan apa yang dimainkan di ruang itu, supaya kode undangan membuka halaman yang benar.
// games = { nama: modul ruang permainan itu }, dibuat dengan createRoomModule di packages/shared/src/room/room.js
// defaultGame = permainan untuk ruang dan klien lama yang belum menyebut nama permainannya
// store = { get(k), add(k, v), cas(k, lama, baru), del(k, lama) }, lihat store.js
// ice   = fungsi yang mengembalikan daftar server STUN/TURN untuk obrolan suara
import { DATA_FORMAT } from '../../shared/src/room/data-format.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ABC[b % 32]).join('');
const reply = (o, status = 200) =>
  Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
export const fail = (err, status = 400) => reply({ err }, status);

const CODE_TRIES = 5;
const SAVE_TRIES = 8;

// join() dan command() mengubah ruang di memori, lalu mengembalikan { response } kalau langsung ditolak,
// atau { seat, dirty, err, token }. dirty = ruangnya berubah dan harus disimpan.
function join(R, room, q, now) {
  const token = crypto.randomUUID();
  const seat = R.join(room, q.name, token, now, q.av);
  return seat < 0
    ? { response: fail('Ruang itu sudah penuh.', 409) }
    : { seat, token, dirty: true };
}
function command(R, room, q, now) {
  const seat = q.token ? room.tokens.indexOf(q.token) : -1;
  if (seat < 0) {
    return { response: fail('Kamu sudah tidak ada di ruang ini.', 404) };
  }
  if (q.a === 'ice') {
    return { seat, dirty: false };
  }
  if (q.a === 'leave') {
    R.leave(room, seat, now);
    return { seat, dirty: true };
  }
  const touched = R.touch(room, seat, now);
  const ticked = R.tick(room, now);
  const dirty = touched || ticked;
  if (q.a === 'poll') {
    return { seat, dirty };
  }
  if (q.a === 'act') {
    const { err } = R.act(room, seat, q.m, now);
    return { seat, err, dirty: dirty || !err };
  }
  return { response: fail('Perintah tidak dikenal.') };
}
// Halaman lama yang masih terbuka menerima nama field yang ia kenal.
function viewFor(R, q, room, seat, now) {
  const view = R.view(room, seat, now, +q.heard || 0, +q.sig || 0);
  const isOldPage = !(q.f >= DATA_FORMAT);
  return isOldPage && R.legacyView ? R.legacyView(view) : view;
}
// Keadaan ruang hanya dikirim kalau pemain belum punya versi terbarunya.
function answer(R, room, q, { seat, err, code, token, now }) {
  if (q.v !== room.v) {
    return { err, code, token, state: viewFor(R, q, room, seat, now) };
  }
  return { err, code, token, wait: room.due && Math.max(0, room.due - now) };
}

export function createRoomService({ games, defaultGame, store, ice, prefix }) {
  async function create(q, wanted) {
    const R = Object.hasOwn(games, wanted) && games[wanted];
    if (!R) {
      return fail('Permainan tidak dikenal.');
    }
    const token = crypto.randomUUID();
    for (let i = 0; i < CODE_TRIES; i++) {
      const code = newCode();
      const now = Date.now();
      const room = R.createRoom({ cfg: q.cfg, name: q.name, av: q.av, token, code, now });
      if (await store.add(prefix + code, JSON.stringify(room))) {
        return reply({ code, token, state: viewFor(R, q, room, 0, now) });
      }
    }
    return fail('Gagal membuat ruang, coba lagi.', 500);
  }

  // Menyimpan ruang yang berubah. false = pemain lain menyimpan lebih dulu.
  const save = (key, raw, room, R) =>
    R.empty(room) ? store.del(key, raw) : store.cas(key, raw, JSON.stringify(room));

  async function handle(q) {
    const wanted = q.game === undefined ? defaultGame : q.game;
    if (q.a === 'create') {
      return create(q, wanted);
    }
    const code = String(q.code || '').toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(code)) {
      return fail('Kode undangan tidak valid.');
    }
    // ulangi bila ada pemain lain yang menyimpan lebih dulu
    for (let i = 0; i < SAVE_TRIES; i++) {
      const raw = await store.get(prefix + code);
      if (!raw) {
        return fail('Ruang dengan kode itu tidak ditemukan atau sudah berakhir.', 404);
      }
      const saved = JSON.parse(raw);
      const now = Date.now();
      const game = saved.game ?? defaultGame;
      const R = games[game];
      const room = R.upgrade(saved);
      if (q.a === 'cek') {
        return reply({ game });
      }
      if (q.a === 'join' && wanted !== game) {
        return reply({ err: 'Kode itu untuk permainan lain.', game }, 409);
      }
      const result = q.a === 'join' ? join(R, room, q, now) : command(R, room, q, now);
      if (result.response) {
        return result.response;
      }
      if (q.a === 'ice') {
        return reply({ ice: await ice() });
      }
      if (result.dirty && !(await save(prefix + code, raw, room, R))) {
        await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
        continue;
      }
      if (q.a === 'leave') {
        return reply({ ok: true });
      }
      return reply(answer(R, room, q, { ...result, code, now }));
    }
    return fail('Server sedang sibuk, coba lagi.', 503);
  }

  return async function handleRequest(request) {
    let q;
    try {
      const t = await request.text();
      if (t.length > 16000) {
        return fail('Permintaan terlalu besar.', 413);
      }
      q = JSON.parse(t);
    } catch {
      return fail('Permintaan tidak valid.');
    }
    if (!q || typeof q !== 'object') {
      return fail('Permintaan tidak valid.');
    }
    try {
      return await handle(q);
    } catch (e) {
      console.error(e);
      return fail('Server sedang bermasalah, coba lagi.', 500);
    }
  };
}
