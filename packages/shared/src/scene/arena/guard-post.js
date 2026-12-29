// Arena pos ronda pada malam hari.
import * as THREE from 'three';
import { ikatBand } from '../canvas.js';
import { FLOOR, PI, FONT, GRAIN, GRASS } from './materials.js';

// malam di pos ronda
function addNightField(k) {
  k.sky({
    zenith: [0x0c1a44, 0.32],
    middle: [0x2a3f7c, 0.42],
    horizon: [0xc06a50, 0.5],
    halo: [0x9fb4e8, 0.2],
    cloudLit: [0x8f9cc8, 0.5],
    cloudDark: [0x1c2444, 0.35],
    disc: [0xfff2d2],
    sun: [26, 27, -115],
    cover: 0.5,
    stars: 1.6,
    discSize: 0.9991,
    discPower: 6
  });
  k.hills([
    [-55, 50, 13, 0x1b2140],
    [40, 60, 16, 0x161b36]
  ]);
  k.ground(300, 220, k.mat(0x33472f, { roughness: 1 }, GRASS), -3.3, -60);
  k.ground(
    300,
    9,
    k.mat(0x3c3e46, { roughness: 0.6 }, { scale: [0.8, 0.8, 0.8], bump: 0.4, tint: 0.18 }),
    -3.27,
    -25
  );
  for (let i = -6; i < 7; i++) {
    const l = k.flat(3.4, 0.35, k.mat(0xd9d6c4), i * 8, -3.24, -25);
    l.rotation.x = -PI / 2;
  }
}

// panggung bambu dan tikar
function addStageFloor(k) {
  const bamboo = k.tex(
    512,
    512,
    (x, w, h) => {
      for (let i = 0; i < 20; i++) {
        x.fillStyle = ['#a98546', '#9c7a3e', '#b59050', '#8f6d36'][(i * 7) % 4];
        x.fillRect(0, (i * h) / 20, w, h / 20);
        x.fillStyle = 'rgba(70,40,10,.5)';
        x.fillRect(0, (i * h) / 20, w, 3);
        x.fillStyle = 'rgba(90,55,15,.55)';
        x.fillRect((i * 173) % w, (i * h) / 20, 5, h / 20);
        x.fillRect((i * 173 + 260) % w, (i * h) / 20, 5, h / 20);
      }
    },
    [2, 2]
  );
  const floor = k.box(
    23,
    0.4,
    24,
    k.mat(0xffffff, { map: bamboo }, { ...GRAIN, mirror: 0.38, blur: 2 }, 1.8),
    0,
    FLOOR - 0.2,
    1
  );
  k.corner(22, 0, -10.66);
  for (const s of [-1, 1]) {
    k.corner(14, s * 10.96, -3.8, (-s * PI) / 2);
  }
  k.box(23.2, 1.3, 0.3, 0x7a5228, 0, FLOOR - 0.95, -11);
  k.ground(
    15.5,
    15.5,
    k.mat(0xffffff, {
      map: k.tex(512, 512, (x, w) => {
        x.fillStyle = '#d9b878';
        x.fillRect(0, 0, w, w);
        for (let i = 0; i < 64; i++) {
          x.fillStyle = i % 2 ? 'rgba(120,80,30,.22)' : 'rgba(255,240,200,.18)';
          x.fillRect(0, i * 8, w, 4);
        }
        for (const [m, a, b, c] of [
          [14, '#e2a72e', '#7d1420', '#fffaf0'],
          [70, '#0f7c86', '#fffaf0', '#e2a72e']
        ]) {
          for (let r = 0; r < 4; r++) {
            x.save();
            x.translate(w / 2, w / 2);
            x.rotate((r * PI) / 2);
            ikatBand(x, -w / 2 + m, -w / 2 + m, w - m * 2, 40, [a, b, c], 40);
            x.restore();
          }
        }
      })
    }),
    FLOOR + 0.02,
    0
  );
  return floor;
}

// tiang, dinding setengah, dan atap
function addHalfWalls(k) {
  const wood = 0x8a5d30;
  for (const x of [-11, 11]) {
    k.pole(0.28, 11, wood, x, 3.5, -10.6);
    k.pole(0.28, 11, wood, x, 3.5, 11.5);
  }
  const weave = k.tex(
    256,
    256,
    (x, w) => {
      x.fillStyle = '#b98d4c';
      x.fillRect(0, 0, w, w);
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          x.fillStyle = (i + j) % 2 ? '#d9b36c' : '#a67a3b';
          x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
          x.fillStyle = 'rgba(60,35,10,.35)';
          for (let q = 1; q < 4; q++) {
            if ((i + j) % 2) {
              x.fillRect(i * 32 + 2, j * 32 + q * 8, 28, 1.5);
            } else {
              x.fillRect(i * 32 + q * 8, j * 32 + 2, 1.5, 28);
            }
          }
        }
      }
    },
    [9, 1.6]
  );
  k.box(22, 4, 0.25, k.mat(0xffffff, { map: weave }, {}, 1.5), 0, 0.3, -10.8);
  k.box(22.6, 0.3, 0.5, wood, 0, 2.35, -10.8);
  for (const s of [-1, 1]) {
    k.box(0.25, 2.6, 14, k.mat(0xffffff, { map: weave }, {}, 1.5), s * 11.1, -0.4, -3.8);
    k.box(0.5, 0.25, 14, wood, s * 11.1, 0.95, -3.8);
  }
  k.box(22.6, 0.4, 0.4, wood, 0, 8.7, -10.6);
  const roof = k.ceiling(27, 27, k.mat(0x9a6a3c, {}), 9.4, 0);
  roof.rotation.x = PI / 2;
  const rafters = k.group(0, 9.2, 0);
  for (let i = -5; i < 6; i++) {
    k.box(0.22, 0.22, 26, 0x6b4522, i * 2.4, 0, 0, rafters).castShadow = false;
  }
  return rafters;
}

// papan nama
function addSign(k) {
  k.box(9.6, 1.9, 0.2, 0x24345f, 0, 7.3, -10.5);
  k.flat(9.3, 1.65, k.glow(0xffffff, {}).clone(), 0, 7.3, -10.37).material.map = k.tex(
    720,
    128,
    (x, w, h) => {
      x.fillStyle = '#24345f';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f0b93a';
      x.lineWidth = 6;
      x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#fff6e6';
      x.font = '74px ' + FONT;
      x.textAlign = 'center';
      x.fillText('POS RONDA', w / 2, 90);
    }
  );
}

// kentongan
function addDrum(k) {
  const slitDrum = k.group(-7.4, 6.6, -9.9);
  k.pole(0.04, 2.2, 0x3a2412, 0, 1, 0, slitDrum);
  k.pole(0.55, 3.2, 0xa5672f, 0, -1.6, 0, slitDrum);
  k.box(0.18, 2, 0.2, 0x2b1708, 0, -1.6, 0.5, slitDrum);
  const drumStick = k.pole(0.12, 1.8, 0xd9b36c, 0.95, -1.2, 0.2, slitDrum);
  drumStick.rotation.z = -0.25;
}

// lampu, termos dan kopi, sarung
function addLampsAndTray(k) {
  for (const [x, z] of [
    [-4.6, -7.6],
    [5.4, -7.6]
  ]) {
    k.pole(0.03, 1.8, 0x20150f, x, 8.5, z);
    k.ball(0.3, k.glow(0xffc46a, {}, 14), x, 7.4, z);
    k.add(
      new THREE.ConeGeometry(0.95, 0.55, 20, 1, true),
      k.mat(0x2f6b52, { side: 2 }),
      x,
      7.85,
      z
    );
    k.ball(
      0.75,
      k.glow(0xffb050, { transparent: true, opacity: 0.12, depthWrite: false }, 2),
      x,
      7.4,
      z
    );
  }
  const tray = k.group(-9, FLOOR, -8.2);
  k.box(2.8, 0.7, 1.8, 0x8a5d30, 0, 0.35, 0, tray);
  k.pole(0.48, 1.7, 0xb3202c, -0.7, 1.55, 0, tray);
  k.pole(0.36, 0.4, 0xe8e3d8, -0.7, 2.55, 0, tray);
  for (const [a, b] of [
    [0.35, 0.3],
    [0.95, -0.3]
  ]) {
    k.pole(0.24, 0.55, 0xdfeff0, a, 0.98, b, tray);
    k.pole(0.2, 0.4, 0x3a1d0c, a, 1.08, b, tray);
  }
  const sar = k.tex(256, 256, (x, w) => {
    x.fillStyle = '#24345f';
    x.fillRect(0, 0, w, w);
    for (let i = 0; i < 6; i++) {
      x.fillStyle = 'rgba(226,167,46,.75)';
      x.fillRect(i * 44, 0, 8, w);
      x.fillRect(0, i * 44, w, 8);
      x.fillStyle = 'rgba(179,32,44,.8)';
      x.fillRect(i * 44 + 16, 0, 14, w);
      x.fillRect(0, i * 44 + 16, w, 14);
    }
  });
  k.box(3.4, 2.6, 0.5, k.mat(0xffffff, { map: sar }), 7.6, 1.35, -10.75);
}

// rumah tetangga, pohon pisang, motor
function addNeighbourhood(k) {
  const house = (x, z, c, lit) => {
    const g = k.group(x, -3.3, z);
    k.box(13, 7, 8, c, 0, 3.5, 0, g);
    const r = k.add(new THREE.ConeGeometry(10.6, 4.4, 4), k.mat(0x6b2f2a), 0, 9.2, 0, g);
    r.rotation.y = PI / 4;
    r.scale.z = 0.75;
    k.box(2, 4.6, 0.1, 0x3a2a24, 0, 2.3, 4.05, g);
    lit.forEach((a) => {
      k.box(2.7, 2.3, 0.1, 0x2a2430, a, 4, 4.03, g);
      k.box(2.3, 1.9, 0.1, k.glow(0xffa84a, {}, 3), a, 4, 4.08, g);
    });
  };
  house(-21, -38, 0x6c7894, [-4, 4]);
  house(1, -42, 0x857a86, [4]);
  house(23, -38, 0x62808a, [-4]);
  k.banana(-15.5, -13, -3.3, 1.5, 0x3f7a45);
  k.banana(16, -14.5, -3.3, 1.7, 0x3a7040);
  k.banana(-23, -17, -3.3, 1.4, 0x3a7040);
  const lampPost = k.group(12, -3.3, -19.5);
  k.pole(0.16, 12, 0x3b4256, 0, 6, 0, lampPost);
  k.box(2.4, 0.16, 0.16, 0x3b4256, -1.1, 12, 0, lampPost);
  k.ball(0.42, k.glow(0xffd08a, {}, 14), -2.2, 11.7, 0, lampPost);
  const pool = k.add(
    new THREE.CircleGeometry(5, 32),
    k.glow(0xffe29a, { transparent: true, opacity: 0.16, depthWrite: false }),
    9.8,
    -3.22,
    -19.5
  );
  pool.rotation.x = -PI / 2;
}

export function buildGuardPost(k) {
  addNightField(k);
  const floor = addStageFloor(k);
  const rafters = addHalfWalls(k);
  addSign(k);
  addDrum(k);
  addLampsAndTray(k);
  addNeighbourhood(k);
  const flies = Array.from({ length: 12 }, (_, i) =>
    k.ball(0.09, k.glow(0xd6ff5a, {}, 7), -16 + i * 2.9, 0, -14 - (i % 4) * 2)
  );
  return {
    moving: [floor, rafters, ...flies],
    mirror: { mesh: floor, y: FLOOR },
    onFloor: true,
    roof: rafters,
    light: {
      sun: [0xffb765, 3.5, [3, 14, 6]],
      fill: [0xffd8b0, 2.7, [0, 3.5, 12]], // rendah dan kuat, karena lampu di atas kepala tidak sampai ke muka
      around: [0x3a4f8c, 0x8a6c66, 0x8a5a34],
      ambient: 1.05,
      cards: 0.5, // cahaya pengisi yang kuat membuat kartu putih silau
      haze: [0x34406e, 0.009],
      exposure: 1
    },
    update: (t) =>
      flies.forEach((f, i) => {
        f.position.y = 1 + Math.sin(t * 0.8 + i * 2) * 1.6;
        f.position.x = -16 + i * 2.9 + Math.sin(t * 0.5 + i) * 1.5;
        f.scale.setScalar(0.6 + Math.abs(Math.sin(t * 2 + i * 1.3)) * 0.8);
      })
  };
}
