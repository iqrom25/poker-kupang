// Halaman pemeriksa karakter. Tidak ikut situs; jalankan sendiri dengan perintah di README.
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 3100, fs: { allow: ['../..'] } },
  build: { outDir: 'build' }
});
