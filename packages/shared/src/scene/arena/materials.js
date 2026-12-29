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
export const tiles =
  (a, b, line, n = 8) =>
  (x, w) => {
    const s = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        x.fillStyle = (i + j) % 2 ? a : b;
        x.fillRect(i * s, j * s, s, s);
      }
    }
    x.strokeStyle = line;
    x.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      x.strokeRect(i * s, -5, 0, w + 10);
      x.strokeRect(-5, i * s, w + 10, 0);
    }
  };
export const planks =
  (cols, line, n = 20) =>
  (x, w, h) => {
    for (let i = 0; i < n; i++) {
      x.fillStyle = cols[(i * 7) % cols.length];
      x.fillRect(0, (i * h) / n, w, h / n);
      x.fillStyle = line;
      x.fillRect(0, (i * h) / n, w, 3);
      x.fillRect((i * 331) % w, (i * h) / n, 3, h / n);
    }
  };
