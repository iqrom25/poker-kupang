// Tanaman arena: pohon lontar, pohon pisang, pot, dan rumpun.
import * as THREE from 'three';
import { surface } from '../gfx.js';
import { FLOOR, PI } from './materials.js';

// Batang lontar: melengkung sedikit, beruas, dan menebal di pangkal.
function trunkShape(h) {
  const geo = new THREE.CylinderGeometry(0.25, 0.4, h, 12, Math.ceil(h * 5));
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h + 0.5;
    const ring = 1 + 0.07 * Math.sin(y * h * 9) + 0.35 * Math.max(0, 0.12 - y) * 8;
    p.setX(i, p.getX(i) * ring + Math.sin(y * PI) * 0.35);
    p.setZ(i, p.getZ(i) * ring);
  }
  geo.computeVertexNormals();
  return geo;
}
// Daun lontar: kipas dengan jari-jari runcing yang terlipat dan terkulai di ujung.
function fanLeaf(fingers = 17, reach = 2.1) {
  const pos = [];
  const spread = 2.5;
  const at = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z - (r / reach) ** 2 * 0.42];
  for (let i = 0; i < fingers; i++) {
    const a = ((i + 0.5) / fingers - 0.5) * spread;
    const half = (spread / fingers) * 0.5;
    const len = reach * (0.74 + 0.26 * Math.cos(a * 1.15));
    const left = at(a - half, len * 0.52, 0);
    const right = at(a + half, len * 0.52, 0);
    const rib = at(a, len * 0.55, 0.09);
    const tip = at(a, len, 0);
    pos.push(...[0, 0, 0], ...left, ...rib, ...[0, 0, 0], ...rib, ...right);
    pos.push(...left, ...tip, ...rib, ...rib, ...tip, ...right);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

const LEAVES = 26;
export function palms({ G, mat, add, group }, list, base, tone = 1) {
  const leaf = new THREE.InstancedMesh(
    fanLeaf(),
    surface(new THREE.MeshStandardMaterial({ color: 0xffffff, side: 2, roughness: 0.6 }), {
      bump: 0.3,
      tint: 0.35
    }),
    list.length * LEAVES
  );
  const bark = mat(0x5d4636, {}, { scale: [0.9, 2.4, 0.9], bump: 0.8, tint: 0.55 });
  const D = new THREE.Object3D();
  let li = 0;
  for (const [x, z, h, t] of list) {
    const g = group(x, base, z);
    g.rotation.z = t;
    add(trunkShape(h), bark, 0, h / 2, 0, g);
    g.updateMatrixWorld();
    for (let i = 0; i < LEAVES; i++) {
      const a = i * 2.4 + x;
      const e = 1.35 - i * 0.088;
      const stem = 0.7 + (i % 3) * 0.16;
      D.position.set(
        Math.cos(a) * Math.cos(e) * stem,
        h + Math.sin(e) * stem,
        Math.sin(a) * Math.cos(e) * stem
      );
      D.rotation.set(0, -a, 0);
      D.rotateZ(e);
      D.rotateX(0.35 + Math.sin(i * 5) * 0.4);
      D.scale.setScalar(0.92 + (i % 4) * 0.07);
      D.updateMatrix();
      leaf.setMatrixAt(li, D.matrix.premultiply(g.matrixWorld));
      // daun tua di bawah menguning
      const old = Math.max(0, i - LEAVES + 6) / 6;
      leaf.setColorAt(
        li++,
        new THREE.Color().setHSL(0.25 - old * 0.13, 0.42, (0.24 - i * 0.003 + old * 0.1) * tone)
      );
    }
  }
  leaf.castShadow = true;
  G.add(leaf);
}

// Daun pisang: lebar, bertulang tengah, terkulai, dan robek di pinggirnya.
function bananaLeaf() {
  const geo = new THREE.PlaneGeometry(1, 1, 26, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) + 0.5;
    const v = p.getY(i) * 2;
    const column = Math.round(t * 26);
    const torn = Math.abs(v) > 0.6 ? ((column * 7) % 5) * 0.045 : 0;
    const width = 0.62 * Math.sin(Math.min(1, t * 1.25 + 0.04) * PI * 0.5) * Math.sqrt(1 - t ** 6);
    p.setXYZ(
      i,
      t * 3.8,
      0.2 * Math.abs(v) + Math.sin(column * 1.9) * 0.05 * Math.abs(v) - t ** 2.2 * 1.9,
      v * (width + 0.02 - torn)
    );
  }
  geo.computeVertexNormals();
  return geo;
}
export function banana({ mat, add, group }, x, z, base, s = 1, c = 0x3f7a2c) {
  const g = group(x, base, z, x);
  g.scale.setScalar(s);
  const stem = mat(0x6f8a48, {}, { scale: [0.8, 0.25, 0.8], bump: 0.4, tint: 0.5 });
  add(new THREE.CylinderGeometry(0.2, 0.36, 4, 14), stem, 0, 2, 0, g);
  const leaf = mat(
    c,
    { side: 2, roughness: 0.42 },
    { scale: [1.6, 0.4, 1.6], bump: 0.4, tint: 0.35 }
  );
  const geo = bananaLeaf();
  for (let i = 0; i < 9; i++) {
    const l = add(geo, leaf, 0, 3.9, 0, g);
    l.rotation.set(0, i * 0.72, 1 - (i % 3) * 0.34, 'YXZ');
    l.scale.setScalar(0.85 + (i % 4) * 0.07);
  }
}

// Bilah daun yang melengkung keluar.
function bladeLeaf(len) {
  const geo = new THREE.PlaneGeometry(0.34, len, 2, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / len + 0.5;
    const side = p.getX(i) / 0.17;
    p.setXYZ(
      i,
      side * 0.17 * Math.sin(PI * (0.18 + t * 0.82)),
      t * len * (1 - t * 0.22),
      t * t * len * 0.55 + Math.abs(side) * 0.05
    );
  }
  geo.computeVertexNormals();
  return geo;
}
export function pot({ mat, add, group }, x, z, color, plant, s = 1) {
  const g = group(x, FLOOR, z);
  g.scale.setScalar(s);
  const profile = [
    [0, 0],
    [0.46, 0],
    [0.56, 0.12],
    [0.76, 0.86],
    [0.84, 0.9],
    [0.86, 1.12],
    [0.76, 1.14],
    [0.7, 0.98],
    [0, 0.96]
  ].map((q) => new THREE.Vector2(...q));
  add(new THREE.LatheGeometry(profile, 28), mat(color, { roughness: 0.35 }), 0, 0, 0, g);
  const leaf = mat(plant, { side: 2, roughness: 0.5 }, { bump: 0.2, tint: 0.3 });
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4;
    const l = add(bladeLeaf(1.7 + (i % 5) * 0.28), leaf, 0, 0.95, 0, g);
    l.position.set(Math.sin(a) * 0.22, 0.95, Math.cos(a) * 0.22);
    l.rotation.set(0.75 - (i / 20) * 0.75, a, 0, 'YXZ');
  }
  return g;
}

// Rumpun bugenvil: daun kecil bertumpuk dengan bunga di permukaannya.
export function bush({ G }, x, y, z, radius, flower) {
  const COUNT = 420;
  const geo = new THREE.CircleGeometry(0.24, 5);
  const m = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, side: 2, roughness: 0.6 }),
    COUNT
  );
  const D = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const up = 1 - (1.7 * (i + 0.5)) / COUNT;
    const a = i * 2.39996;
    const lump = 1 + 0.2 * Math.sin(a * 0.37 + up * 7) + 0.13 * Math.sin(i * 1.7);
    const flatness = Math.sqrt(1 - up * up);
    D.position.set(
      x + Math.cos(a) * flatness * radius * lump,
      y + up * radius * 1.15 * lump,
      z + Math.sin(a) * flatness * radius * lump
    );
    D.rotation.set(i * 1.3, i * 2.1, i * 0.7);
    D.updateMatrix();
    m.setMatrixAt(i, D.matrix);
    if (i % 3 === 0 && up > -0.3) {
      c.set(flower);
    } else {
      c.setHSL(0.28, 0.45, 0.13 + (i % 7) * 0.018);
    }
    m.setColorAt(i, c);
  }
  m.castShadow = true;
  G.add(m);
}
