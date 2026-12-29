// Wajah, kacamata, topeng, dan janggut tokoh.
import * as THREE from 'three';
import { mat, flatMat, ball, PI, HAIR } from './materials.js';

// wajah polos
function plainFace({ dark, eyes, smile }) {
  eyes(dark);
  smile();
}

// kacamata hitam
function glasses({ put, both, dark, smile }) {
  smile();
  both((s) => {
    const l = put(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 18), dark, s * 0.21, 0.07, 0.57);
    l.rotation.set(PI / 2, 0, -s * 0.2);
  });
  put(new THREE.BoxGeometry(0.16, 0.04, 0.05), dark, 0, 0.1, 0.6);
  both((s) => {
    const b = put(new THREE.BoxGeometry(0.03, 0.04, 0.5), dark, s * 0.5, 0.1, 0.32);
    b.rotation.y = s * 0.35;
  });
}

// topeng mata
function eyeMask({ accent, put, both, smile, strip }) {
  strip(mat(accent, { side: 2 }), 1.22, 0.46, 0.64);
  both((s) => {
    const e = put(ball(0.1, 12, 8), flatMat(0xffffff), s * 0.21, 0.06, 0.57);
    e.scale.set(1.25, 0.75, 0.5);
    e.rotation.z = s * 0.25;
  });
  smile();
}

// masker ninja
function ninjaMask({ shirt, dark, eyes, strip }) {
  eyes(dark);
  strip(mat(shirt, { side: 2 }), 1.6, 1.1, 0.65);
}

// visor
function visor({ headgear, accent, smile, strip }) {
  strip(mat(0x2b2830, { side: 2 }), 1.2, 0.5, 0.645);
  strip(flatMat(0x7fe3f0, { side: 2 }), 1.36, 0.17, 0.66);
  if (headgear !== 5) {
    smile();
  } else {
    strip(mat(accent, { side: 2 }), 1.75, 0.8, 0.64);
  }
}

// janggut
function beard({ headgear, put, both, dark, eyes }) {
  eyes(dark);
  const w = mat(headgear === 0 ? HAIR : 0xe8e3d8);
  const b = put(ball(0.42, 16, 12), w, 0, -0.42, 0.3);
  b.scale.set(1, headgear === 7 ? 1.6 : 0.95, 0.75);
  both((s) => {
    const m = put(new THREE.CapsuleGeometry(0.065, 0.2, 4, 8), w, s * 0.13, -0.13, 0.6);
    m.rotation.z = s * 1.15;
  });
}

// penutup sebelah mata
function eyePatch({ put, dark, smile }) {
  put(ball(0.075, 12, 10), dark, 0.21, 0.06, 0.56);
  const l = put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), dark, -0.21, 0.06, 0.57);
  l.rotation.set(PI / 2, 0, 0.2);
  const t = put(new THREE.TorusGeometry(0.63, 0.025, 6, 36), dark, 0, 0.1, 0);
  t.rotation.set(PI / 2, 0.16, 0);
  smile();
}

// kumis
function moustache({ put, both, dark, eyes, smile }) {
  eyes(dark);
  smile();
  both((s) => {
    const m = put(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), mat(HAIR), s * 0.14, -0.1, 0.6);
    m.rotation.z = s * 1.2;
  });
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

export function addFace(parts) {
  const { headgear, face, dark, put, both } = parts;
  const eyes = (m) =>
    both((s) =>
      put(
        ball(headgear === 12 ? 0.15 : 0.075, 12, 10),
        m,
        s * 0.21,
        0.06,
        headgear === 12 ? 0.5 : 0.56
      )
    );
  const smile = () => {
    put(new THREE.TorusGeometry(0.17, 0.028, 6, 14, 2.3), dark, 0, -0.14, 0.54).rotation.z =
      PI + 0.42;
  };
  // potongan bola menempel di depan wajah
  const strip = (m, from, h, r = 0.625) => {
    const o = put(ball(r, 26, 8, PI * 0.5 - 1.15, 2.3, from, h), m);
    o.scale.set(0.97, 1.07, 0.97);
    return o;
  };
  FACES[face]({ ...parts, eyes, smile, strip });
}
