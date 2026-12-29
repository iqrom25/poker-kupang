// Membangun tokoh 3D setengah badan dari data avatar. Tokoh menghadap +z, kepala berjari-jari sekitar 0,62.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from '../avatar/avatar.js';
import { mat, flatMat, lathe, ball } from './person/materials.js';
import { addOutfit } from './person/outfits.js';
import { addHeadgear } from './person/headgear.js';
import { addFace } from './person/faces.js';

// badan, tangan, leher
function addTorso({ outfit, skin, shirt, accent, body, both }) {
  body(
    lathe([
      [0, -0.9],
      [1.05, -0.9],
      [1.1, 0.1],
      [1.02, 0.8],
      [0.82, 1.35],
      [0.4, 1.68],
      [0, 1.72]
    ]),
    mat(shirt)
  ).scale.z = 0.72;
  body(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 12), mat(skin), 0, 1.8, 0);
  both((s) => {
    const a = body(new THREE.CapsuleGeometry(0.2, 0.95, 4, 10), mat(shirt), s * 0.98, 0.72, 0.5);
    a.rotation.set(-1.05, 0, s * 0.32);
    body(
      ball(0.23, 12, 10),
      mat(outfit === 2 || outfit === 6 ? accent : skin),
      s * 0.72,
      0.98,
      1.12
    );
  });
}

export function buildPerson(avatar) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar);
  const skin = SKINS[sk][1];
  const shirt = COLORS[sh][1];
  const accent = COLORS[ac][1];
  const g = new THREE.Group();
  const head = new THREE.Group();
  head.position.y = 2.4;
  g.add(head);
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

  const parts = { headgear, face, outfit, skin, shirt, accent, dark, head, put, body, both };

  addTorso(parts);
  addOutfit(parts);

  // kepala
  put(ball(0.62, 24, 18), mat(skin)).scale.set(0.95, 1.06, 0.95);
  if (![5, 9, 11, 12, 15].includes(headgear)) {
    both((s) => put(ball(0.13, 10, 8), mat(skin), s * 0.6, 0, 0));
  }
  addHeadgear(parts);

  addFace(parts);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.material.transparent;
    }
  });
  return g;
}

export const disposePerson = (g) => g.traverse((o) => o.geometry?.dispose()); // bahan dipakai bersama, jadi hanya bentuknya yang dibuang
