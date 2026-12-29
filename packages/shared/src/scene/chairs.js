// Kursi pemain: kayu pantai, kursi sekolah, dan kursi rotan. Ukurannya sama dengan ukuran tokoh, sandarannya di arah -z.
import * as THREE from 'three';
import { HIP } from './person/legs.js';
import { mat, strawMat, PI } from './person/materials.js';
import { mergeStill } from './merge-still.js';

const SEAT = HIP - 0.12; // tengah papan dudukan

function toolkit() {
  const g = new THREE.Group();
  const put = (geo, m, x, y, z) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  const box = (w, h, d, m, x, y, z) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  // batang dari titik a ke titik b
  const rod = (a, b, r, m) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const o = put(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 10), m, 0, 0, 0);
    o.position.copy(from).lerp(to, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    return o;
  };
  return { g, put, box, rod };
}

// Rangka kayu bersama: dudukan, empat kaki, dan dua tiang sandaran.
function woodFrame({ box, rod }, wood, floor, top) {
  box(1.9, 0.14, 1.7, wood, 0, SEAT, 0);
  for (const s of [-1, 1]) {
    rod([s * 0.82, floor, 0.72], [s * 0.82, SEAT, 0.7], 0.085, wood);
    rod([s * 0.84, floor, -0.98], [s * 0.82, SEAT, -0.82], 0.085, wood);
    rod([s * 0.82, SEAT, -0.82], [s * 0.82, top, -1.02], 0.08, wood);
    rod([s * 0.82, (floor + SEAT) / 2, 0.71], [s * 0.83, (floor + SEAT) / 2, -0.9], 0.05, wood);
  }
}
// sandaran bilah tegak dari kayu yang lapuk oleh angin laut
function beachChair(tools, floor) {
  const wood = mat(0x8a6446, { roughness: 0.8 });
  woodFrame(tools, wood, floor, 1.1);
  tools.box(1.8, 0.2, 0.1, wood, 0, 1.05, -1.01);
  tools.box(1.8, 0.14, 0.1, wood, 0, -0.1, -0.88);
  for (let i = -2; i < 3; i++) {
    tools.box(0.2, 1.1, 0.06, wood, i * 0.31, 0.47, -0.95).rotation.x = -0.11;
  }
}
// dua papan lebar mendatar seperti bangku kelas
function schoolChair(tools, floor) {
  const wood = mat(0x9c6636, { roughness: 0.5 });
  woodFrame(tools, wood, floor, 1.1);
  tools.box(1.8, 0.42, 0.09, wood, 0, 0.88, -0.99).rotation.x = -0.11;
  tools.box(1.8, 0.28, 0.09, wood, 0, 0.3, -0.93).rotation.x = -0.11;
}
// dudukan bundar dan sandaran melengkung dari anyaman rotan
function rattanChair({ put, rod }, floor) {
  const cane = mat(0xa8743a, { roughness: 0.55 });
  put(new THREE.CylinderGeometry(1.08, 1, 0.2, 32), strawMat(), 0, SEAT - 0.03, 0);
  const back = put(
    new THREE.CylinderGeometry(1.28, 1.08, 1.5, 32, 6, true, PI * 0.62, PI * 0.76),
    strawMat(),
    0,
    SEAT + 0.75,
    0
  );
  back.scale.z = 0.95;
  const rim = put(new THREE.TorusGeometry(1.28, 0.07, 8, 32, PI * 0.76), cane, 0, SEAT + 1.5, 0);
  rim.rotation.set(-PI / 2, 0, PI * 0.12);
  rim.scale.y = 0.95;
  const ring = put(new THREE.TorusGeometry(1.05, 0.07, 8, 32), cane, 0, SEAT - 0.02, 0);
  ring.rotation.x = PI / 2;
  for (const a of [0.7, 2.44, 3.84, 5.58]) {
    const x = Math.cos(a);
    const z = Math.sin(a);
    rod([x * 0.98, floor, z * 0.98], [x * 0.92, SEAT, z * 0.92], 0.08, cane);
  }
}

const STYLES = { pantai: beachChair, sekolah: schoolChair, teras: rattanChair };

export function buildChair(arenaId, floor) {
  const tools = toolkit();
  (STYLES[arenaId] || beachChair)(tools, floor);
  mergeStill(tools.g, []);
  tools.g.matrixAutoUpdate = true;
  tools.g.traverse((o) => {
    o.castShadow = o.receiveShadow = true;
  });
  return tools.g;
}
