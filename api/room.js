// Fungsi Vercel untuk main bersama semua permainan: POST /api/room. Isinya hanya menghubungkan layanan ruang dengan Redis dan pengaturan di Vercel.
import * as kupang from '../games/kupang/src/room.js';
import * as sekop from '../games/sekop/src/room.js';
import { createRoomService, fail } from '../packages/server/src/ruang.js';
import { redisStore, memoryStore } from '../packages/server/src/simpanan.js';
import { iceServers } from '../packages/server/src/ice.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const key = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const layani = createRoomService({
  games: { kupang, sekop },
  bawaan: 'kupang',
  store: url ? redisStore(url, key) : memoryStore(),
  ice: iceServers,
  prefix: 'pk:'
});

export async function POST(request) {
  if (!url && process.env.VERCEL) {
    return fail(
      'Main bersama belum aktif: hubungkan database Redis ke proyek Vercel ini, lalu deploy ulang.',
      503
    );
  }
  return layani(request);
}
