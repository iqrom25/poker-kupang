// Alat gambar kanvas yang dipakai kartu, meja, arena, dan busana.

// Kanvas gambar disimpan di memori biasa, bukan di GPU. Kalau di GPU, isinya bisa dibuang HP dan kartu berubah hitam.
export const pen = (canvas) => canvas.getContext('2d', { willReadFrequently: true });

// Pita belah ketupat bertingkat khas ikat Timor.
export function ikatBand(x, x0, y0, w, h, colors, step = h) {
  x.save();
  x.beginPath();
  x.rect(x0, y0, w, h);
  x.clip();
  x.fillStyle = colors[0];
  x.fillRect(x0, y0, w, h);
  const n = Math.max(1, Math.round(w / step));
  const s = w / n;
  for (let i = 0; i <= n * 2; i++) {
    const cx = x0 + (i * s) / 2;
    const cy = y0 + (i % 2 ? h / 2 : 0);
    for (const [k, c] of [
      [0.5, colors[1]],
      [0.33, colors[2]],
      [0.15, colors[0]]
    ]) {
      for (const yy of i % 2 ? [cy] : [y0, y0 + h]) {
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(cx - s * k, yy);
        x.lineTo(cx, yy - h * k);
        x.lineTo(cx + s * k, yy);
        x.lineTo(cx, yy + h * k);
        x.fill();
      }
    }
  }
  x.restore();
}
