// Arena teras rumah di siang hari.
import * as THREE from 'three';
import { ikatBand } from '../canvas.js';
import { FLOOR, PI, GRASS, tiles } from './materials.js';

// teras rumah di siang hari
function addGardenFloor(k) {
  k.sky(
    [
      [0, '#3f9ed6'],
      [0.7, '#a9dcec'],
      [1, '#eef8ee']
    ],
    [0xffffff, 0.85]
  );
  k.hills([
    [-70, 60, 17, 0x7fae8c],
    [72, 60, 20, 0x74a684]
  ]);
  k.ground(300, 200, k.mat(0x86ab58, {}, GRASS), -2.6, -40);
  k.box(28, 0.9, 30, 0xd8cbb4, 0, FLOOR - 0.47, 3.5);
  const floor = k.ground(
    28,
    30,
    k.mat(
      0xffffff,
      { map: k.tex(512, 512, tiles('#c8643f', '#d9774e', '#a34e30'), [3.5, 3.75]) },
      { bump: 0.12, tint: 0.16, mirror: 0.42, blur: 1.8 },
      1.8
    ),
    FLOOR + 0.01,
    3.5
  );
  return floor;
}

// tembok rumah dan langit-langit
function addHouseWall(k) {
  const Z = -11.4;
  const wall = 0xf7e3b4;
  k.box(28, 12, 0.4, wall, 0, 4.3, Z);
  k.box(28.1, 1.2, 0.5, 0xa34e30, 0, FLOOR + 0.6, Z + 0.03);
  k.ceiling(30, 24, k.mat(0xfff8e8), 10, 0.5);
  const eaves = k.box(29, 0.7, 0.4, 0x8c4a2a, 0, 9.7, 11.5);
  eaves.castShadow = false;
  k.corner(28, 0, Z + 0.32);
  return { Z, eaves };
}

// pintu dan jendela krepyak
function addDoorAndWindows(k, Z) {
  const frame = 0xffffff;
  const leaf = 0x1f7d7a;
  const slats = (w, h, x, y, z) => {
    k.box(w, h, 0.16, leaf, x, y, z);
    for (let i = 0; i < h / 0.42 - 1; i++) {
      k.box(w - 0.3, 0.12, 0.1, 0x2f9c96, x, y - h / 2 + 0.4 + i * 0.42, z + 0.1);
    }
  };
  k.box(5.2, 8.2, 0.3, frame, 5.6, FLOOR + 4.1, Z + 0.2);
  for (const s of [-1, 1]) {
    slats(2.2, 7.6, 5.6 + s * 1.15, FLOOR + 3.85, Z + 0.4);
    k.ball(0.13, 0xe2a72e, 5.6 + s * 0.25, FLOOR + 3.6, Z + 0.6);
  }
  for (const x of [-6.2, 11.8]) {
    k.box(5, 5.2, 0.3, frame, x, 4, Z + 0.2);
    for (const s of [-1, 1]) {
      slats(2.1, 4.6, x + s * 1.1, 4, Z + 0.4);
    }
    k.box(5.5, 0.28, 0.9, frame, x, 1.3, Z + 0.5);
  }
  const mat_ = k.box(
    4.6,
    0.08,
    2,
    k.mat(0xffffff, {
      map: k.tex(256, 110, (x) =>
        ikatBand(x, 0, 0, 256, 110, ['#1d2740', '#fffaf0', '#b3202c'], 64)
      )
    }),
    5.6,
    FLOOR + 0.06,
    Z + 1.8
  );
  mat_.castShadow = false;
}

// tenun bingkai
function addWallWeaving(k, Z) {
  k.box(3, 3.6, 0.15, 0x5b3520, 0, 5, Z + 0.3);
  k.flat(
    2.6,
    3.2,
    k.mat(0xffffff, {
      map: k.tex(208, 256, (x) => {
        for (let i = 0; i < 4; i++) {
          ikatBand(
            x,
            0,
            i * 64,
            208,
            64,
            i % 2 ? ['#1d2740', '#fffaf0', '#0f7c86'] : ['#b3202c', '#e2a72e', '#1d2740'],
            64
          );
        }
      })
    }),
    0,
    5,
    Z + 0.4
  );
}

// kursi rotan dan meja kecil
function addRattanSeats(k) {
  const chair = (x, z, ry) => {
    const g = k.group(x, FLOOR, z, ry);
    const c = 0xc98d47;
    k.pole(1.25, 0.3, c, 0, 1.5, 0, g);
    k.pole(1.12, 0.3, 0xb3202c, 0, 1.72, 0, g);
    for (const a of [0.8, 2.35, 3.9, 5.5]) {
      k.pole(0.1, 1.5, c, Math.cos(a), 0.75, Math.sin(a), g);
    }
    const b = k.add(
      new THREE.CylinderGeometry(1.4, 1.25, 1.9, 20, 1, true, PI * 0.5, PI),
      k.mat(0xd9a35c, { side: 2 }),
      0,
      2.5,
      0,
      g
    );
    b.rotation.y = 0;
    const r = k.add(new THREE.TorusGeometry(1.4, 0.1, 8, 20, PI), k.mat(c), 0, 3.45, 0, g);
    r.rotation.set(-PI / 2, 0, 0);
  };
  chair(-10.6, -7.6, 0.9);
  chair(11, -8, -0.6);
  k.pole(0.85, 0.14, 0x8c5a30, -7.4, FLOOR + 1.5, -9.4);
  k.pole(0.12, 1.5, 0x8c5a30, -7.4, FLOOR + 0.75, -9.4);
  k.pole(0.2, 0.45, 0xffffff, -7.4, FLOOR + 1.8, -9.4);
}

// sangkar burung
function addBirdCage(k) {
  const cage = k.group(-2.9, 7.2, -8.6);
  k.pole(0.03, 2, 0x5b3520, 0, 1.9, 0, cage);
  k.pole(0.95, 0.12, 0x8c5a30, 0, -1, 0, cage);
  for (let i = 0; i < 14; i++) {
    k.pole(
      0.03,
      1.6,
      0xc98d47,
      Math.cos((i * PI) / 7) * 0.88,
      -0.2,
      Math.sin((i * PI) / 7) * 0.88,
      cage
    );
  }
  k.add(
    new THREE.SphereGeometry(0.9, 14, 8, 0, 7, 0, PI / 2),
    k.mat(0xc98d47, { wireframe: true }),
    0,
    0.6,
    0,
    cage
  );
  const bird = k.group(0, 0, 0);
  cage.add(bird);
  k.ball(0.26, 0xf0b93a, 0, -0.35, 0, bird).scale.x = 1.4;
  k.ball(0.17, 0xf0b93a, 0.3, -0.05, 0, bird);
  k.add(new THREE.ConeGeometry(0.06, 0.16, 6), k.mat(0xd0502a), 0.5, -0.05, 0, bird).rotation.z =
    -PI / 2;
  return { cage, bird };
}

// sandal dan pot tanaman
function addSandalsAndPots(k, Z) {
  for (const x of [3.1, 3.6]) {
    k.box(0.34, 0.1, 0.85, 0xb3202c, x, FLOOR + 0.06, Z + 3.2);
  }
  k.pot(-12.4, -4.2, 0x0f7c86, 0x3f8a45, 1.15);
  k.pot(-3, -10, 0xe08a3a, 0x5a9a3a, 0.95);
  k.pot(1.9, -10.1, 0xfffaf0, 0x3f8a45, 0.8);
  k.pot(12.6, -4, 0xb3202c, 0x5a9a3a, 1.2);
  k.pot(9, -10, 0x24345f, 0x3f8a45, 0.85);
}

// pagar samping dan halaman
function addFenceAndGarden(k) {
  for (const s of [-1, 1]) {
    k.box(0.4, 0.3, 26, 0xffffff, s * 13.7, FLOOR + 2.7, 2);
    for (let i = 0; i < 14; i++) {
      k.pole(0.17, 2.6, 0xffffff, s * 13.7, FLOOR + 1.3, -10 + i * 1.9);
    }
    k.box(0.7, 11.7, 0.7, 0xffffff, s * 13.7, 4.1, 8);
  }
  k.palms(
    [
      [-24, -16, 15, 0.06],
      [-31, -8, 12, -0.08],
      [25, -15, 14, -0.05],
      [33, -20, 16, 0.08]
    ],
    -2.6,
    1.15
  );
  k.banana(-20, -8, -2.6, 1.7);
  k.banana(20.5, -9, -2.6, 1.6);
  for (const [x, z, c] of [
    [-18, -2, 0xd6417f],
    [18.4, -3, 0xe0662b]
  ]) {
    for (let i = 0; i < 9; i++) {
      k.ball(
        1.1,
        0x4d8a3c,
        x + Math.cos(i * 2.4) * 1.4,
        -1.6 + (i % 3) * 0.9,
        z + Math.sin(i * 2.4) * 1.4
      );
      for (let j = 0; j < 3; j++) {
        k.ball(
          0.28,
          c,
          x + Math.cos(i * 2.4 + j) * 2.3,
          -0.9 + ((i + j) % 4) * 0.7,
          z + Math.sin(i * 2.4 + j) * 2.3
        );
      }
    }
  }
}

export function buildTerrace(k) {
  const floor = addGardenFloor(k);
  const { Z, eaves } = addHouseWall(k);
  addDoorAndWindows(k, Z);
  addWallWeaving(k, Z);
  addRattanSeats(k);
  const { cage, bird } = addBirdCage(k);
  addSandalsAndPots(k, Z);
  addFenceAndGarden(k);
  return {
    moving: [floor, eaves, cage],
    mirror: { mesh: floor, y: FLOOR + 0.01 },
    roof: eaves,
    light: [0xf4fbff, 0xb9835a, 2.4, 0xfff0cc, 2.2, [-9, 16, 7]],
    update: (t) => {
      cage.rotation.z = Math.sin(t * 1.1) * 0.04;
      bird.position.y = Math.abs(Math.sin(t * 2.3)) > 0.96 ? 0.16 : 0;
      bird.rotation.y = Math.sin(t * 0.6) > 0 ? 0 : PI;
    }
  };
}
