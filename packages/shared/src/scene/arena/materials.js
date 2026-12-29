// Ukuran, tekstur, dan pola lantai yang dipakai bersama oleh semua arena.
import * as THREE from 'three';

export const FLOOR = -1.7;
export const PI = Math.PI;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const FONT = '"Lilita One",Impact,sans-serif';

// serat kayu memanjang
export const GRAIN = { scale: [0.1, 0.5, 1.1], bump: 0.22, tint: 0.16 };
// rumput
export const GRASS = { scale: [0.5, 0.5, 0.5], bump: 0.7, tint: 0.3 };
// Angka acak yang selalu sama untuk urutan yang sama.
export const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
// ubin: tiap keping sedikit berbeda, berbintik, dan natnya kotor
export const tiles =
  (a, b, line, n = 8) =>
  (x, w) => {
    const s = w / n;
    const random = seeded(77);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        x.fillStyle = (i + j) % 2 ? a : b;
        x.fillRect(i * s, j * s, s, s);
        const shade = random();
        x.fillStyle = `rgba(${shade > 0.5 ? '255,240,215' : '40,15,5'},${Math.abs(shade - 0.5) * 0.28})`;
        x.fillRect(i * s, j * s, s, s);
      }
    }
    for (let i = 0; i < w * 5; i++) {
      x.fillStyle = `rgba(${random() > 0.5 ? '255,245,225' : '50,25,10'},${random() * 0.13})`;
      x.fillRect(random() * w, random() * w, 1 + random() * 2.5, 1 + random() * 2.5);
    }
    x.strokeStyle = line;
    x.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      x.strokeRect(i * s, -5, 0, w + 10);
      x.strokeRect(-5, i * s, w + 10, 0);
    }
  };

// Serat, noda, dan mata kayu di satu papan mendatar.
function woodGrain(x, random, top, w, h) {
  for (let i = 0; i < 26; i++) {
    const y = top + random() * h;
    x.strokeStyle = `rgba(${random() > 0.35 ? '45,20,8' : '255,215,165'},${0.05 + random() * 0.17})`;
    x.lineWidth = 0.6 + random() * 1.8;
    x.beginPath();
    x.moveTo(0, y);
    const bend = (random() - 0.5) * 9;
    x.bezierCurveTo(w * 0.3, y + bend, w * 0.6, y - bend, w, y);
    x.stroke();
  }
  if (random() > 0.45) {
    const cx = random() * w;
    for (let r = 4; r > 0; r--) {
      x.fillStyle = 'rgba(45,18,6,.2)';
      x.beginPath();
      x.ellipse(cx, top + h / 2, r * 6, r * 2.4, 0, 0, 7);
      x.fill();
    }
  }
}
// papan kayu berjajar, dengan paku di ujungnya
export const planks =
  (cols, line, n = 20) =>
  (x, w, h) => {
    const random = seeded(31);
    const tall = h / n;
    for (let i = 0; i < n; i++) {
      const top = i * tall;
      const joint = (i * 331) % w;
      x.save();
      x.beginPath();
      x.rect(0, top, w, tall);
      x.clip();
      x.fillStyle = cols[(i * 7) % cols.length];
      x.fillRect(0, top, w, tall);
      woodGrain(x, random, top, w, tall);
      x.restore();
      x.fillStyle = line;
      x.fillRect(0, top, w, 4);
      x.fillRect(joint, top, 4, tall);
      for (const nail of [joint - 10, joint + 14]) {
        x.fillRect(nail, top + tall * 0.28, 4, 4);
        x.fillRect(nail, top + tall * 0.72, 4, 4);
      }
    }
  };
