// Memotret tokoh untuk halaman depan, dengan latar transparan. Hasilnya di window.homeImages: { nama file: data URL }.
import * as THREE from 'three';
import { PRESETS } from '@dudumain/shared/avatar/avatar.js';
import { makeCards } from '@dudumain/shared/scene/cards.js';
import { buildChair } from '@dudumain/shared/scene/chairs.js';
import { placeFanCard } from '@dudumain/shared/scene/fan.js';
import { contact, shared } from '@dudumain/shared/scene/gfx.js';
import { loadHuman } from '@dudumain/shared/scene/human/human-data.js';
import { loadHumanTextures } from '@dudumain/shared/scene/human/human-materials.js';
import { buildPerson } from '@dudumain/shared/scene/person.js';
import { createEnvironment } from '@dudumain/shared/scene/stage/lighting.js';
import { buildTable } from '@dudumain/shared/scene/stage/table.js';

const FAN_Y = 1.446; // tinggi tengah kipas menurut badan tokoh
const SIZE = 1.12;
const PERSON_Y = -0.9;
const SEAT = 6.7;
const FLOOR = -3.4;
const TABLE_CARDS = [1, 14, 27, 40];
// [file, avatar, banyak kartu, putaran badan, arah pandang, raut muka]
const BUSTS = [
  ['person-1', 1, 4, 0.22, -0.1, 'happy'],
  ['person-2', 4, 7, 0.16, 0.25, 'calm'],
  ['person-3', 0, 5, 0, 0, 'happy'],
  ['person-4', 3, 6, -0.16, 0.1, 'happy'],
  ['person-5', 2, 5, -0.22, 0.2, 'calm']
];
// Empat orang mengelilingi meja: [avatar, sudut dari depan kanan, banyak kartu]
const AROUND = [
  [0, Math.PI * 1.03, 7],
  [1, Math.PI * 1.36, 6],
  [2, Math.PI * 1.64, 7],
  [3, Math.PI * 1.97, 5]
];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const [cards] = await Promise.all([makeCards(8), loadHuman(), loadHumanTextures(8)]);

function studio() {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffe2bf, 3.6);
  const fill = new THREE.DirectionalLight(0xffe9d6, 1.1);
  sun.position.set(-6, 10, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.035;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 });
  fill.position.set(6, 3, 10);
  scene.add(sun, fill);
  scene.environment = createEnvironment(
    renderer,
    [0xb8c4dc, 0xf0cda4, 0x9a6f50],
    0xffc890,
    [5, 6, -6]
  ).texture;
  shared.gfxRim.value.set(0xffc48a).multiplyScalar(1.6);
  shared.gfxRimFrom.value.set(0.6, 0.5, -0.7).normalize();
  return scene;
}

function shoot(scene, camera, width, height) {
  renderer.setSize(width * 2, height * 2, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

// Tokoh bersama kipas kartunya, dalam ukuran badan tokoh.
function player(preset, n, { yaw, mood, seat, fanZ }) {
  const group = buildPerson(PRESETS[preset][1], seat);
  const { pose, expression } = group.userData.person;
  const fan = new THREE.Group();
  const cardScale = 0.8;
  for (let k = 0; k < n; k++) {
    const card = cards.table(-1);
    placeFanCard(card, k, n);
    fan.add(card);
  }
  const y = seat.bust ? FAN_Y - 0.3 : FAN_Y;
  fan.position.set(0, y, fanZ);
  fan.scale.setScalar(cardScale);
  group.add(fan);
  pose.setCards({ y, z: fanZ, scale: cardScale, n });
  pose.look(yaw, seat.bust ? 0.02 : 0.2);
  pose.settle();
  expression.set(mood);
  expression.step(1, 10, 1);
  return group;
}

function bust([, preset, n, turn, yaw, mood]) {
  const scene = studio();
  const seat = { style: 'chair', floor: -2.4, bust: true };
  const group = player(preset, n, { yaw, mood, seat, fanZ: 1.5 });
  group.rotation.y = turn;
  scene.add(group);
  const camera = new THREE.PerspectiveCamera(18.6, 1, 0.1, 50);
  camera.position.set(0, 2.5, 12.6);
  camera.lookAt(0, 2.43, 0);
  return shoot(scene, camera, 480, 480);
}

function atTable() {
  const scene = studio();
  const table = buildTable();
  table.userData.standOn(FLOOR);
  const shade = contact(15, 0.5);
  shade.position.y = FLOOR;
  scene.add(table, shade);
  const seat = { style: 'chair', floor: (FLOOR - PERSON_Y) / SIZE };
  for (const [preset, angle, n] of AROUND) {
    const [x, z] = [Math.cos(angle) * SEAT, Math.sin(angle) * SEAT];
    const person = player(preset, n, { yaw: 0, mood: 'happy', seat, fanZ: 1.7 });
    for (const o of [person, buildChair('teras', seat.floor)]) {
      o.position.set(x, PERSON_Y, z);
      o.rotation.y = Math.atan2(-x, -z);
      o.scale.setScalar(SIZE);
      scene.add(o);
    }
  }
  TABLE_CARDS.forEach((c, i) => {
    const card = cards.table(c);
    card.position.set((i - 1.5) * 1.15, 0.06 + i * 0.01, 1);
    card.rotation.set(-Math.PI / 2, 0, (i - 1.5) * -0.06);
    card.scale.setScalar(1.3);
    scene.add(card);
  });
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.layers.enable(1);
  camera.position.set(0, 9.5, 26);
  camera.lookAt(0, -0.35, 0);
  return shoot(scene, camera, 1140, 635);
}

window.homeImages = Object.fromEntries([
  ...BUSTS.map((row) => [row[0], bust(row)]),
  ['people-at-table', atTable()]
]);
