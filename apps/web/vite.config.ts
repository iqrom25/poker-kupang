import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Connect, type Plugin } from 'vite';

// Di komputer sendiri, /api/room dilayani langsung oleh fungsi yang sama dengan di Vercel. Ruangnya disimpan di memori.
function localApi(): Plugin {
  const install = (m: Connect.Server) => {
    m.use('/api/room', async (req, res) => {
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end();
        return;
      }
      let body = '';
      for await (const c of req) {
        body += c;
      }
      const { POST } = await import('../../api/room.js');
      const r: Response = await POST(
        new Request('http://local/api/room', { method: 'POST', body })
      );
      res.statusCode = r.status;
      res.setHeader('content-type', 'application/json');
      res.end(await r.text());
    });
  };
  return {
    name: 'local-api',
    configureServer: (s) => install(s.middlewares),
    configurePreviewServer: (s) => install(s.middlewares)
  };
}

// pages wajib ditulis: tanpa itu, di Vercel hasilnya masuk ke folder lain yang tidak dibaca vercel.json.
export default defineConfig({
  plugins: [
    localApi(),
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true
      },
      adapter: adapter({ pages: 'build' }),
      appDir: 'app'
    })
  ],
  server: { fs: { allow: ['../..'] } }
});
