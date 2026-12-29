// Membangun tokoh 3D setengah badan dari data avatar. Tokoh menghadap +z, kepala berjari-jari sekitar 0,62 sebelum HEAD_SIZE.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from '../avatar/avatar.js';
import { mergeStill } from './merge-still.js';
import { flatMat, skinMat, ball, PI } from './person/materials.js';
import { manShape, womanShape } from './person/head-shape.js';
import { addTorso } from './person/torso.js';
import { addLegs } from './person/legs.js';
import { addOutfit } from './person/outfits.js';
import { addHeadgear } from './person/headgear.js';
import { addFace } from './person/faces.js';

export const HEAD_Y = 2.5;
const HEAD_SIZE = [0.77, 0.86, 0.88]; // kepala manusia lebih sempit daripada panjangnya

// Avatar tidak menyimpan jenis kelamin. Rambut panjang, bula molik, dan mahkota memakai wajah perempuan, kecuali yang berjanggut atau berkumis.
const isWoman = (headgear, face) => [1, 3, 10].includes(headgear) && ![5, 7].includes(face);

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

// seat = cara duduknya, lihat person/legs.js. Tanpa seat, kakinya tidak dibuat.
export function buildPerson(avatar, seat = null) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar);
  const skin = SKINS[sk][1];
  const shirt = COLORS[sh][1];
  const accent = COLORS[ac][1];
  const woman = isWoman(headgear, face);
  const shape = woman ? womanShape : manShape;
  const g = new THREE.Group();
  const trunk = new THREE.Group();
  g.add(trunk);
  const head = new THREE.Group();
  g.userData.head = head;
  const put = (geo, m, x = 0, y = 0, z = 0, p = head) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const body = (geo, m, x, y, z) => put(geo, m, x, y, z, trunk);
  const both = (f) => [-1, 1].forEach(f);
  const dark = flatMat(0x160d08);

  const parts = {
    g: trunk,
    seat,
    woman,
    shape,
    headgear,
    face,
    outfit,
    skin,
    shirt,
    accent,
    dark,
    head,
    put,
    body,
    both
  };

  addTorso(parts);
  addOutfit(parts);
  if (seat) {
    addLegs(parts, seat);
  }

  // kepala; telinga tidak dibuat kalau tertutup helm atau rambut
  put(shape.geometry(), skinMat(skin, shape.skinTone()));
  if (![5, 9, 11, 12, 15].includes(headgear) && !(woman && headgear !== 3)) {
    addEars(parts);
  }
  addHeadgear(parts);

  addFace(parts);
  // Bagian yang bahannya sama disatukan, supaya HP tidak menggambar puluhan benda kecil untuk tiap tokoh.
  mergeStill(trunk, []);
  mergeStill(head, head.userData.lids ?? []);
  trunk.matrixAutoUpdate = head.matrixAutoUpdate = true;
  if (woman) {
    trunk.scale.set(0.87, 1, 0.94); // bahu dan leher lebih ramping
  }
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
