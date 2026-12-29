// Arena pinggir pantai saat matahari terbenam.
import * as THREE from 'three';
import { water } from '../water.js';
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
      k.mat(c, { side: 2 }),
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
        { map: k.tex(1024, 1024, planks(['#8a6146', '#7d553b', '#96694a', '#755037'], '#2a160c')) },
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
  const sun = [30, 13, -135];
  k.sky({
    zenith: [0x24427a, 0.55],
    middle: [0xd08a86, 0.8],
    horizon: [0xff9a4e, 1.25],
    halo: [0xff8a3c, 1.1],
    cloudLit: [0xffb583, 1.5],
    cloudDark: [0x5b4a6e, 0.62],
    sun,
    cover: 0.45,
    discSize: 0.9991
  });
  const sea = k.ground(300, 130, water({ sun }), -2.2, -79);
  k.ground(
    300,
    60,
    k.mat(0xcfa877, { roughness: 0.95 }, { scale: [0.16, 0.22, 0.3], bump: 0.9, tint: 0.4 }),
    -2.1,
    11
  );
  k.hills([
    [-62, 40, 9, 0x8d5a62],
    [-28, 26, 5, 0xa86a62],
    [62, 48, 11, 0x7d5262]
  ]);
  const boat = addBoat(k);
  addDeck(k);
  return {
    light: {
      sun: [0xffa25a, 5, [13, 11, -11]],
      fill: [0xffd6b8, 1.5],
      around: [0x5a6fa0, 0xf0a070, 0x6b4a36],
      ambient: 0.85,
      haze: [0xe39a6c, 0.0045],
      exposure: 1.05
    },
    moving: [sea, boat],
    mirror: { mesh: sea, y: -2.2 },
    update: (t) => {
      boat.rotation.z = Math.sin(t * 0.9) * 0.05;
      boat.position.x = -13 + Math.sin(t * 0.05) * 5;
    }
  };
}
