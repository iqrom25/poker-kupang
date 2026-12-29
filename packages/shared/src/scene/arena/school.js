// Arena ruang kelas.
import * as THREE from 'three';
import { FLOOR, PI, FONT, tiles } from './materials.js';

// papan tulis
function addBlackboard(k, Z) {
  k.box(15.4, 6.2, 0.3, 0x9a6236, 0, 5.4, Z + 0.2);
  k.box(15.4, 0.2, 0.8, 0x9a6236, 0, 2.3, Z + 0.5);
  k.flat(
    14.6,
    5.4,
    k.mat(0xffffff, {
      map: k.tex(1024, 380, (x, w, h) => {
        x.fillStyle = '#23513f';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) {
          x.fillStyle = 'rgba(255,255,255,.025)';
          x.fillRect(Math.random() * w, Math.random() * h, 260, 24);
        }
        x.fillStyle = '#f4f1e4';
        x.font = '62px ' + FONT;
        x.fillText('Poker Kupang', 44, 84);
        x.strokeStyle = '#f0b93a';
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(44, 102);
        x.lineTo(400, 98);
        x.stroke();
        x.font = '36px ' + FONT;
        ['5 + 3 + 1 + 0 = 9', '4 x 13 = 52', '3 < K < A < 2'].forEach((t, i) =>
          x.fillText(t, 48, 168 + i * 60)
        );
        x.font = '118px ' + FONT;
        [
          ['♦', '#ff8f7f'],
          ['♣', '#f4f1e4'],
          ['♥', '#ff8f7f'],
          ['♠', '#f4f1e4']
        ].forEach(([s, c], i) => {
          x.fillStyle = c;
          x.fillText(s + '\uFE0E', 560 + i * 108, 236);
        });
      })
    }),
    0,
    5.4,
    Z + 0.37
  );
  [-4, -3.4, 2.2].forEach((x, i) =>
    k.box(0.5, 0.1, 0.1, [0xffffff, 0xffe28a, 0xf6b0b0][i], x, 2.46, Z + 0.6)
  );
}

// jam dinding
function addClock(k, Z) {
  const clock = k.pole(0.85, 0.16, 0x24345f, -10.6, 7.6, Z + 0.15);
  clock.rotation.x = PI / 2;
  k.add(new THREE.CircleGeometry(0.72, 28), k.glow(0xffffff), -10.6, 7.6, Z + 0.25);
  const hand = (l, a) => {
    const g = k.group(-10.6, 7.6, Z + 0.28);
    g.rotation.z = a;
    k.box(0.07, l, 0.03, 0x20150f, 0, l / 2, 0, g);
  };
  hand(0.55, -0.5);
  hand(0.38, 1.9);
}

// bendera dan lemari buku
function addFlagAndShelf(k, Z) {
  const flag = k.group(10.9, FLOOR, Z + 1.3);
  k.pole(0.08, 8.5, 0xe2a72e, 0, 4.25, 0, flag);
  k.ball(0.18, 0xe2a72e, 0, 8.6, 0, flag);
  k.box(2.7, 0.85, 0.06, 0xd0202c, 1.4, 7.9, 0, flag);
  k.box(2.7, 0.85, 0.06, 0xffffff, 1.4, 7.05, 0, flag);
  k.pole(0.6, 0.25, 0x5b3520, 0, 0.12, 0, flag);
  const shelf = k.group(-13.2, FLOOR, Z + 1.1);
  k.box(4.4, 5, 1.3, 0xa56a3a, 0, 2.5, 0, shelf);
  for (let r = 0; r < 3; r++) {
    k.box(4, 1.3, 0.1, 0x6f4322, 0, 0.95 + r * 1.55, 0.63, shelf);
    for (let i = 0; i < 11; i++) {
      const h = 0.8 + ((i * 7 + r * 3) % 4) * 0.11;
      k.box(
        0.27,
        h,
        0.5,
        [0xb3202c, 0x24345f, 0xe2a72e, 0x0f7c86, 0xf3e6cc][(i * 3 + r) % 5],
        -1.75 + i * 0.35,
        0.32 + r * 1.55 + h / 2,
        0.5,
        shelf
      );
    }
  }
}

// bangku murid di kiri dan kanan
function addDesks(k) {
  const desk = (x, z, ry) => {
    const g = k.group(x, FLOOR, z, ry);
    const w = 0xc08650;
    const d = 0x8c5a30;
    k.box(3.6, 0.18, 1.6, w, 0, 2.3, 0, g);
    k.box(3.4, 0.7, 0.1, d, 0, 1.9, 0.7, g);
    for (const a of [-1.6, 1.6]) {
      for (const b of [-0.6, 0.6]) {
        k.box(0.16, 2.3, 0.16, d, a, 1.15, b, g);
      }
    }
    k.box(3, 0.14, 0.9, w, 0, 1.35, -1.7, g);
    k.box(3, 0.8, 0.12, w, 0, 2.3, -2.15, g);
    for (const a of [-1.35, 1.35]) {
      k.box(0.14, 2.7, 0.14, d, a, 1.35, -2.15, g);
      k.box(0.14, 1.35, 0.14, d, a, 0.67, -1.35, g);
    }
    k.box(0.8, 0.12, 1, [0xb3202c, 0x0f7c86, 0xe2a72e][Math.abs((x * 3) | 0) % 3], 0.6, 2.45, 0, g);
  };
  for (const [x, z] of [
    [-6.4, -11.2],
    [6.2, -11.2],
    [-12.6, -6.6],
    [12.6, -6.6],
    [-13, -0.5],
    [13, -0.5]
  ]) {
    desk(x, z, PI + (x > 0 ? 0.06 : -0.05));
  }
}

// jendela
function addWindows(k, wall, low) {
  for (const s of [-1, 1]) {
    const X = s * 17;
    k.flat(46, 13, wall, X, 4.7, 7, (-s * PI) / 2);
    k.box(0.12, 4, 46, low, X - s * 0.06, 0.3, 7);
    for (const z of [-9.5, -2.5, 4.5]) {
      k.box(0.3, 4.8, 5.2, 0xffffff, X - s * 0.1, 5.7, z);
      k.flat(4.7, 4.3, k.glow(0xffc888, {}, 2.6), X - s * 0.28, 5.7, z, (-s * PI) / 2);
      k.box(0.36, 4.4, 0.18, 0xffffff, X - s * 0.16, 5.7, z);
      k.box(0.36, 0.18, 4.8, 0xffffff, X - s * 0.16, 5.7, z);
    }
  }
  for (const x of [-7, 7]) {
    for (const z of [-6, 5]) {
      k.box(0.7, 0.12, 5, k.glow(0xfff0d8, {}, 4), x, 10.9, z);
    }
  }
}

export function buildSchool(k) {
  // ruang kelas
  k.sky({
    zenith: [0x3a66a0, 0.8],
    middle: [0xc0b8b8, 0.95],
    horizon: [0xffc080, 1.2],
    halo: [0xffb060, 0.8],
    cloudLit: [0xffdcb4, 1.4],
    cloudDark: [0x80839a, 0.8],
    sun: [-60, 30, 10]
  });
  const floor = k.ground(
    34,
    46,
    k.mat(
      0xffffff,
      { map: k.tex(512, 512, tiles('#b8a27c', '#a38d68', '#5f4f39'), [4.5, 6]) },
      { bump: 0.1, tint: 0.1, mirror: 0.45, blur: 2 },
      1.4
    ),
    FLOOR,
    7
  );
  k.ceiling(34, 46, k.mat(0xf7f2e6), 11, 7);
  // tembok sekolah: atas krem, bawah hijau
  const Z = -14.5;
  const plaster = { scale: [0.13, 0.13, 0.13], bump: 0.25, tint: 0.28 };
  const wall = k.mat(0xd9c8a4, { roughness: 0.95 }, plaster);
  const low = k.mat(0x3f7d6b, { roughness: 0.5 }, plaster);
  k.flat(34, 13, wall, 0, 4.7, Z);
  k.box(34, 4, 0.12, low, 0, 0.3, Z + 0.06);
  k.box(34, 0.16, 0.2, 0x3d7a69, 0, 2.35, Z + 0.1);
  k.corner(34, 0, Z + 0.13);
  for (const s of [-1, 1]) {
    k.corner(46, s * 16.9, 7, (-s * PI) / 2);
  }
  addBlackboard(k, Z);
  addClock(k, Z);
  addFlagAndShelf(k, Z);
  addDesks(k);
  addWindows(k, wall, low);
  return {
    moving: [floor],
    mirror: { mesh: floor, y: FLOOR },
    light: {
      sun: [0xffb56e, 4.4, [-14, 12, 5]],
      fill: [0xffe6c8, 0.8],
      around: [0xd8cdb8, 0xe0bf92, 0x7a684c],
      ambient: 0.72,
      haze: [0xd8b88c, 0.003],
      exposure: 0.95
    }
  };
}
