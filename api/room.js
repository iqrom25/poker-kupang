// Fungsi Vercel untuk main bersama semua permainan: POST /api/room. Isinya hanya menghubungkan layanan ruang dengan Redis dan pengaturan di Vercel.
import * as pokerKupang from '../games/poker-kupang/src/room.js';
import * as sevenSpades from '../games/seven-spades/src/room.js';
import * as tj from '../games/tj/src/room.js';
import { createRoomService, fail } from '../packages/server/src/room-service.js';
import { redisStore, memoryStore } from '../packages/server/src/store.js';
import { iceServers } from '../packages/server/src/ice.js';

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const key = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const handleRequest = createRoomService({
  games: { kupang: pokerKupang, sekop: sevenSpades, tj },
  defaultGame: 'kupang',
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
  return handleRequest(request);
}
