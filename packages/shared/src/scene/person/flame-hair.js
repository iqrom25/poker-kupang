import * as THREE from 'three';
import { mat, flatMat, ball, PI } from './materials.js';

// Satu helai lebar melengkung seperti daun lontar pada sasando: merah bara di pangkal, jingga, lalu toska di ujung.
const FIRE = [0x8f1d1a, 0xd8452a, 0xf0913a, 0x2fc4b8].map((c) => new THREE.Color(c));
function leaf(len, width, bend) {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 12);
  const p = geo.attributes.position;
  const col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const t = p.getY(i) + 0.5;
    const k = t ** 1.35 * 2.999;
    const f = Math.floor(k);
    p.setXYZ(
      i,
      u *
        width *
        (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.25) * PI * 0.5)) *
        Math.sqrt(1 - t ** 5) +
        bend * t * t,
      t * len,
      -0.22 * t * t - 0.07 * Math.abs(u) * (1 - t * 0.5)
    );
    c.copy(FIRE[f])
      .lerp(FIRE[f + 1], k - f)
      .multiplyScalar(1 - 0.22 * Math.abs(u));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

// rambut api sasando: helai lebar berlapis yang membuka seperti kipas daun lontar
export function flameHair({ put }) {
  put(ball(0.67, 22, 16, 0, 7, 0, 1.38), mat(0x8f1d1a), 0, 0.04, -0.05);
  const m = flatMat(0xffffff, { vertexColors: true, side: 2 });
  // [jumlah, sudut kiri, sudut kanan, panjang, lebar, z]; semua melengkung ke arah yang sama, jadi seperti api tertiup angin laut
  [
    [8, -1.5, 1.9, 0.98, 0.33, -0.34],
    [7, -1.25, 1.6, 0.74, 0.3, -0.16],
    [5, -0.95, 1.15, 0.5, 0.27, 0.04]
  ].forEach(([n, from, to, len, w, z]) => {
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / (n - 1);
      const o = put(
        leaf(len * (i % 2 ? 0.86 : 1), w, 0.3),
        m,
        Math.sin(a) * 0.42,
        0.1 + Math.cos(a) * 0.44,
        z - (i % 2) * 0.04
      );
      o.rotation.set(-0.15, 0, -a);
    }
  });
  // poni
  [
    [-0.3, 0.5],
    [-0.02, 0.56],
    [0.27, 0.46]
  ].forEach(([x, len], i) =>
    put(leaf(len, 0.2, -0.16), m, x, 0.66 - Math.abs(x) * 0.25, 0.24).rotation.set(
      2.5,
      0,
      -0.25 - i * 0.12
    )
  );
}
