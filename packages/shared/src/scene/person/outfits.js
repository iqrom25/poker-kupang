// Pakaian tokoh di atas baju polosnya.
import * as THREE from 'three';
import { mat, flatMat, metal, sashMat, V2, lathe, ball, PI, GOLD } from './materials.js';

// selempang tenun
function sash({ shirt, accent, body }) {
  const o = body(
    new THREE.CylinderGeometry(1.05, 1.13, 0.5, 28, 1, true),
    sashMat(accent, shirt),
    0,
    0.72,
    0
  );
  o.scale.z = 0.74;
  o.rotation.z = 0.22;
}

// jubah
function cape({ accent, body, both }) {
  const o = body(
    lathe(
      [
        [1.5, -0.95],
        [1.34, 0.2],
        [1.12, 1.1],
        [0.62, 1.72],
        [0.44, 1.95]
      ],
      24,
      PI * 0.36,
      PI * 1.28
    ),
    mat(accent, { side: 2 }),
    0,
    0,
    -0.06
  );
  o.scale.z = 0.85;
  both((s) => body(ball(0.12, 12, 8), metal(GOLD), s * 0.42, 1.52, 0.42));
}

// zirah dengan pelindung bahu
function armour({ accent, body, both }) {
  both((s) => {
    body(ball(0.42, 18, 10, 0, 7, 0, 1.6), metal(accent), s * 0.92, 1.12, 0.08);
  });
  const o = body(
    lathe(
      [
        [1.13, 0.45],
        [1.1, 0.85],
        [0.9, 1.36],
        [0.6, 1.6]
      ],
      20,
      -1.05,
      2.1
    ),
    metal(accent, { side: 2 }),
    0,
    0,
    0.03
  );
  o.scale.z = 0.78;
  const d = body(
    new THREE.CylinderGeometry(0.17, 0.17, 0.1, 6),
    flatMat(0xffe9a8, { bright: 2 }),
    0,
    1.02,
    0.87
  );
  d.rotation.x = PI / 2 - 0.2;
}

// jas dengan dasi
function suit({ shirt, accent, body }) {
  const tri = new THREE.Shape(
    V2([
      [-0.36, 1.62],
      [0.36, 1.62],
      [0, 0.5]
    ])
  );
  const tie = new THREE.Shape(
    V2([
      [-0.08, 1.5],
      [0.08, 1.5],
      [0.13, 0.82],
      [0, 0.66],
      [-0.13, 0.82]
    ])
  );
  const a = body(new THREE.ShapeGeometry(tri), mat(0xffffff, { side: 2 }), 0, 0.1, 0.74);
  const b = body(
    new THREE.ShapeGeometry(tie),
    mat(accent === shirt ? 0xb3202c : accent, { side: 2 }),
    0,
    0.1,
    0.78
  );
  a.rotation.x = b.rotation.x = -0.3;
  a.position.z = 1.05;
  b.position.z = 1.08;
}

// baju silat: kerah menyilang, ikat pinggang tenun dengan ujung menjuntai
function silatShirt({ shirt, accent, body, both }) {
  const cloth = sashMat(accent, shirt);
  both((s) => {
    const o = body(new THREE.CapsuleGeometry(0.075, 0.74, 4, 10), mat(accent), s * 0.2, 1.15, 0.61);
    o.rotation.set(-0.49, 0, -s * 0.5);
  });
  const o = body(new THREE.CylinderGeometry(1.09, 1.13, 0.34, 28, 1, true), cloth, 0, 0.2, 0);
  o.scale.z = 0.75;
  body(ball(0.17, 12, 10), mat(accent), 0.42, 0.2, 0.8);
  both((s) => {
    const e = body(new THREE.PlaneGeometry(0.2, 0.75), cloth, 0.42 + s * 0.13, -0.2, 0.88);
    e.rotation.z = s * 0.16;
  });
  both((s) => {
    const c = body(new THREE.TorusGeometry(0.215, 0.06, 8, 16), mat(accent), s * 0.78, 0.87, 0.93);
    c.rotation.set(0.5, 0, 0);
  });
}

// zirah kerang: pelindung bahu berlapis seperti kerang dan pita tenun di dada
function shellArmour({ shirt, accent, body, both }) {
  both((s) =>
    [0, 1, 2].forEach((i) => {
      const o = body(
        ball(0.47 - i * 0.04, 18, 8, 0, 7, 0, 1.25),
        metal(i % 2 ? shirt : accent),
        s * (0.86 + i * 0.13),
        1.2 - i * 0.2,
        0.06
      );
      o.rotation.z = -s * (0.35 + i * 0.22);
    })
  );
  const p = body(
    lathe(
      [
        [1.15, 0.2],
        [1.12, 0.8],
        [0.92, 1.36],
        [0.58, 1.62]
      ],
      24,
      -1.2,
      2.4
    ),
    metal(accent, { side: 2 }),
    0,
    0,
    0.03
  );
  p.scale.z = 0.78;
  const t = body(
    new THREE.CylinderGeometry(1.1, 1.17, 0.3, 28, 1, true, -1.25, 2.5),
    sashMat(shirt, accent),
    0,
    0.74,
    0.05
  );
  t.scale.z = 0.8;
  body(new THREE.TorusGeometry(0.46, 0.13, 8, 22), metal(shirt), 0, 1.68, 0).rotation.x = PI / 2;
}

// Urutannya sama dengan pilihan 'Pakaian' di avatar/avatar.js. null = polos.
const OUTFITS = [sash, cape, armour, suit, null, silatShirt, shellArmour];

export function addOutfit(parts) {
  OUTFITS[parts.outfit]?.(parts);
}
