// Menyesuaikan topi, topeng, dan pakaian hiasan ke kepala dan badan tokoh. Benda-benda itu dibentuk di atas kepala dan badan baku
// yang sederhana, lalu tiap titiknya digeser sejauh selisih permukaan baku dengan permukaan tokoh yang sebenarnya.
import * as THREE from 'three';

export const HEAD_SIZE = [0.77, 0.86, 0.88]; // ukuran kepala baku; benda di kepala dibentuk sebelum dikalikan ini
const HEAD = { side: 0.589, up: 0.657, down: 0.8, front: 0.6, back: 0.65 };
const CHIN = 0.79; // arah dagu dari ubun-ubun, 1 = lurus ke bawah
const TORSO = { low: -0.55, neck: 1.7, flat: 0.7 }; // badan baku: dasar, pangkal leher, dan tebal dibanding lebarnya
const LOOSE = 0.06; // jarak pakaian hiasan dari baju di bawahnya
const TORSO_PROFILE = [
  [-0.55, 0.9],
  [-0.12, 0.93],
  [0.6, 1],
  [0.95, 1.02],
  [1.22, 0.95],
  [1.44, 0.78],
  [1.6, 0.52],
  [1.7, 0.36],
  [2.2, 0.3]
];

// Kedalaman wajah baku di titik (x, y), untuk menempelkan kumis dan sejenisnya.
export function faceZ(x, y) {
  const across = (x / HEAD.side) ** 2;
  const along = (y / (y > 0 ? HEAD.up : HEAD.down)) ** 2;
  return HEAD.front * Math.sqrt(Math.max(0, 1 - across - along));
}

// Membaca kisi jari-jari: baris = ketinggian, kolom = arah putar.
function sample(grid, row, turn) {
  const rows = grid.length;
  const cols = grid[0].length;
  const y = THREE.MathUtils.clamp(row, 0, 1) * (rows - 1);
  const x = (((turn / (Math.PI * 2) + 0.5) * cols) % cols) + cols;
  const y0 = Math.min(rows - 2, Math.floor(y));
  const x0 = Math.floor(x);
  const fy = y - y0;
  const fx = x - x0;
  const at = (r, c) => grid[r][c % cols];
  const upper = at(y0, x0) * (1 - fx) + at(y0, x0 + 1) * fx;
  const lower = at(y0 + 1, x0) * (1 - fx) + at(y0 + 1, x0 + 1) * fx;
  return upper * (1 - fy) + lower * fy;
}

const v = new THREE.Vector3();

function eachPoint(geometry, move) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    move(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
}

// Jarak ke kulit kepala tokoh ke arah titik (x, y, z), diukur dari tengah kepalanya.
function skullRadius(grid, x, y, z) {
  const r = Math.hypot(x, y, z) || 1;
  // Di bawah dagu yang terlihat dari tengah kepala adalah leher, jadi ukurannya mengikuti dagu.
  return sample(grid, Math.min(CHIN, Math.acos(y / r) / Math.PI), Math.atan2(x, z));
}

const FACE_ROWS = 91;
const FACE_COLS = 180;
const SPREAD = 3; // titik per sisi segitiga saat mengisi kisi

// Kisi jari-jari kepala yang rapat, sampai lekuk hidung dan pipinya. Diambil dari permukaan terluar di tiap arah.
export function faceGrid(skin, body) {
  const [cx, cy, cz] = body.headCenter;
  const p = skin.attributes.position;
  const { array: index } = skin.index;
  const grid = Array.from({ length: FACE_ROWS }, () => new Float32Array(FACE_COLS));
  const corners = [0, 1, 2].map(() => new THREE.Vector3());
  for (let i = 0; i < index.length; i += 3) {
    corners.forEach((c, k) => c.fromBufferAttribute(p, index[i + k]));
    if (corners[0].y < cy - 1) {
      continue; // tangan dan dada
    }
    for (let a = 0; a <= SPREAD; a++) {
      for (let b = 0; a + b <= SPREAD; b++) {
        v.set(-cx, -cy, -cz)
          .addScaledVector(corners[0], a / SPREAD)
          .addScaledVector(corners[1], b / SPREAD)
          .addScaledVector(corners[2], (SPREAD - a - b) / SPREAD);
        const r = v.length();
        const row = Math.round((Math.acos(v.y / r) / Math.PI) * (FACE_ROWS - 1));
        const col = Math.round((Math.atan2(v.x, v.z) / (Math.PI * 2) + 0.5) * FACE_COLS);
        const line = grid[row];
        line[col % FACE_COLS] = Math.max(line[col % FACE_COLS], r);
      }
    }
  }
  return grid.map((line, row) =>
    Array.from(line, (_, col) => {
      let sum = 0;
      let count = 0;
      for (let i = -1; i < 2; i++) {
        for (let j = -1; j < 2; j++) {
          const r = grid[row + i]?.[(col + j + FACE_COLS) % FACE_COLS];
          sum += r || 0;
          count += r ? 1 : 0;
        }
      }
      return count ? Math.max(sum / count, line[col]) : 0.6;
    })
  );
}

// Hasilnya diukur dari tengah kepala tokoh. grid = body.headRadius yang halus, atau faceGrid() untuk yang menempel di wajah.
export function fitToHead(geometry, grid) {
  eachPoint(geometry, (p) => {
    p.set(p.x * HEAD_SIZE[0], p.y * HEAD_SIZE[1], p.z * HEAD_SIZE[2]);
    const r = p.length();
    if (r < 0.05) {
      return;
    }
    const nx = p.x / r / (HEAD.side * HEAD_SIZE[0]);
    const ny = p.y / r / ((p.y > 0 ? HEAD.up : HEAD.down) * HEAD_SIZE[1]);
    const nz = p.z / r / ((p.z > 0 ? HEAD.front : HEAD.back) * HEAD_SIZE[2]);
    const standard = 1 / Math.hypot(nx, ny, nz);
    p.multiplyScalar(Math.max(0.05, r + skullRadius(grid, p.x, p.y, p.z) - standard) / r);
  });
  geometry.computeVertexNormals();
}

function profile(y) {
  const i = Math.max(
    1,
    TORSO_PROFILE.findIndex(([h]) => h >= y)
  );
  const [y0, r0] = TORSO_PROFILE[i - 1];
  const [y1, r1] = TORSO_PROFILE[i];
  return r0 + (r1 - r0) * THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1);
}

export function fitToTorso(geometry, body) {
  const stretch = (body.neck[1] - TORSO.low) / (TORSO.neck - TORSO.low);
  eachPoint(geometry, (p) => {
    const r = Math.hypot(p.x, p.z);
    const level = (p.y - TORSO.low) / (TORSO.neck - TORSO.low);
    if (r > 0.05) {
      const standard = profile(p.y) / Math.hypot(p.x / r, p.z / r / TORSO.flat);
      const real = sample(body.torsoRadius, level, Math.atan2(p.x, p.z)) + LOOSE;
      const k = Math.max(0.05, r + real - standard) / r;
      p.x *= k;
      p.z *= k;
    }
    p.y = TORSO.low + (p.y - TORSO.low) * stretch;
    p.z += body.torsoAxis;
  });
  geometry.computeVertexNormals();
}

// Rambut di bawah topi dirapatkan ke kepala, supaya tidak menembus topinya. above = mulai dari ketinggian ini.
export function flattenHair(geometry, body, above) {
  const [cx, cy, cz] = body.headCenter;
  const flat = geometry.clone();
  delete flat.userData.shared;
  flat.userData = {};
  eachPoint(flat, (p) => {
    const [x, y, z] = [p.x - cx, p.y - cy, p.z - cz];
    const r = Math.hypot(x, y, z);
    const limit = skullRadius(body.headRadius, x, y, z) + 0.03;
    const k = THREE.MathUtils.smoothstep(y, above - 0.12, above + 0.05);
    if (r > limit && k > 0) {
      const s = 1 + (limit / r - 1) * k;
      p.set(cx + x * s, cy + y * s, cz + z * s);
    }
  });
  return flat;
}
