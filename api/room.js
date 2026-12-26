// Fungsi Vercel untuk main bersama: POST /api/room { a: 'create'|'join'|'poll'|'act'|'leave', code, token, ... }
// Keadaan resmi ada di Redis. Setiap langkah diperiksa di sini, dan tiap pemain hanya menerima kartunya sendiri.
import * as R from '../public/js/room.js';

const TTL = 3 * 3600; // ruang dihapus 3 jam sesudah aktivitas terakhir
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const key = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(...cmd) {
  const r = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error || !r.ok) throw Error('redis: ' + (j.error || r.status));
  return j.result;
}
const CAS = "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end return 0";
const CAD = "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";
const mem = new Map(); // hanya untuk `npm start` di komputer sendiri
const store = url ? {
  get: k => redis('GET', k),
  add: async (k, v) => await redis('SET', k, v, 'NX', 'EX', TTL) === 'OK',
  cas: async (k, old, v) => await redis('EVAL', CAS, 1, k, old, v, TTL) === 1,
  del: async (k, old) => await redis('EVAL', CAD, 1, k, old) === 1
} : {
  get: async k => mem.get(k) ?? null,
  add: async (k, v) => !mem.has(k) && !!mem.set(k, v),
  cas: async (k, old, v) => mem.get(k) === old && !!mem.set(k, v),
  del: async (k, old) => mem.get(k) === old && mem.delete(k)
};

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ABC[b % 32]).join('');
const reply = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const fail = (err, status = 400) => reply({ err }, status);

export async function POST(request) {
  if (!url && process.env.VERCEL) return fail('Main bersama belum aktif: hubungkan database Redis ke proyek Vercel ini, lalu deploy ulang.', 503);
  let q;
  try { const t = await request.text(); if (t.length > 16000) return fail('Permintaan terlalu besar.', 413); q = JSON.parse(t); } catch { return fail('Permintaan tidak valid.'); }
  if (!q || typeof q !== 'object') return fail('Permintaan tidak valid.');
  try { return await handle(q); } catch (e) { console.error(e); return fail('Server sedang bermasalah, coba lagi.', 500); }
}

// Alamat STUN/TURN untuk obrolan suara. TURN dipakai bila TURN_URLS, TURN_USERNAME, dan TURN_CREDENTIAL diisi (penyedia mana pun), atau TURN_KEY_ID dan TURN_KEY_API_TOKEN (Cloudflare).
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
async function iceServers() {
  const { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: secret, TURN_URLS, TURN_USERNAME: username, TURN_CREDENTIAL: credential } = process.env;
  if (TURN_URLS && username && credential) return [...STUN, { urls: TURN_URLS.split(',').map(u => u.trim()).filter(Boolean), username, credential }];
  if (!id || !secret) return STUN;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 6 * 3600 }), signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw Error('TURN ' + r.status); return [(await r.json()).iceServers].flat();
  } catch (e) { console.error(e); return STUN; }
}

async function handle(q) {
  if (q.a === 'create') {
    const token = crypto.randomUUID();
    for (let i = 0; i < 5; i++) {
      const code = newCode(), now = Date.now(), room = R.createRoom({ cfg: q.cfg, name: q.name, av: q.av, token, code, now });
      if (await store.add('pk:' + code, JSON.stringify(room))) return reply({ code, token, state: R.view(room, 0, now) });
    }
    return fail('Gagal membuat ruang, coba lagi.', 500);
  }
  const code = String(q.code || '').toUpperCase();
  if (!/^[A-Z2-9]{5}$/.test(code)) return fail('Kode undangan tidak valid.');
  for (let i = 0; i < 8; i++) { // ulangi bila ada pemain lain yang menyimpan lebih dulu
    const raw = await store.get('pk:' + code);
    if (!raw) return fail('Ruang dengan kode itu tidak ditemukan atau sudah berakhir.', 404);
    const room = JSON.parse(raw), now = Date.now();
    let seat = q.token ? room.tokens.indexOf(q.token) : -1, dirty = false, err, token;
    if (q.a === 'ice') return seat < 0 ? fail('Kamu sudah tidak ada di ruang ini.', 404) : reply({ ice: await iceServers() });
    if (q.a === 'join') {
      token = crypto.randomUUID(); seat = R.join(room, q.name, token, now, q.av);
      if (seat < 0) return fail('Ruang itu sudah penuh.', 409);
      dirty = true;
    } else {
      if (seat < 0) return fail('Kamu sudah tidak ada di ruang ini.', 404);
      if (q.a === 'leave') { R.leave(room, seat, now); dirty = true; }
      else {
        dirty = R.touch(room, seat, now);
        dirty = R.tick(room, now) || dirty;
        if (q.a === 'act') { err = R.act(room, seat, q.m, now).err; dirty = !err || dirty; }
        else if (q.a !== 'poll') return fail('Perintah tidak dikenal.');
      }
    }
    if (dirty && !await (R.empty(room) ? store.del('pk:' + code, raw) : store.cas('pk:' + code, raw, JSON.stringify(room)))) { await new Promise(r => setTimeout(r, 20 + Math.random() * 60)); continue; }
    if (q.a === 'leave') return reply({ ok: true });
    const out = { err, code, token };
    if (q.v !== room.v) out.state = R.view(room, seat, now, +q.heard || 0, +q.sig || 0); else out.wait = room.due && Math.max(0, room.due - now);
    return reply(out);
  }
  return fail('Server sedang sibuk, coba lagi.', 503);
}
