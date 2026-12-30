// Pakaian tokoh di atas baju polosnya.
import * as THREE from 'three';
import { mat, flatMat, metal, sashMat, lathe, ball, PI, GOLD } from './materials.js';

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

// Garis luar yang dirapatkan, supaya kainnya mengikuti lekuk bahu.
function smooth(points, count) {
  const curve = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(count).map(({ x, y }) => [x, y]);
}

// jubah
function cape({ accent, body, both }) {
  const o = body(
    lathe(
      smooth(
        [
          [1.5, -0.95],
          [1.34, 0.2],
          [1.24, 1.0],
          [1.02, 1.52],
          [0.66, 1.84],
          [0.56, 2.02]
        ],
        18
      ),
      48,
      PI * 0.36,
      PI * 1.28
    ),
    mat(accent, { side: 2 }),
    0,
    0,
    -0.06
  );
  o.scale.z = 0.85;
  both((s) => body(ball(0.065, 12, 8), metal(GOLD), s * 0.34, 1.46, 0.42));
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

// ikat pinggang tenun baju silat, dengan simpul dan ujung menjuntai
function silatBelt({ shirt, accent, body, both }) {
  const cloth = sashMat(accent, shirt);
  const o = body(new THREE.CylinderGeometry(1.06, 1.08, 0.3, 40, 1, true), cloth, 0, 0.2, 0);
  o.scale.z = 0.73;
  body(ball(0.13, 12, 10), mat(accent), 0.42, 0.2, 0.72);
  both((s) => {
    const e = body(new THREE.PlaneGeometry(0.18, 0.6, 1, 4), cloth, 0.42 + s * 0.11, -0.1, 0.74);
    e.rotation.z = s * 0.16;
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

// Urutannya sama dengan pilihan 'Pakaian' di avatar/avatar.js. null = tidak ada tambahan di atas bajunya.
const OUTFITS = [sash, cape, armour, null, null, silatBelt, shellArmour];

export function addOutfit(parts) {
  OUTFITS[parts.outfit]?.(parts);
}
