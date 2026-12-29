// Tempat menyimpan ruang. cas dan del hanya berhasil kalau isinya belum diubah pemain lain sejak dibaca.
const TTL = 3 * 3600; // ruang dihapus 3 jam sesudah aktivitas terakhir
const CAS =
  "if redis.call('GET',KEYS[1])==ARGV[1] then redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3]) return 1 end return 0";
const CAD =
  "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0";

// Redis lewat REST (Upstash).
export function redisStore(url, key) {
  async function redis(...cmd) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}` },
      body: JSON.stringify(cmd)
    });
    const j = await r.json();
    if (j.error || !r.ok) {
      throw Error('redis: ' + (j.error || r.status));
    }
    return j.result;
  }
  return {
    get: (k) => redis('GET', k),
    add: async (k, v) => (await redis('SET', k, v, 'NX', 'EX', TTL)) === 'OK',
    cas: async (k, old, v) => (await redis('EVAL', CAS, 1, k, old, v, TTL)) === 1,
    del: async (k, old) => (await redis('EVAL', CAD, 1, k, old)) === 1
  };
}

// Di memori: untuk mencoba di komputer sendiri. Isinya hilang saat server berhenti.
export function memoryStore() {
  const mem = new Map();
  return {
    get: async (k) => mem.get(k) ?? null,
    add: async (k, v) => !mem.has(k) && !!mem.set(k, v),
    cas: async (k, old, v) => mem.get(k) === old && !!mem.set(k, v),
    del: async (k, old) => mem.get(k) === old && mem.delete(k)
  };
}
