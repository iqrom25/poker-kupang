// Bentuk kepala: tengkorak lonjong dengan pelipis, tulang pipi, rahang, dan dagu, lalu rongga mata, hidung, dan bibir, ditambah warna bibir dan pipinya.
import * as THREE from 'three';
import { pen } from '../canvas.js';

const WIDTH = 0.589;
const HEIGHT = 0.657;
const FRONT = 0.6; // seberapa rapat titik-titiknya di wajah dibanding di belakang kepala
const TEX = 384;

const bell = (d, s) => Math.exp(-(d * d) / (2 * s * s));
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Wajah bagian bawah memanjang sampai dagu.
export const stretch = (y) => (y < 0 ? y * (1 + 0.24 * smooth(0, -0.4, y)) : y);
// Lebar kepala tiap ketinggian: pelipis masuk sedikit, tulang pipi paling lebar, lalu mengecil ke sudut rahang dan dagu.
const outline = (y) =>
  1 - 0.05 * bell(y - 0.2, 0.09) - 0.13 * smooth(-0.12, -0.5, y) - 0.17 * smooth(-0.5, -0.8, y);
// Lingkar kepala di sudut t dari ubun-ubun. Bagian bawah lebih penuh, supaya wajah turun tegak sampai dagu.
const girth = (t) => Math.sin(t) ** (t > Math.PI / 2 ? 0.62 : 0.94);
export const mouthLine = (x) => -0.42 + 0.9 * x * x; // sudut bibir sedikit terangkat

// Tonjolan wajah ke depan di titik (x, y).
export function relief(x, y) {
  const ax = Math.abs(x);
  const m = mouthLine(x);
  const wide = smooth(0.21, 0.1, ax);
  let z = -0.085 * bell(ax - 0.232, 0.08) * bell(y - 0.05, 0.062);
  z += 0.036 * bell(y - 0.18, 0.045) * smooth(0.44, 0.2, ax);
  z += 0.085 * bell(x, 0.044) * smooth(-0.17, -0.06, y) * smooth(0.2, 0.05, y);
  z += 0.122 * bell(x, 0.064) * bell(y + 0.15, 0.056);
  z += 0.06 * bell(ax - 0.08, 0.034) * bell(y + 0.18, 0.036);
  z += 0.045 * bell(ax - 0.34, 0.085) * bell(y + 0.1, 0.075); // tulang pipi
  z -= 0.035 * bell(ax - 0.33, 0.08) * bell(y + 0.38, 0.12); // pipi cekung di bawahnya
  z += 0.045 * wide * bell(y - m - 0.034, 0.026) + 0.05 * wide * bell(y - m + 0.042, 0.03);
  z -= 0.03 * wide * bell(y - m, 0.012);
  z -= 0.025 * bell(x, 0.12) * bell(y + 0.55, 0.035); // lekuk di atas dagu
  z += 0.06 * bell(x, 0.13) * bell(y + 0.68, 0.075);
  return z;
}
// Kedalaman permukaan wajah di titik (x, y), untuk menempelkan alis, kumis, dan sejenisnya.
export function faceZ(x, y) {
  let y0 = y;
  for (let i = 0; i < 6; i++) {
    y0 -= (stretch(y0) - y) * 0.75;
  }
  const r = WIDTH * girth(Math.acos(y0 / HEIGHT));
  return Math.sqrt(Math.max(0, r * r - (x / outline(y)) ** 2)) + relief(x, y);
}

function surfacePoint(u, v) {
  const a = (u - 0.25) * Math.PI * 2;
  const turn = a - FRONT * Math.sin(a);
  const t = v * Math.PI;
  const y = stretch(Math.cos(t) * HEIGHT);
  const r = girth(t) * WIDTH;
  const x = Math.sin(turn) * r * outline(y);
  const z = Math.cos(turn) * r;
  // tengkorak lebih panjang ke belakang, dan menyempit ke tengkuk
  const back = 1.09 - 0.3 * smooth(-0.15, -0.7, y);
  return [x, y, z < 0 ? z * back : z, smooth(0.05, 0.25, z)];
}

let headGeometry = null;
export function headShape() {
  if (headGeometry) {
    return headGeometry;
  }
  const cols = 64;
  const rows = 72;
  const geo = new THREE.SphereGeometry(1, cols, rows);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const col = i % (cols + 1);
    const row = Math.floor(i / (cols + 1));
    const [x, y, z, front] = surfacePoint(col / cols, row / rows);
    p.setXYZ(i, x, y, z + relief(x, y) * front);
  }
  geo.computeVertexNormals();
  // samakan arah permukaan di sambungan belakang kepala
  const n = geo.attributes.normal;
  for (let r = 0; r <= rows; r++) {
    const a = r * (cols + 1);
    const b = a + cols;
    const s = new THREE.Vector3(
      n.getX(a) + n.getX(b),
      n.getY(a) + n.getY(b),
      n.getZ(a) + n.getZ(b)
    );
    s.normalize();
    n.setXYZ(a, s.x, s.y, s.z);
    n.setXYZ(b, s.x, s.y, s.z);
  }
  headGeometry = geo;
  return geo;
}

// Pengali warna kulit: bibir dan pipi lebih merah, sela bibir dan lubang hidung gelap.
function tone(x, y) {
  const ax = Math.abs(x);
  const m = mouthLine(x);
  const shape = smooth(0.2, 0.14, ax);
  const upper = smooth(0.012, 0, y - m - 0.05 * shape) * smooth(-0.004, 0.004, y - m);
  const lower = smooth(-0.012, 0, y - m + 0.072 * shape) * smooth(0.004, -0.004, y - m);
  const lip = (upper + lower) * shape;
  const cheek =
    bell(ax - 0.33, 0.09) * bell(y + 0.16, 0.08) * 0.5 + bell(x, 0.05) * bell(y + 0.16, 0.04) * 0.3;
  const line = bell(y - m, 0.007) * smooth(0.215, 0.18, ax);
  const nostril = bell(ax - 0.042, 0.016) * bell(y + 0.214, 0.011);
  const socket = bell(ax - 0.232, 0.09) * bell(y - 0.06, 0.07) * 0.22;
  const dark = (1 - line * 0.8) * (1 - nostril * 0.75) * (1 - socket);
  return [
    dark * (1 - lip * 0.1),
    dark * (1 - lip * 0.42 - cheek * 0.2),
    dark * (1 - lip * 0.38 - cheek * 0.18)
  ];
}

let toneTexture = null;
export function skinTone() {
  if (toneTexture) {
    return toneTexture;
  }
  const c = document.createElement('canvas');
  c.width = c.height = TEX;
  const x = pen(c);
  const img = x.createImageData(TEX, TEX);
  for (let j = 0; j < TEX; j++) {
    for (let i = 0; i < TEX; i++) {
      const [px, py, pz] = surfacePoint((i + 0.5) / TEX, (j + 0.5) / TEX);
      const rgb = pz > 0 ? tone(px, py) : [1, 1, 1];
      const k = (j * TEX + i) * 4;
      rgb.forEach((v, q) => {
        img.data[k + q] = 255 * v ** (1 / 2.2);
      });
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  toneTexture = new THREE.CanvasTexture(c);
  toneTexture.colorSpace = THREE.SRGBColorSpace;
  toneTexture.anisotropy = 4;
  return toneTexture;
}
