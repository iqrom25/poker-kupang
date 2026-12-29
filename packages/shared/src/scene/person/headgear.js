// Rambut dan penutup kepala tokoh.
import * as THREE from 'three';
import {
  mat,
  flatMat,
  sashMat,
  hairMat,
  skinMat,
  strawMat,
  metal,
  lathe,
  ball,
  PI,
  GOLD,
  HAIR,
  STEEL
} from './materials.js';
import { flameHair } from './flame-hair.js';
import { hairCap, combedHair, longHairShape } from './hair.js';

// rambut pendek
function hairOnly({ hair }) {
  hair();
}

// ti'i langga, topi lontar dari Rote
function strawHat({ head, put, hair }) {
  hair(1.08);
  const h = new THREE.Group();
  h.position.y = 0.42;
  h.rotation.x = -0.12;
  head.add(h);
  put(
    lathe([
      [0, 0.52],
      [0.4, 0.4],
      [0.62, 0.06],
      [1.28, -0.06],
      [1.3, -0.1],
      [0.6, -0.02]
    ]),
    strawMat(),
    0,
    0,
    0,
    h
  );
  put(
    new THREE.TubeGeometry(
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0.4, 0.2),
        new THREE.Vector3(0, 1.1, 0.2),
        new THREE.Vector3(0, 1.3, 0.85)
      ),
      10,
      0.08,
      7
    ),
    strawMat(),
    0,
    0,
    0,
    h
  );
}

// bula molik: sanggul dengan hiasan kepala emas
function bulaMolik({ put, both }) {
  put(combedHair(0), hairMat(), 0, 0.03, -0.045);
  put(ball(0.3, 14, 12), hairMat(), 0, 0.78, -0.18);
  put(new THREE.TorusGeometry(0.46, 0.06, 8, 24, PI), metal(GOLD), 0, 0.86, 0.36).rotation.z = PI;
  both((s) => put(ball(0.09, 8, 8), metal(GOLD), s * 0.63, -0.18, -0.01));
}

// destar: ikat kepala tenun
function destar({ shirt, accent, put, hair, band }) {
  hair();
  band(0.65, 0.24, 0.32, sashMat(accent, shirt));
  put(new THREE.ConeGeometry(0.2, 0.5, 4), mat(accent), 0.3, 0.66, 0.4).rotation.z = -0.5;
}

// helm zirah
function armourHelmet({ shirt, accent, put, both }) {
  put(ball(0.73, 26, 16, 0, 7, 0, 1.3), metal(accent), 0, 0.04, 0);
  put(ball(0.74, 26, 12, PI * 0.86, PI * 1.28, 1.2, 1.15), metal(accent, { side: 2 }), 0, 0.04, 0);
  const c = put(new THREE.BoxGeometry(0.13, 0.3, 1.15), metal(shirt), 0, 0.7, -0.05);
  c.rotation.x = -0.12;
  both((s) => {
    const e = put(
      new THREE.CylinderGeometry(0.19, 0.19, 0.12, 16),
      metal(shirt),
      s * 0.73,
      0.02,
      0
    );
    e.rotation.z = PI / 2;
  });
}

// helm bertanduk
function hornedHelmet({ put, both, band, hair }) {
  hair(1.08);
  put(ball(0.71, 26, 14, 0, 7, 0, 1.32), metal(STEEL), 0, 0.05, -0.02);
  band(0.72, 0.14, 0.2, metal(GOLD));
  put(new THREE.BoxGeometry(0.1, 0.34, 0.08), metal(GOLD), 0, 0.08, 0.67);
  both((s) =>
    put(
      new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(s * 0.62, 0.32, 0),
          new THREE.Vector3(s * 1.25, 0.38, 0),
          new THREE.Vector3(s * 1.16, 1.02, 0.1)
        ),
        10,
        0.11,
        8
      ),
      mat(0xf3e6cc)
    )
  );
}

// topi penyihir
function wizardHat({ shirt, accent, head, put, hair }) {
  hair(1.4);
  const h = new THREE.Group();
  h.position.y = 0.38;
  h.rotation.x = -0.14;
  head.add(h);
  put(
    lathe([
      [0, 1.75],
      [0.1, 1.5],
      [0.3, 0.85],
      [0.6, 0.1],
      [1.2, 0],
      [1.22, -0.05],
      [0.58, 0.02]
    ]),
    mat(shirt, { side: 2 }),
    0,
    0,
    0,
    h
  );
  const b = put(
    new THREE.CylinderGeometry(0.56, 0.63, 0.17, 26, 1, true),
    mat(accent),
    0,
    0.15,
    0,
    h
  );
  b.material = mat(accent, { side: 2 });
  put(new THREE.OctahedronGeometry(0.13), flatMat(0xffe9a8), 0, 0.17, 0.62, h);
}

// topi bajak laut
function pirateHat({ accent, put, both, hair }) {
  hair(1.45);
  const s = new THREE.Shape();
  s.moveTo(-1.05, 0.22);
  s.quadraticCurveTo(-0.5, 0.28, -0.42, 0.7);
  s.quadraticCurveTo(0, 1.08, 0.42, 0.7);
  s.quadraticCurveTo(0.5, 0.28, 1.05, 0.22);
  s.quadraticCurveTo(0, -0.02, -1.05, 0.22);
  const h = put(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.5,
      bevelEnabled: true,
      bevelSize: 0.06,
      bevelThickness: 0.08,
      bevelSegments: 2
    }),
    mat(accent),
    0,
    0.18,
    -0.12
  );
  h.rotation.x = -0.1;
  put(ball(0.13, 12, 10), mat(0xfff6e6), 0, 0.72, 0.46);
  both((q) => {
    const b = put(new THREE.CapsuleGeometry(0.03, 0.34, 3, 6), mat(0xfff6e6), 0, 0.55, 0.5);
    b.rotation.z = q * 1.1;
  });
}

// tudung
function hood({ accent, put }) {
  put(ball(0.78, 26, 18, PI * 0.8, PI * 1.4, 0, 2.5), mat(accent, { side: 2 }), 0, 0.04, -0.03);
  put(new THREE.ConeGeometry(0.3, 0.5, 12), mat(accent), 0, 0.7, -0.35).rotation.x = -0.9;
  put(new THREE.TorusGeometry(0.55, 0.16, 8, 22), mat(accent), 0, -0.72, 0.02).rotation.x = PI / 2;
}

// mahkota
function crown({ accent, put, band, longHair }) {
  longHair();
  const c = band(0.5, 0.22, 0.66, metal(GOLD, { side: 2 }));
  c.position.z = -0.02;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2;
    put(
      new THREE.ConeGeometry(0.13, 0.34, 4),
      metal(GOLD),
      Math.sin(a) * 0.5,
      0.9,
      Math.cos(a) * 0.5 - 0.02
    );
  }
  put(ball(0.09, 10, 8), mat(accent), 0, 0.68, 0.5);
}

// helm antariksa
function spaceHelmet({ accent, put, both, hair }) {
  hair();
  put(
    ball(0.92, 28, 20),
    flatMat(0xcfeaf5, { transparent: true, opacity: 0.26, depthWrite: false }),
    0,
    0.02,
    0
  );
  put(new THREE.TorusGeometry(0.72, 0.13, 10, 28), mat(accent), 0, -0.62, 0).rotation.x = PI / 2;
  both((s) => {
    const e = put(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 14), mat(accent), s * 0.9, 0.02, 0);
    e.rotation.z = PI / 2;
  });
}

// antena
function antennae({ skin, accent, put, both }) {
  both((s) => {
    const a = put(new THREE.CylinderGeometry(0.035, 0.05, 0.6, 8), skinMat(skin), s * 0.3, 0.82, 0);
    a.rotation.z = -s * 0.3;
    put(ball(0.13, 12, 10), mat(accent), s * 0.4, 1.14, 0);
  });
}

// botak
function bald() {}

// ikat pendekar: rambut dikuncir rendah, ikat kepala tenun bersimpul di samping
function fighterBand({ shirt, accent, put, hair, band }) {
  hair(1.42);
  const q = put(new THREE.CapsuleGeometry(0.15, 0.75, 5, 12), hairMat(), 0.42, -0.55, -0.38);
  q.rotation.set(0.15, 0, 0.3);
  put(new THREE.TorusGeometry(0.15, 0.05, 8, 16), metal(GOLD), 0.34, -0.22, -0.42).rotation.x =
    PI / 2;
  const cloth = sashMat(accent, shirt);
  const b = band(0.67, 0.2, 0.3, cloth);
  b.rotation.z = 0.08;
  put(ball(0.12, 12, 10), mat(accent), 0.66, 0.36, 0.06);
  [0, 1].forEach((i) => {
    const e = put(
      new THREE.PlaneGeometry(0.17, 0.55),
      cloth,
      0.8 + i * 0.1,
      0.1 + i * 0.06,
      0.02 - i * 0.08
    );
    e.rotation.set(0, 0.5, 0.3 + i * 0.35);
  });
}

// helm layar: kubah dengan sirip seperti ikan layar dan kerang di telinga
function sailHelmet({ shirt, accent, put, both, band }) {
  put(ball(0.73, 28, 18, 0, 7, 0, 1.36), metal(accent), 0, 0.04, -0.02);
  put(
    ball(0.735, 26, 12, PI * 0.92, PI * 1.16, 1.3, 1.05),
    metal(accent, { side: 2 }),
    0,
    0.04,
    -0.02
  );
  band(0.74, 0.13, 0.2, sashMat(shirt, accent));
  const s = new THREE.Shape();
  s.moveTo(0.42, 0.5);
  s.quadraticCurveTo(0.3, 1.02, -0.02, 1.3);
  s.quadraticCurveTo(-0.06, 1.12, -0.24, 1.2);
  s.quadraticCurveTo(-0.28, 1.0, -0.48, 1.02);
  s.quadraticCurveTo(-0.5, 0.82, -0.74, 0.74);
  s.quadraticCurveTo(-0.7, 0.4, -0.62, 0.2);
  s.closePath();
  put(
    new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }),
    metal(shirt),
    -0.035,
    0,
    0
  ).rotation.y = -PI / 2;
  both((q) =>
    [-1, 0, 1].forEach((i) => {
      const e = put(
        new THREE.ConeGeometry(0.13, 0.52, 8),
        metal(i ? shirt : accent),
        q * 0.82,
        0.06 + i * 0.17,
        -0.12
      );
      e.rotation.set(0, 0, -q * (PI / 2 - i * 0.5));
      e.scale.z = 0.5;
    })
  );
}

// Urutannya sama dengan pilihan 'Kepala' di avatar/avatar.js.
const HEADGEAR = [
  hairOnly,
  ({ longHair }) => longHair(),
  strawHat,
  bulaMolik,
  destar,
  armourHelmet,
  hornedHelmet,
  wizardHat,
  pirateHat,
  hood,
  crown,
  spaceHelmet,
  antennae,
  bald,
  fighterBand,
  sailHelmet,
  flameHair
];

export function addHeadgear(parts) {
  const { headgear, face, put, woman } = parts;
  const hair = (len = 1.35) =>
    put(hairCap(len), hairMat(face === 5 && headgear !== 0 ? 0xd9d3c6 : HAIR), 0, 0.03, -0.045);
  const band = (r, h, y, m) =>
    put(new THREE.CylinderGeometry(r, r + 0.02, h, 26, 1, true), m, 0, y, 0);
  const longHair = () => {
    if (woman) {
      put(combedHair(1), hairMat(), 0, 0.03, -0.045);
      return;
    }
    hair(1.45);
    put(longHairShape(), hairMat(), 0, -0.3, -0.3);
  };
  HEADGEAR[headgear]({ ...parts, hair, band, longHair });
}
