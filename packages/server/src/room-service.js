// Layanan ruang main bersama: Request masuk, Response keluar. Tidak bergantung pada Vercel, jadi bisa dijalankan di server mana pun, termasuk Bun.serve.
// { a: 'create'|'join'|'poll'|'act'|'leave'|'ice', code, token, ... }. Setiap langkah diperiksa di sini, dan tiap pemain hanya menerima kartunya sendiri.
//       'cek' menjawab permainan apa yang dimainkan di ruang itu, supaya kode undangan membuka halaman yang benar.
// games = { nama: modul ruang permainan itu }, dibuat dengan createRoomModule di packages/shared/src/room/room.js
// defaultGame = permainan untuk ruang dan klien lama yang belum menyebut nama permainannya
// store = { get(k), add(k, v), cas(k, lama, baru), del(k, lama) }, lihat store.js
// ice   = fungsi yang mengembalikan daftar server STUN/TURN untuk obrolan suara
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ABC[b % 32]).join('');
const reply = (o, status = 200) =>
  Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
export const fail = (err, status = 400) => reply({ err }, status);

export function createRoomService({ games, defaultGame, store, ice, prefix }) {
  async function handle(q) {
    const wanted = q.game === undefined ? defaultGame : q.game;
    if (q.a === 'create') {
      const R = Object.hasOwn(games, wanted) && games[wanted];
      if (!R) {
        return fail('Permainan tidak dikenal.');
      }
      const token = crypto.randomUUID();
      for (let i = 0; i < 5; i++) {
        const code = newCode();
        const now = Date.now();
        const room = R.createRoom({ cfg: q.cfg, name: q.name, av: q.av, token, code, now });
        if (await store.add(prefix + code, JSON.stringify(room))) {
          return reply({ code, token, state: R.view(room, 0, now) });
        }
      }
      return fail('Gagal membuat ruang, coba lagi.', 500);
    }
    const code = String(q.code || '').toUpperCase();
    if (!/^[A-Z2-9]{5}$/.test(code)) {
      return fail('Kode undangan tidak valid.');
    }
    for (let i = 0; i < 8; i++) {
      // ulangi bila ada pemain lain yang menyimpan lebih dulu
      const raw = await store.get(prefix + code);
      if (!raw) {
        return fail('Ruang dengan kode itu tidak ditemukan atau sudah berakhir.', 404);
      }
      const room = JSON.parse(raw);
      const now = Date.now();
      const game = room.game ?? defaultGame;
      const R = games[game];
      if (q.a === 'cek') {
        return reply({ game });
      }
      let seat = q.token ? room.tokens.indexOf(q.token) : -1;
      let dirty = false;
      let err;
      let token;
      if (q.a === 'ice') {
        return seat < 0
          ? fail('Kamu sudah tidak ada di ruang ini.', 404)
          : reply({ ice: await ice() });
      }
      if (q.a === 'join') {
        if (wanted !== game) {
          return reply({ err: 'Kode itu untuk permainan lain.', game }, 409);
        }
        token = crypto.randomUUID();
        seat = R.join(room, q.name, token, now, q.av);
        if (seat < 0) {
          return fail('Ruang itu sudah penuh.', 409);
        }
        dirty = true;
      } else {
        if (seat < 0) {
          return fail('Kamu sudah tidak ada di ruang ini.', 404);
        }
        if (q.a === 'leave') {
          R.leave(room, seat, now);
          dirty = true;
        } else {
          dirty = R.touch(room, seat, now);
          dirty = R.tick(room, now) || dirty;
          if (q.a === 'act') {
            err = R.act(room, seat, q.m, now).err;
            dirty = !err || dirty;
          } else if (q.a !== 'poll') {
            return fail('Perintah tidak dikenal.');
          }
        }
      }
      if (
        dirty &&
        !(await (R.empty(room)
          ? store.del(prefix + code, raw)
          : store.cas(prefix + code, raw, JSON.stringify(room))))
      ) {
        await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
        continue;
      }
      if (q.a === 'leave') {
        return reply({ ok: true });
      }
      const out = { err, code, token };
      if (q.v !== room.v) {
        out.state = R.view(room, seat, now, +q.heard || 0, +q.sig || 0);
      } else {
        out.wait = room.due && Math.max(0, room.due - now);
      }
      return reply(out);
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
