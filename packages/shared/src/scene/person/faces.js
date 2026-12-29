// Wajah, kacamata, topeng, dan janggut tokoh.
import * as THREE from 'three';
import { mat, flatMat, hairMat, metal, gloss, ball, PI, HAIR } from './materials.js';
import { relief, faceZ, stretch } from './head-shape.js';
import { addEyes, addBrows } from './eyes.js';

// wajah polos
function plainFace({ eyes }) {
  eyes();
}

// kacamata hitam
function glasses(parts) {
  const { put, both } = parts;
  const dark = gloss(0x0b0908);
  addBrows(parts);
  both((s) => {
    const l = put(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 18), dark, s * 0.232, 0.06, 0.6);
    l.rotation.set(PI / 2, 0, -s * 0.2);
  });
  put(new THREE.BoxGeometry(0.16, 0.04, 0.05), dark, 0, 0.1, 0.66);
  both((s) => {
    const b = put(new THREE.BoxGeometry(0.025, 0.04, 0.62), dark, s * 0.5, 0.1, 0.32);
    b.rotation.y = -s * 0.4;
  });
}

// topeng mata
function eyeMask({ accent, put, both, strip }) {
  strip(mat(accent, { side: 2 }), 1.22, 0.46, 0.64);
  both((s) => {
    const e = put(ball(0.1, 12, 8), flatMat(0xffffff), s * 0.232, 0.06, 0.6);
    e.scale.set(1.25, 0.75, 0.5);
    e.rotation.z = s * 0.25;
  });
}

// masker ninja
function ninjaMask({ shirt, eyes, strip }) {
  eyes();
  strip(mat(shirt, { side: 2 }), 1.6, 1.1, 0.65);
}

// visor
function visor({ headgear, accent, strip }) {
  strip(mat(0x2b2830, { side: 2 }), 1.2, 0.5, 0.645);
  strip(flatMat(0x7fe3f0, { side: 2, bright: 3 }), 1.36, 0.17, 0.66);
  if (headgear === 5) {
    strip(metal(accent, { side: 2 }), 1.75, 0.8, 0.64);
  }
}

// Kumis: dua sapuan rambut dari bawah hidung ke sudut bibir.
function addMoustache({ put, both }, m) {
  both((s) => {
    const at = (x, y, out) => new THREE.Vector3(s * x, y, faceZ(x, y) + out);
    const curve = new THREE.QuadraticBezierCurve3(
      at(0.012, -0.29, 0.014),
      at(0.13, -0.285, 0.022),
      at(0.24, -0.38, 0.014)
    );
    put(new THREE.TubeGeometry(curve, 12, 0.042, 8), m);
  });
}

// Janggut mengikuti bentuk rahang, dengan ujung berombak seperti rambut.
function beardShape(length) {
  const geo = new THREE.SphereGeometry(1, 48, 24, PI, PI, PI * 0.5, PI * 0.5);
  geo.rotateY(PI);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 0.53;
    const y = p.getY(i);
    const z = p.getZ(i);
    const mouth = Math.exp(-((x / 0.17) ** 2)) * Math.exp(-(((y + 0.22) / 0.2) ** 2));
    const wave = 1 + 0.05 * Math.sin(x * 46) * -y;
    p.setXYZ(
      i,
      x * (1 + 0.12 * y),
      -0.24 + y * length * wave - 0.1 * Math.exp(-((x / 0.19) ** 2)) * (1 + y),
      z * 0.6 * (1 - mouth * 0.14) + 0.06 * -y
    );
  }
  geo.computeVertexNormals();
  return geo;
}
function beard(parts) {
  const { headgear, put, eyes } = parts;
  const m = hairMat(headgear === 0 ? HAIR : 0xd9d3c6);
  eyes(m);
  put(beardShape(headgear === 7 ? 1.2 : 0.7), m);
  addMoustache(parts, m);
}

// penutup sebelah mata
function eyePatch({ put, dark, eyes }) {
  eyes();
  const l = put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), dark, -0.232, 0.06, 0.585);
  l.rotation.set(PI / 2, 0, 0.2);
  const t = put(new THREE.TorusGeometry(0.63, 0.025, 6, 36), dark, 0, 0.1, 0);
  t.rotation.set(PI / 2, 0.16, 0);
}

// kumis
function moustache(parts) {
  parts.eyes();
  addMoustache(parts, hairMat());
}

// topeng selam: pelat dengan dua kaca bundar dan celah napas
function diveMask({ shirt, accent, put, both, dark, strip }) {
  strip(mat(accent, { side: 2 }), 1.12, 1.35, 0.65);
  both((s) => {
    const x = s * 0.23;
    const f = put(new THREE.TorusGeometry(0.17, 0.05, 10, 24), mat(shirt), x, 0.08, 0.62);
    const e = put(
      new THREE.CylinderGeometry(0.16, 0.16, 0.05, 20),
      flatMat(0xfff0b8),
      x,
      0.08,
      0.6
    );
    f.rotation.y = s * 0.3;
    e.rotation.set(PI / 2, 0, -s * 0.3);
  });
  [-2, -1, 0, 1, 2].forEach((i) =>
    put(
      new THREE.CapsuleGeometry(0.022, 0.16 - Math.abs(i) * 0.03, 3, 6),
      dark,
      i * 0.085,
      -0.3,
      0.62 - Math.abs(i) * 0.012
    )
  );
}

// Urutannya sama dengan pilihan 'Wajah' di avatar/avatar.js.
const FACES = [plainFace, glasses, eyeMask, ninjaMask, visor, beard, eyePatch, moustache, diveMask];

// Mata alien: besar, hitam, dan mengilap.
function addAlienEyes({ put, both }) {
  both((s) => {
    const e = put(ball(0.17, 18, 14), gloss(0x050608), s * 0.235, 0.05, 0.44);
    e.scale.set(0.95, 1.2, 0.8);
    e.rotation.z = -s * 0.45;
  });
}

export function addFace(parts) {
  const { headgear, face, put } = parts;
  const eyes = (brows) => {
    if (headgear === 12) {
      addAlienEyes(parts);
      return;
    }
    addEyes(parts);
    addBrows(parts, brows);
  };
  // Lembaran yang menempel di depan wajah dan mengikuti tonjolan hidung.
  const strip = (m, from, h, r = 0.625) => {
    const geo = ball(r, 48, 14, PI * 0.5 - 1.15, 2.3, from, h);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bump = Math.max(0, relief(p.getX(i) * 0.97, stretch(p.getY(i)) * 1.07));
      const y = stretch(p.getY(i));
      p.setXYZ(i, p.getX(i), y, p.getZ(i) + bump * 1.05 + 0.07 * Math.max(0, -y));
    }
    geo.computeVertexNormals();
    const o = put(geo, m);
    o.scale.set(0.97, 1.07, 0.97);
    return o;
  };
  FACES[face]({ ...parts, eyes, strip });
}
