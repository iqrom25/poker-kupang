// Badan, lengan, dan tangan tokoh.
import * as THREE from 'three';
import { mat, skinMat, lathe, ball, PI } from './materials.js';

// Tabung melengkung dengan tebal yang berubah: radii = tebal di awal, tengah, dan akhir.
export function limb(points, radii, folds = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 18;
  const geo = new THREE.TubeGeometry(curve, steps, 1, 14);
  const p = geo.attributes.position;
  const center = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 15) / steps;
    curve.getPointAt(t, center);
    const k = t * (radii.length - 1);
    const a = Math.min(radii.length - 2, Math.floor(k));
    const r = radii[a] + (radii[a + 1] - radii[a]) * (k - a);
    const fold = 1 + folds * Math.sin(t * 34 + (i % 15) * 0.9);
    p.setXYZ(
      i,
      center.x + (p.getX(i) - center.x) * r * fold,
      center.y + (p.getY(i) - center.y) * r * fold,
      center.z + (p.getZ(i) - center.z) * r * fold
    );
  }
  geo.computeVertexNormals();
  return geo;
}

// Tangan setengah menggenggam: telapak, empat jari yang menekuk, dan jempol.
function addHand({ put, g }, m, s) {
  const hand = new THREE.Group();
  hand.position.set(s * 0.72, 0.97, 1.1);
  hand.rotation.set(-0.75, -s * 0.6, s * 0.35);
  g.add(hand);
  put(ball(0.15, 16, 12), m, 0, 0, 0.02, hand).scale.set(1, 0.68, 1.12);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.074;
    const reach = 0.3 - Math.abs(i - 1.3) * 0.022;
    put(
      limb(
        [
          [x, 0.04, 0.1],
          [x * 1.08, 0.045, reach * 0.85],
          [x * 1.05, -0.03, reach],
          [x, -0.085, reach * 0.8]
        ],
        [0.045, 0.043, 0.036]
      ),
      m,
      0,
      0,
      0,
      hand
    );
    put(ball(0.036, 8, 6), m, x, -0.085, reach * 0.8, hand);
  }
  const thumb = [
    [-s * 0.1, 0, 0],
    [-s * 0.19, 0.01, 0.1],
    [-s * 0.16, -0.02, 0.2]
  ];
  put(limb(thumb, [0.055, 0.05, 0.04]), m, 0, 0, 0, hand);
  put(ball(0.04, 8, 6), m, ...thumb[2], hand);
}

// Tanpa tempat duduk (foto avatar) badannya diteruskan ke bawah bingkai.
const HEM = [
  [0, -0.9],
  [0.96, -0.9],
  [0.94, -0.3]
];
const SEATED_HEM = [
  [0, -0.55],
  [0.72, -0.55],
  [0.9, -0.46],
  [0.95, -0.3],
  [0.93, -0.12]
];

export function addTorso(parts) {
  const { outfit, skin, shirt, accent, body, both, seat } = parts;
  const cloth = mat(shirt);
  const chest = body(
    lathe(
      [
        ...(seat ? SEATED_HEM : HEM),
        [0.96, 0.2],
        [1.0, 0.6],
        [1.02, 0.95],
        [0.95, 1.22],
        [0.78, 1.44],
        [0.52, 1.6],
        [0.34, 1.69],
        [0, 1.7]
      ],
      40
    ),
    cloth
  );
  chest.scale.z = 0.7;
  body(new THREE.CylinderGeometry(0.215, 0.27, 0.75, 18), skinMat(skin), 0, 1.95, -0.05);
  const collar = body(new THREE.TorusGeometry(0.3, 0.055, 8, 28), cloth, 0, 1.675, 0.01);
  collar.rotation.x = PI / 2;
  collar.scale.y = 0.92;
  both((s) => {
    const sleeve = [
      [s * 0.55, 1.33, 0],
      [s * 0.9, 1.16, 0.02],
      [s * 1.1, 0.92, 0.12],
      [s * 1.16, 0.62, 0.36],
      [s * 1.0, 0.74, 0.76],
      [s * 0.85, 0.87, 0.95]
    ];
    body(limb(sleeve, [0.12, 0.235, 0.23, 0.2, 0.175, 0.17], 0.05), cloth);
    body(limb([sleeve[4], sleeve[5], [s * 0.74, 0.95, 1.06]], [0.13, 0.13, 0.105]), skinMat(skin));
    addHand(
      parts,
      outfit === 2 || outfit === 6 ? mat(accent, { roughness: 0.6 }) : skinMat(skin),
      s
    );
  });
}
