// Arena pinggir pantai saat matahari terbenam.
import * as THREE from 'three';
import { water } from '../gfx.js';
import { PI, GRAIN, planks } from './materials.js';

// perahu layar di laut
function addBoat(k) {
  const boat = k.group(-13, -1.7, -44);
  k.add(
    new THREE.SphereGeometry(1, 16, 8, 0, 7, PI / 2, PI / 2),
    k.mat(0x7d1420, { side: 2 }),
    0,
    0.7,
    0,
    boat
  ).scale.set(3.6, 1.1, 0.9);
  k.pole(0.07, 6, 0x5b3520, 0, 3.4, 0, boat);
  const tri = (a, c) =>
    k.add(
      new THREE.ShapeGeometry(new THREE.Shape(a.map((p) => new THREE.Vector2(...p)))),
      k.glow(c, { side: 2 }),
      0,
      0,
      0,
      boat
    );
  tri(
    [
      [0.15, 1.4],
      [3.1, 1.5],
      [0.15, 6.3]
    ],
    0xfff3dc
  );
  tri(
    [
      [-0.15, 1.5],
      [-2, 1.6],
      [-0.15, 5.4]
    ],
    0xe2a72e
  );
  return boat;
}

// lantai kayu bundar, pohon lontar, dan tiang lampu
function addDeck(k) {
  k.add(
    new THREE.CylinderGeometry(12.5, 12.5, 0.5, 64),
    [
      k.mat(0x6b3d24),
      k.mat(
        0xffffff,
        { map: k.tex(1024, 1024, planks(['#b9794a', '#ad6d40', '#c08352', '#a8683c'], '#7a4727')) },
        GRAIN,
        1.6
      ),
      k.mat(0x6b3d24)
    ],
    0,
    -1.95,
    0
  );
  k.palms(
    [
      [-15, -11, 13, 0.07],
      [-20, -7, 10, 0.12],
      [-11, -16, 10, -0.05],
      [16, -12, 14, -0.08],
      [21, -9, 10.5, -0.13],
      [12.5, -16.5, 9, 0.06]
    ],
    -2.1
  );
  const posts = [
    [-9.5, 6, -6.5],
    [-3.8, 6, -10.6],
    [3.8, 6, -10.6],
    [9.5, 6, -6.5]
  ];
  for (const [x, , z] of posts) {
    k.pole(0.12, 8, 0x5b3520, x, 2.1, z);
  }
  k.lamps(posts);
}

export function buildBeach(k) {
  k.sky(
    [
      [0, '#2f8fa3'],
      [0.5, '#7cc0b8'],
      [0.78, '#ffd38a'],
      [0.93, '#ff9a5c'],
      [1, '#f7704a']
    ],
    [0xffe3c0, 0.6]
  );
  k.add(new THREE.CircleGeometry(9, 48), k.glow(0xfff1c4), 14, 8, -135);
  const sea = k.ground(300, 130, water(), -2.2, -79);
  k.ground(
    300,
    60,
    k.mat(0xf0cf95, {}, { scale: [0.22, 0.22, 0.42], bump: 0.55, tint: 0.16 }),
    -2.1,
    11
  );
  const foam = k.ground(300, 1, k.glow(0xfff6e4, { transparent: true, opacity: 0.85 }), -2.05, -19);
  k.hills([
    [-62, 40, 9, 0x3f7f86],
    [-28, 26, 5, 0x5a9594],
    [62, 48, 11, 0x3a767f]
  ]);
  const boat = addBoat(k);
  addDeck(k);
  return {
    light: [0xfff0dc, 0x9a6a58, 2.1, 0xffd9a0, 2.3, [-9, 15, -5]],
    moving: [sea, foam, boat],
    mirror: { mesh: sea, y: -2.2 },
    update: (t) => {
      foam.position.z = -19 + Math.sin(t * 0.7) * 0.5;
      boat.rotation.z = Math.sin(t * 0.9) * 0.05;
      boat.position.x = -13 + Math.sin(t * 0.05) * 5;
    }
  };
}
