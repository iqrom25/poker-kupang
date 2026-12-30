// Membangun tokoh 3D dari data avatar: satu kerangka, bagian-bagian badan yang menekuk mengikutinya, dan benda kaku di kepala dan dada.
// Tokoh menghadap +z. Bentuk badannya dari tools/human.py, topi dan pakaian hiasannya dari folder person.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from '../avatar/avatar.js';
import { mergeStill } from './merge-still.js';
import { human, humanShape } from './human/human-data.js';
import {
  browMaterial,
  eyeMaterial,
  fabricMaterial,
  skinMaterial,
  strandMaterial
} from './human/human-materials.js';
import { createSkeleton } from './human/skeleton.js';
import { createPose } from './human/pose.js';
import { createExpression } from './human/expression.js';
import { faceGrid, faceZ, fitToHead, fitToTorso, flattenHair } from './human/fit.js';
import { flatMat, mat, HAIR } from './person/materials.js';
import { addOutfit } from './person/outfits.js';
import { addHeadgear } from './person/headgear.js';
import { addFace } from './person/faces.js';

const GREY_HAIR = 0xd9d3c6;
const DARK = 0x2b2830;
const STRAND_COLOR = 0x3b2a20; // gambar rambutnya sudah gelap, jadi warnanya lebih terang dari HAIR
const OUTFIT = { sash: 0, cape: 1, armour: 2, suit: 3, plain: 4, silat: 5, shell: 6 };
const BEARD = 5;

// Avatar tidak menyimpan jenis kelamin. Rambut panjang, bula molik, dan mahkota memakai wajah perempuan, kecuali yang berjanggut atau berkumis.
const isWoman = (headgear, face) => [1, 3, 10].includes(headgear) && ![BEARD, 7].includes(face);

// Rambut di bawah tiap pilihan 'Kepala': [bentuk rambut, tinggi mulai dirapatkan di bawah topi]. Yang tidak disebut tidak berambut.
const HAIR_UNDER = {
  0: ['hairShort'],
  1: ['hairLong'],
  2: ['hairFlat', 0.1],
  3: ['hairBun'],
  4: ['hairShort', 0.3],
  6: ['hairFlat', 0.05],
  7: ['hairLong', 0.05],
  8: ['hairTail', 0.05],
  9: ['hairFlat', 0.1],
  10: ['hairLong'],
  11: ['hairShort'],
  14: ['hairTail', 0.3]
};

// Ciri wajah menurut warna kulitnya; yang berjanggut memakai wajah tua.
function faceOf(skinIndex, face, woman) {
  if (face === BEARD && !woman) {
    return 'old';
  }
  if (skinIndex === 0 || skinIndex === 2) {
    return 'dark';
  }
  return skinIndex === 4 || skinIndex === 5 ? 'fair' : 'base';
}

function readAvatar(avatar) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar);
  const woman = isWoman(headgear, face);
  return {
    skin: SKINS[sk][1],
    shirt: COLORS[sh][1],
    accent: COLORS[ac][1],
    headgear,
    face,
    outfit,
    woman,
    sex: woman ? 'woman' : 'man',
    look: faceOf(sk, face, woman),
    hairColor: face === BEARD && headgear !== 0 ? GREY_HAIR : HAIR
  };
}

// Bagian yang menekuk mengikuti tulang (linear blend skinning).
function addSkinned(group, skeleton, geometry, material) {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.frustumCulled = false; // kotak batasnya tidak mengikuti gerakan tulang
  mesh.castShadow = !material.transparent;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Bagian baju dan warnanya: [bagian, warna].
function garments({ outfit, shirt, accent }) {
  if (outfit === OUTFIT.suit) {
    const tie = accent === shirt ? 0xb3202c : accent;
    return [
      ['suit', shirt],
      ['suitLinen', 0xf4f0ea],
      ['suitTie', tie]
    ];
  }
  if (outfit === OUTFIT.silat) {
    return [
      ['robe', shirt],
      ['robeTrim', accent]
    ];
  }
  return [[[OUTFIT.sash, OUTFIT.cape].includes(outfit) ? 'shirt' : 'crew', shirt]];
}

function addBody(group, skeleton, looks, seat) {
  const { sex, look, skin, shirt, outfit, hairColor } = looks;
  const add = (part, material, face) =>
    addSkinned(group, skeleton, humanShape(part, sex, face), material);
  const armoured = outfit === OUTFIT.armour || outfit === OUTFIT.shell;
  const faceParts = [
    add('skin', skinMaterial(skin, sex), look),
    add('brows', browMaterial(sex, hairColor === HAIR ? 0x20150f : 0x8d8578), look)
  ];
  faceParts[1].castShadow = false;
  add('eyes', eyeMaterial(), look).castShadow = false;
  for (const [part, color] of garments(looks)) {
    add(part, fabricMaterial(part, color));
  }
  if (seat) {
    const cloth = shirt === DARK ? 0x4a3a2c : 0x2a2d3d;
    add('trousers', fabricMaterial('trousers', armoured ? shirt : cloth, armoured));
    const barefoot = outfit === OUTFIT.sash || outfit === OUTFIT.silat;
    add('feet', barefoot ? skinMaterial(skin, sex) : mat(0x2a1c14, { roughness: 0.5 }));
  }
  return faceParts;
}

// Benda-benda kaku dibuat di atas kepala atau badan baku, disatukan menurut bahannya, lalu dipaskan ke tokohnya.
function rigidParts(build, fit) {
  const group = new THREE.Group();
  build(group, (geometry, material, x = 0, y = 0, z = 0, parent = group) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  });
  mergeStill(group, []);
  group.updateMatrixWorld(true);
  const out = new THREE.Group();
  const meshes = [];
  group.traverse((o) => {
    if (o.isMesh && o.geometry.attributes.position) {
      meshes.push(o);
    }
  });
  for (const mesh of meshes) {
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    mesh.geometry.dispose();
    fit(geometry);
    const fitted = new THREE.Mesh(geometry, mesh.material);
    fitted.castShadow = !mesh.material.transparent;
    fitted.receiveShadow = true;
    out.add(fitted);
  }
  return out;
}

const faceGrids = new Map();
function faceGridOf({ sex, look }, body) {
  const key = sex + look;
  if (!faceGrids.has(key)) {
    faceGrids.set(key, faceGrid(humanShape('skin', sex, look), body));
  }
  return faceGrids.get(key);
}

function addHead(headBone, joint, looks, body) {
  const { sex, headgear, hairColor } = looks;
  const both = (f) => [-1, 1].forEach(f);
  const close = []; // yang menempel mengikuti lekuk wajah
  const parts = { ...looks, both, faceZ, dark: flatMat(0x160d08) };
  const accessories = rigidParts(
    (head, put) => {
      const snug = (geometry, material) => {
        const mesh = new THREE.Mesh(geometry, material);
        close.push(mesh);
        return mesh;
      };
      addHeadgear({ ...parts, head, put });
      addFace({ ...parts, head, put, snug });
    },
    (geometry) => fitToHead(geometry, body.headRadius)
  );
  const mask = rigidParts(
    (group) => close.forEach((mesh) => group.add(mesh)),
    (geometry) => fitToHead(geometry, faceGridOf(looks, body))
  );
  for (const group of [accessories, mask]) {
    group.position.set(...body.headCenter).sub(joint);
    headBone.add(group);
  }
  const [style, above] = HAIR_UNDER[headgear] ?? [];
  if (style) {
    const shape = humanShape(style, sex);
    const hair = new THREE.Mesh(
      above === undefined ? shape : flattenHair(shape, body, above),
      strandMaterial(style, hairColor === HAIR ? STRAND_COLOR : hairColor)
    );
    hair.position.copy(joint).negate();
    hair.castShadow = hair.receiveShadow = true;
    headBone.add(hair);
  }
}

// Selempang, zirah, dan jubah ikut melentur dengan punggung: bobotnya berpindah dari pinggang ke dada menurut ketinggiannya.
function bendWithSpine(geometry, rig) {
  const order = human().bones.map(([name]) => name);
  const [lower, upper] = [order.indexOf('spine'), order.indexOf('chest')];
  const height = rig.at('chest').y;
  const p = geometry.attributes.position;
  const bones = new Uint8Array(p.count * 4);
  const weights = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.smoothstep(p.getY(i), height - 0.35, height + 0.35);
    bones.set([lower, upper], i * 4);
    weights.set([1 - k, k], i * 4);
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
}

function addOverlay(group, rig, looks, body) {
  const both = (f) => [-1, 1].forEach(f);
  const pieces = rigidParts(
    (trunk, put) => addOutfit({ ...looks, body: put, both }),
    (geometry) => {
      fitToTorso(geometry, body);
      bendWithSpine(geometry, rig);
    }
  );
  for (const { geometry, material } of pieces.children) {
    addSkinned(group, rig.skeleton, geometry, material);
  }
}

// seat = { style: 'chair' | 'floor', floor: tinggi lantai menurut ukuran tokoh }. Tanpa seat, kakinya tidak dibuat.
export function buildPerson(avatar, seat = null) {
  const looks = readAvatar(avatar);
  const body = human().body[looks.sex];
  const rig = createSkeleton(looks.sex);
  const group = new THREE.Group();
  group.add(rig.bones.hips);
  const faceParts = addBody(group, rig.skeleton, looks, seat);
  addHead(rig.bones.head, rig.at('head'), looks, body);
  addOverlay(group, rig, looks, body);
  const pose = createPose(rig);
  const expression = createExpression(faceParts);
  if (seat) {
    pose.sit(seat);
  }
  pose.settle();
  group.userData.person = { pose, expression, skeleton: rig.skeleton, rig };
  return group;
}

// Bahan dan bentuk badan dipakai bersama, jadi hanya bentuk milik tokoh ini yang dibuang.
export function disposePerson(group) {
  group.userData.person?.skeleton.dispose();
  group.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) {
      o.geometry.dispose();
    }
  });
}
