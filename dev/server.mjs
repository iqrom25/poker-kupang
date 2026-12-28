// Jangan pindahkan ke akar repo: Vercel akan mengira server.mjs di sana sebagai aplikasinya.
// Server lokal untuk mencoba game di komputer sendiri: npm start, lalu buka http://localhost:3000
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
import { POST } from '../api/room.js';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webp': 'image/webp', '.svg': 'image/svg+xml' }, port = process.env.PORT || 3000;
http.createServer(async (q, s) => {
  const path = new URL(q.url, 'http://x').pathname;
  if (path === '/api/room') {
    if (q.method !== 'POST') return s.writeHead(405).end();
    let body = ''; for await (const c of q) body += c;
    const r = await POST(new Request('http://x/api/room', { method: 'POST', body }));
    return s.writeHead(r.status, { 'content-type': 'application/json' }).end(await r.text());
  }
  try { const f = join(import.meta.dirname, '../public', normalize(path === '/' ? '/index.html' : extname(path) ? decodeURIComponent(path) : path + '.html')); const b = await readFile(f); s.writeHead(200, { 'content-type': MIME[extname(f)] || 'text/plain', 'cache-control': 'no-cache' }).end(b); } catch { s.writeHead(404).end(); }
}).listen(port, process.env.HOST, () => console.log(`Dudumain jalan di http://localhost:${port}`));
