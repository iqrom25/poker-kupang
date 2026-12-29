// Membangun tokoh 3D setengah badan dari data avatar. Tokoh menghadap +z, kepala berjari-jari sekitar 0,62 sebelum HEAD_SIZE.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from '../avatar/avatar.js';
import { mergeStill } from './merge-still.js';
import { flatMat, skinMat, ball, PI } from './person/materials.js';
import { headShape, skinTone } from './person/head-shape.js';
import { addTorso } from './person/torso.js';
import { addOutfit } from './person/outfits.js';
import { addHeadgear } from './person/headgear.js';
import { addFace } from './person/faces.js';

export const HEAD_Y = 2.5;
const HEAD_SIZE = [0.77, 0.86, 0.88]; // kepala manusia lebih sempit daripada panjangnya

function addEars({ skin, put, both }) {
  both((s) => {
    const ear = put(ball(0.13, 14, 12), skinMat(skin), s * 0.585, 0, -0.02);
    ear.scale.set(0.36, 1.05, 0.72);
    ear.rotation.y = s * 0.35;
    const rim = put(
      new THREE.TorusGeometry(0.105, 0.026, 8, 20),
      skinMat(skin),
      s * 0.625,
      0.015,
      -0.03
    );
    rim.rotation.y = PI / 2 - s * 0.35;
    rim.scale.y = 1.25;
  });
}

export function buildPerson(avatar) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar);
  const skin = SKINS[sk][1];
  const shirt = COLORS[sh][1];
  const accent = COLORS[ac][1];
  const g = new THREE.Group();
  const head = new THREE.Group();
  g.userData.head = head;
  const put = (geo, m, x = 0, y = 0, z = 0, p = head) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const body = (geo, m, x, y, z) => put(geo, m, x, y, z, g);
  const both = (f) => [-1, 1].forEach(f);
  const dark = flatMat(0x160d08);

  const parts = { g, headgear, face, outfit, skin, shirt, accent, dark, head, put, body, both };

  addTorso(parts);
  addOutfit(parts);

  // kepala
  put(headShape(), skinMat(skin, skinTone()));
  if (![5, 9, 11, 12, 15].includes(headgear)) {
    addEars(parts);
  }
  addHeadgear(parts);

  addFace(parts);
  // Bagian yang bahannya sama disatukan, supaya HP tidak menggambar puluhan benda kecil untuk tiap tokoh.
  mergeStill(g, []);
  mergeStill(head, head.userData.lids ?? []);
  g.matrixAutoUpdate = head.matrixAutoUpdate = true;
  head.position.y = HEAD_Y;
  head.scale.set(...HEAD_SIZE);
  g.add(head);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.material.transparent;
    }
  });
  return g;
}

export const disposePerson = (g) => g.traverse((o) => o.geometry?.dispose()); // bahan dipakai bersama, jadi hanya bentuknya yang dibuang
