// Muka kartu diambil dari assets/cards.webp (disusun oleh tools/cards.py). Kalau gambar itu gagal dimuat, kartu digambar sendiri di kanvas.
import * as THREE from 'three';
import atlas from '../../assets/cards.webp';
import { rank, suit, isRed, rankLabel, isJoker } from '../cards/deck.js';

const W = 256;
const H = 358;
const COLS = 8;
const ROWS = 7;
const BACK = 54;
const RED = '#b3202c';
const INK = '#1d2740';
const GOLD = '#e2a72e';
const TEAL = '#0f7c86';
const IVORY = '#fffaf0';
// Kanvas gambar disimpan di memori biasa, bukan di GPU. Kalau di GPU, isinya bisa dibuang HP dan kartu berubah hitam.
export const pen = (canvas) => canvas.getContext('2d', { willReadFrequently: true });
export const CARD_W = 1;
export const CARD_H = H / W;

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
const rr = (x, a, b, w, h, r) => {
  x.beginPath();
  x.roundRect(a, b, w, h, r);
};

function pip(x, s, cx, cy, size, flip) {
  x.save();
  x.translate(cx, cy);
  if (flip) {
    x.rotate(Math.PI);
  }
  x.scale(size / 100, size / 100);
  x.beginPath();
  if (s === 0) {
    x.moveTo(0, -54);
    x.quadraticCurveTo(14, -20, 40, 0);
    x.quadraticCurveTo(14, 20, 0, 54);
    x.quadraticCurveTo(-14, 20, -40, 0);
    x.quadraticCurveTo(-14, -20, 0, -54);
  } else if (s === 2) {
    x.moveTo(0, 50);
    x.bezierCurveTo(-20, 22, -50, 4, -50, -20);
    x.bezierCurveTo(-50, -52, -10, -56, 0, -24);
    x.bezierCurveTo(10, -56, 50, -52, 50, -20);
    x.bezierCurveTo(50, 4, 20, 22, 0, 50);
  } else {
    if (s === 3) {
      x.moveTo(0, -52);
      x.bezierCurveTo(20, -24, 50, -8, 50, 16);
      x.bezierCurveTo(50, 42, 14, 44, 4, 20);
      x.lineTo(-4, 20);
      x.bezierCurveTo(-14, 44, -50, 42, -50, 16);
      x.bezierCurveTo(-50, -8, -20, -24, 0, -52);
    } else {
      x.arc(0, -28, 23, 0, 7);
      x.closePath();
      x.moveTo(-5, 10);
      x.arc(-27, 9, 23, 0, 7);
      x.closePath();
      x.moveTo(50, 9);
      x.arc(27, 9, 23, 0, 7);
      x.closePath();
      x.rect(-9, -20, 18, 40);
    }
    x.moveTo(0, 8);
    x.quadraticCurveTo(0, 40, 20, 52);
    x.lineTo(-20, 52);
    x.quadraticCurveTo(0, 40, 0, 8);
  }
  x.fill();
  x.restore();
}

function person(x, r, red) {
  // setengah badan; dipanggil dua kali (diputar)
  const a = red ? RED : INK;
  const b = red ? GOLD : TEAL;
  const skin = '#8a5434';
  x.save();
  x.beginPath();
  x.rect(-78, -132, 156, 132);
  x.clip();
  x.fillStyle = a;
  x.beginPath();
  x.moveTo(-78, 4);
  x.quadraticCurveTo(-70, -48, -22, -50);
  x.lineTo(22, -50);
  x.quadraticCurveTo(70, -48, 78, 4);
  x.fill();
  x.save();
  x.beginPath();
  x.moveTo(-60, -44);
  x.lineTo(-24, -54);
  x.lineTo(62, 4);
  x.lineTo(8, 4);
  x.clip();
  ikatBand(x, -80, -56, 160, 64, [b, IVORY, a], 32);
  x.restore();
  x.fillStyle = skin;
  x.fillRect(-11, -64, 22, 20);
  x.fillStyle = '#20150f';
  if (r === 12) {
    x.beginPath();
    x.ellipse(0, -84, 33, 34, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(0, -120, 14, 0, 7);
    x.fill();
  } else {
    x.beginPath();
    x.arc(0, -86, 26, 0, 7);
    x.fill();
  }
  x.fillStyle = skin;
  x.beginPath();
  x.ellipse(0, -78, 21, 25, 0, 0, 7);
  x.fill();
  x.fillStyle = '#20150f';
  for (const s of [-8, 8]) {
    x.beginPath();
    x.arc(s, -80, 2.6, 0, 7);
    x.fill();
  }
  x.strokeStyle = '#4a2413';
  x.lineWidth = 2.4;
  x.beginPath();
  x.arc(0, -72, 7, 0.3, 2.84);
  x.stroke();
  x.fillStyle = GOLD;
  if (r === 13) {
    // topi ti'i langga dari Rote
    x.beginPath();
    x.ellipse(0, -96, 46, 11, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(-23, -98);
    x.quadraticCurveTo(0, -124, 23, -98);
    x.fill();
    x.beginPath();
    x.moveTo(-6, -108);
    x.quadraticCurveTo(-4, -130, 15, -131);
    x.quadraticCurveTo(3, -122, 7, -108);
    x.fill();
    x.strokeStyle = '#8d5d10';
    x.lineWidth = 2;
    x.beginPath();
    x.ellipse(0, -96, 34, 7, 0, 0, 7);
    x.stroke();
  } else if (r === 12) {
    // bula molik, hiasan bulan sabit
    x.beginPath();
    x.arc(0, -106, 25, Math.PI * 0.04, Math.PI * 0.96);
    x.arc(0, -115, 27, Math.PI * 0.84, Math.PI * 0.16, true);
    x.fill();
    for (const s of [-22, 22]) {
      x.beginPath();
      x.arc(s, -66, 5, 0, 7);
      x.fill();
    }
  } else {
    // destar
    x.fillStyle = b;
    x.beginPath();
    x.moveTo(-26, -92);
    x.quadraticCurveTo(0, -106, 26, -92);
    x.lineTo(24, -106);
    x.lineTo(5, -112);
    x.lineTo(13, -130);
    x.lineTo(-7, -114);
    x.lineTo(-25, -106);
    x.fill();
  }
  x.restore();
}

function face(x, c) {
  const s = suit(c);
  const r = rank(c);
  const red = isRed(c);
  const col = red ? RED : INK;
  x.fillStyle = IVORY;
  rr(x, 1, 1, W - 2, H - 2, 20);
  x.fill();
  x.strokeStyle = '#a99b83';
  x.lineWidth = 3;
  x.stroke();
  x.fillStyle = col;
  if (isJoker(c)) {
    for (const f of [0, 1]) {
      x.save();
      if (f) {
        x.translate(W, H);
        x.rotate(Math.PI);
      }
      x.font = '900 34px "Lilita One",Impact,sans-serif';
      x.textAlign = 'center';
      [...'JOKER'].forEach((l, i) => x.fillText(l, 28, 44 + i * 33));
      x.restore();
    }
    x.save();
    x.translate(W / 2, H / 2); // ayam jago
    x.fillStyle = col;
    x.beginPath();
    x.arc(0, 0, 76, 0, 7);
    x.fill();
    x.strokeStyle = GOLD;
    x.lineWidth = 5;
    x.stroke();
    x.fillStyle = GOLD;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.ellipse(-34 + i * 3, 4 - i * 9, 34, 7, 0.9 - i * 0.33, 0, 7);
      x.fill();
    }
    x.fillStyle = IVORY;
    x.beginPath();
    x.moveTo(-36, 8);
    x.quadraticCurveTo(-8, 52, 24, 20);
    x.quadraticCurveTo(36, -6, 32, -34);
    x.quadraticCurveTo(16, -48, 8, -28);
    x.quadraticCurveTo(2, 0, -36, 8);
    x.fill();
    x.fillStyle = red ? '#ff6b57' : TEAL;
    for (const [a, b] of [
      [10, -46],
      [20, -50],
      [30, -46]
    ]) {
      x.beginPath();
      x.arc(a, b, 7, 0, 7);
      x.fill();
    }
    x.beginPath();
    x.ellipse(32, -16, 5, 10, 0, 0, 7);
    x.fill();
    x.fillStyle = GOLD;
    x.beginPath();
    x.moveTo(32, -36);
    x.lineTo(50, -29);
    x.lineTo(32, -24);
    x.fill();
    x.fillStyle = INK;
    x.beginPath();
    x.arc(23, -33, 3.4, 0, 7);
    x.fill();
    x.strokeStyle = GOLD;
    x.lineWidth = 5;
    for (const a of [-4, 10]) {
      x.beginPath();
      x.moveTo(a, 32);
      x.lineTo(a + 2, 56);
      x.lineTo(a + 14, 56);
      x.stroke();
    }
    x.restore();
    return;
  }
  const lab = rankLabel(r);
  for (const f of [0, 1]) {
    x.save();
    if (f) {
      x.translate(W, H);
      x.rotate(Math.PI);
    }
    x.font = '900 68px "Lilita One",Impact,sans-serif';
    x.textAlign = 'center';
    if (lab === '10') {
      x.save();
      x.translate(37, 66);
      x.scale(0.82, 1);
      x.fillText(lab, 0, 0);
      x.restore();
    } else {
      x.fillText(lab, 36, 66);
    }
    pip(x, s, 36, 100, 48);
    x.restore();
  }
  if (r >= 11 && r <= 13) {
    x.save();
    x.translate(W / 2, H / 2);
    x.fillStyle = red ? '#fbe6c8' : '#dcecea';
    rr(x, -58, -140, 116, 280, 8);
    x.fill();
    for (const f of [0, 1]) {
      x.save();
      if (f) {
        x.rotate(Math.PI);
      }
      x.beginPath();
      x.rect(-58, -140, 116, 140);
      x.clip();
      person(x, r, red);
      x.restore();
    }
    ikatBand(x, -58, -7, 116, 14, [GOLD, IVORY, col], 14);
    x.strokeStyle = col;
    x.lineWidth = 3;
    rr(x, -58, -140, 116, 280, 8);
    x.stroke();
    x.restore();
    return;
  }
  if (r === 14) {
    pip(x, s, W / 2, H / 2, 150);
    return;
  }
  const n = r === 15 ? 2 : r;
  const L = 96;
  const R = 160;
  const M = 128;
  const T = 62;
  const B = H - 62;
  const mid = H / 2;
  const y3 = T + (B - T) / 3;
  const y4 = B - (B - T) / 3;
  const P = {
    2: [
      [M, T],
      [M, B]
    ],
    3: [
      [M, T],
      [M, mid],
      [M, B]
    ],
    4: [
      [L, T],
      [R, T],
      [L, B],
      [R, B]
    ]
  };
  P[5] = [...P[4], [M, mid]];
  P[6] = [...P[4], [L, mid], [R, mid]];
  P[7] = [...P[6], [M, (T + mid) / 2]];
  P[8] = [...P[7], [M, (B + mid) / 2]];
  const e = [L, R].flatMap((a) => [T, y3, y4, B].map((b) => [a, b]));
  P[9] = [...e, [M, mid]];
  P[10] = [...e, [M, (T + y3) / 2], [M, (B + y4) / 2]];
  for (const [a, b] of P[n]) {
    pip(x, s, a, b, 50, b > mid);
  }
}
function back(x) {
  x.fillStyle = '#f3d9a4';
  rr(x, 0, 0, W, H, 20);
  x.fill();
  x.save();
  rr(x, 9, 9, W - 18, H - 18, 13);
  x.clip();
  const y = H - 28;
  [
    [0, 0.2, [RED, GOLD, INK]],
    [0.2, 0.1, [INK, IVORY, TEAL]],
    [0.3, 0.4, ['#7d1420', GOLD, RED]],
    [0.7, 0.1, [INK, IVORY, TEAL]],
    [0.8, 0.2, [RED, GOLD, INK]]
  ].forEach(([a, h, c]) =>
    ikatBand(x, 14, 14 + a * y, W - 28, h * y + 1, c, h > 0.3 ? 76 : h * y * 0.9)
  );
  x.restore();
}

async function picture() {
  const i = new Image();
  i.src = atlas;
  await Promise.race([i.decode(), new Promise((_, no) => setTimeout(no, 15000))]);
  if (i.width !== W * COLS || i.height !== H * ROWS) {
    throw Error('ukuran atlas');
  }
  return new THREE.Texture(i);
}
function drawn() {
  const cv = document.createElement('canvas');
  cv.width = W * COLS;
  cv.height = H * ROWS;
  const x = pen(cv);
  for (let i = 0; i <= BACK; i++) {
    x.save();
    x.translate((i % COLS) * W, Math.floor(i / COLS) * H);
    x.beginPath();
    x.rect(0, 0, W, H);
    x.clip();
    if (i === BACK) {
      back(x);
    } else {
      face(x, i);
    }
    x.restore();
  }
  return new THREE.CanvasTexture(cv);
}

export async function makeCards(maxAniso) {
  const art = picture().catch(() => null);
  // dipakai juga oleh papan tulis dan papan nama di arena
  try {
    await Promise.race([
      document.fonts.load('900 68px "Lilita One"'),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch {
    /* pakai huruf cadangan */
  }
  const tex = (await art) || drawn();
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const shape = new THREE.Shape();
  const w = 0.5;
  const h = CARD_H / 2;
  const r = 0.075;
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const base = new THREE.ShapeGeometry(shape, 5);
  const geos = Array.from({ length: BACK + 1 }, (_, i) => {
    const g = base.clone();
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    const cx = i % COLS;
    const cy = Math.floor(i / COLS);
    for (let k = 0; k < p.count; k++) {
      uv.setXY(k, (cx + p.getX(k) + 0.5) / COLS, 1 - (cy + 0.5 - p.getY(k) / CARD_H) / ROWS);
    }
    return g;
  });
  const lit = new THREE.MeshLambertMaterial({ map: tex });
  const hud = new THREE.MeshBasicMaterial({ map: tex });
  const dim = new THREE.MeshBasicMaterial({ map: tex, color: 0xb0a8a2 });
  return {
    hud,
    dim,
    geos,
    table(c) {
      // kartu dua sisi untuk di meja; c = -1 berarti tertutup saja
      const g = new THREE.Group();
      const f = new THREE.Mesh(geos[c < 0 ? BACK : c], lit);
      const b = new THREE.Mesh(geos[BACK], lit);
      f.position.z = 0.006;
      b.position.z = -0.006;
      b.rotation.y = Math.PI;
      f.castShadow = true;
      f.receiveShadow = true;
      g.add(f, b);
      return g;
    },
    hand(c) {
      const m = new THREE.Mesh(geos[c], hud);
      m.userData.card = c;
      return m;
    }
  };
}
