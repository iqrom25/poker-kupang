// Membangun tokoh 3D setengah badan dari data avatar. Tokoh menghadap +z, kepala berjari-jari sekitar 0,62.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from '../avatar/avatar.js';
import { ikatBand, pen } from './cards.js';
import { surface, relief } from './gfx.js';

const FELT = { scale: [0.9, 0.9, 0.9], bump: 0.16, tint: 0.1, own: true }; // tekstur halus yang ikut bergerak bersama tokoh
const mats = new Map();
const sashes = new Map();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) {
    mats.set(k, surface(new THREE.MeshLambertMaterial({ color, ...o }), FELT));
  }
  return mats.get(k);
};
const flatMat = (color, o = {}) => {
  const k = 'b' + color + JSON.stringify(o);
  if (!mats.has(k)) {
    mats.set(k, new THREE.MeshBasicMaterial({ color, ...o }));
  }
  return mats.get(k);
};
function sashMat(a, b) {
  const k = a + ',' + b;
  if (!sashes.has(k)) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 64;
    ikatBand(
      pen(c),
      0,
      0,
      512,
      64,
      [hex(a), a === 0xe2a72e ? '#fffaf0' : '#e2a72e', hex(b === a ? 0x1d2740 : b)],
      64
    );
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    sashes.set(k, relief(new THREE.MeshLambertMaterial({ map: t, side: 2 }), 0.8));
  }
  return sashes.get(k);
}
const V2 = (a) => a.map((p) => new THREE.Vector2(...p));
const lathe = (p, n = 28, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(V2(p), n, a, l);
const ball = (r, w = 22, h = 16, ...o) => new THREE.SphereGeometry(r, w, h, ...o);
const PI = Math.PI;
const GOLD = 0xe2a72e;
const HAIR = 0x20150f;
const STEEL = 0xaeb9c2;

// Satu helai lebar melengkung seperti daun lontar pada sasando: merah bara di pangkal, jingga, lalu toska di ujung.
const FIRE = [0x8f1d1a, 0xd8452a, 0xf0913a, 0x2fc4b8].map((c) => new THREE.Color(c));
function leaf(len, width, bend) {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 12);
  const p = geo.attributes.position;
  const col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const t = p.getY(i) + 0.5;
    const k = t ** 1.35 * 2.999;
    const f = Math.floor(k);
    p.setXYZ(
      i,
      u *
        width *
        (0.45 + 0.55 * Math.sin(Math.min(1, t * 1.25) * PI * 0.5)) *
        Math.sqrt(1 - t ** 5) +
        bend * t * t,
      t * len,
      -0.22 * t * t - 0.07 * Math.abs(u) * (1 - t * 0.5)
    );
    c.copy(FIRE[f])
      .lerp(FIRE[f + 1], k - f)
      .multiplyScalar(1 - 0.22 * Math.abs(u));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

export function buildPerson(avatar) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar);
  const skin = SKINS[sk][1];
  const shirt = COLORS[sh][1];
  const accent = COLORS[ac][1];
  const g = new THREE.Group();
  const head = new THREE.Group();
  head.position.y = 2.4;
  g.add(head);
  g.userData.head = head;
  const put = (geo, m, x = 0, y = 0, z = 0, p = head) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const body = (geo, m, x, y, z) => put(geo, m, x, y, z, g);
  const both = (f) => [-1, 1].forEach(f);
  const dark = flatMat(0x160d08);

  // badan, tangan, leher
  body(
    lathe([
      [0, -0.9],
      [1.05, -0.9],
      [1.1, 0.1],
      [1.02, 0.8],
      [0.82, 1.35],
      [0.4, 1.68],
      [0, 1.72]
    ]),
    mat(shirt)
  ).scale.z = 0.72;
  body(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 12), mat(skin), 0, 1.8, 0);
  both((s) => {
    const a = body(new THREE.CapsuleGeometry(0.2, 0.95, 4, 10), mat(shirt), s * 0.98, 0.72, 0.5);
    a.rotation.set(-1.05, 0, s * 0.32);
    body(
      ball(0.23, 12, 10),
      mat(outfit === 2 || outfit === 6 ? accent : skin),
      s * 0.72,
      0.98,
      1.12
    );
  });
  if (outfit === 0) {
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
  if (outfit === 1) {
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
    both((s) => body(ball(0.12, 12, 8), mat(GOLD), s * 0.42, 1.52, 0.42));
  }
  if (outfit === 2) {
    both((s) => {
      body(ball(0.42, 18, 10, 0, 7, 0, 1.6), mat(accent), s * 0.92, 1.12, 0.08);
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
      mat(accent, { side: 2 }),
      0,
      0,
      0.03
    );
    o.scale.z = 0.78;
    const d = body(
      new THREE.CylinderGeometry(0.17, 0.17, 0.1, 6),
      flatMat(0xffe9a8),
      0,
      1.02,
      0.87
    );
    d.rotation.x = PI / 2 - 0.2;
  }
  if (outfit === 3) {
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
    a.position.z = 1.0;
    b.position.z = 1.03;
  }

  if (outfit === 5) {
    // baju silat: kerah menyilang, ikat pinggang tenun dengan ujung menjuntai
    const cloth = sashMat(accent, shirt);
    both((s) => {
      const o = body(
        new THREE.CapsuleGeometry(0.075, 0.74, 4, 10),
        mat(accent),
        s * 0.2,
        1.15,
        0.61
      );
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
      const c = body(
        new THREE.TorusGeometry(0.215, 0.06, 8, 16),
        mat(accent),
        s * 0.78,
        0.87,
        0.93
      );
      c.rotation.set(0.5, 0, 0);
    });
  }
  if (outfit === 6) {
    // zirah kerang: pelindung bahu berlapis seperti kerang dan pita tenun di dada
    both((s) =>
      [0, 1, 2].forEach((i) => {
        const o = body(
          ball(0.47 - i * 0.04, 18, 8, 0, 7, 0, 1.25),
          mat(i % 2 ? shirt : accent),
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
      mat(accent, { side: 2 }),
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
    body(new THREE.TorusGeometry(0.46, 0.13, 8, 22), mat(shirt), 0, 1.68, 0).rotation.x = PI / 2;
  }

  // kepala
  put(ball(0.62, 24, 18), mat(skin)).scale.set(0.95, 1.06, 0.95);
  if (![5, 9, 11, 12, 15].includes(headgear)) {
    both((s) => put(ball(0.13, 10, 8), mat(skin), s * 0.6, 0, 0));
  }
  const hair = (len = 1.35) =>
    put(
      ball(0.67, 22, 16, 0, 7, 0, len),
      mat(face === 5 && headgear !== 0 ? 0xe8e3d8 : HAIR),
      0,
      0.04,
      -0.05
    );
  const band = (r, h, y, m) =>
    put(new THREE.CylinderGeometry(r, r + 0.02, h, 26, 1, true), m, 0, y, 0);
  const longHair = () => {
    hair(1.45);
    const o = put(new THREE.CapsuleGeometry(0.48, 0.75, 6, 14), mat(HAIR), 0, -0.35, -0.34);
    o.scale.z = 0.55;
  };
  [
    () => hair(),
    longHair,
    () => {
      // ti'i langga, topi lontar dari Rote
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
        mat(0xdca640, { side: 2 }),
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
        mat(GOLD),
        0,
        0,
        0,
        h
      );
    },
    () => {
      hair(1.45);
      put(ball(0.3, 14, 12), mat(HAIR), 0, 0.78, -0.18);
      put(new THREE.TorusGeometry(0.46, 0.06, 8, 24, PI), mat(GOLD), 0, 0.86, 0.36).rotation.z = PI;
      both((s) => put(ball(0.09, 8, 8), mat(GOLD), s * 0.64, -0.2, 0.08));
    },
    () => {
      hair();
      band(0.65, 0.24, 0.32, sashMat(accent, shirt));
      put(new THREE.ConeGeometry(0.2, 0.5, 4), mat(accent), 0.3, 0.66, 0.4).rotation.z = -0.5;
    },
    () => {
      put(ball(0.73, 26, 16, 0, 7, 0, 1.3), mat(accent), 0, 0.04, 0);
      put(
        ball(0.74, 26, 12, PI * 0.86, PI * 1.28, 1.2, 1.15),
        mat(accent, { side: 2 }),
        0,
        0.04,
        0
      );
      const c = put(new THREE.BoxGeometry(0.13, 0.3, 1.15), mat(shirt), 0, 0.7, -0.05);
      c.rotation.x = -0.12;
      both((s) => {
        const e = put(
          new THREE.CylinderGeometry(0.19, 0.19, 0.12, 16),
          mat(shirt),
          s * 0.73,
          0.02,
          0
        );
        e.rotation.z = PI / 2;
      });
    },
    () => {
      put(ball(0.71, 26, 14, 0, 7, 0, 1.32), mat(STEEL), 0, 0.05, -0.02);
      band(0.72, 0.14, 0.2, mat(GOLD));
      put(new THREE.BoxGeometry(0.1, 0.34, 0.08), mat(GOLD), 0, 0.08, 0.67);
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
    },
    () => {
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
    },
    () => {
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
    },
    () => {
      put(ball(0.78, 26, 18, PI * 0.8, PI * 1.4, 0, 2.5), mat(accent, { side: 2 }), 0, 0.04, -0.03);
      put(new THREE.ConeGeometry(0.3, 0.5, 12), mat(accent), 0, 0.7, -0.35).rotation.x = -0.9;
      put(new THREE.TorusGeometry(0.55, 0.16, 8, 22), mat(accent), 0, -0.72, 0.02).rotation.x =
        PI / 2;
    },
    () => {
      longHair();
      const c = band(0.5, 0.22, 0.66, mat(GOLD, { side: 2 }));
      c.position.z = -0.02;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2;
        put(
          new THREE.ConeGeometry(0.13, 0.34, 4),
          mat(GOLD),
          Math.sin(a) * 0.5,
          0.9,
          Math.cos(a) * 0.5 - 0.02
        );
      }
      put(ball(0.09, 10, 8), mat(accent), 0, 0.68, 0.5);
    },
    () => {
      hair();
      put(
        ball(0.92, 28, 20),
        flatMat(0xcfeaf5, { transparent: true, opacity: 0.26, depthWrite: false }),
        0,
        0.02,
        0
      );
      put(new THREE.TorusGeometry(0.72, 0.13, 10, 28), mat(accent), 0, -0.62, 0).rotation.x =
        PI / 2;
      both((s) => {
        const e = put(
          new THREE.CylinderGeometry(0.17, 0.17, 0.16, 14),
          mat(accent),
          s * 0.9,
          0.02,
          0
        );
        e.rotation.z = PI / 2;
      });
    },
    () =>
      both((s) => {
        const a = put(new THREE.CylinderGeometry(0.035, 0.05, 0.6, 8), mat(skin), s * 0.3, 0.82, 0);
        a.rotation.z = -s * 0.3;
        put(ball(0.13, 12, 10), mat(accent), s * 0.4, 1.14, 0);
      }),
    () => {},
    () => {
      // ikat pendekar: rambut dikuncir rendah, ikat kepala tenun bersimpul di samping
      hair(1.42);
      const q = put(new THREE.CapsuleGeometry(0.15, 0.75, 5, 12), mat(HAIR), 0.42, -0.55, -0.38);
      q.rotation.set(0.15, 0, 0.3);
      put(new THREE.TorusGeometry(0.15, 0.05, 8, 16), mat(GOLD), 0.34, -0.22, -0.42).rotation.x =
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
    },
    () => {
      // helm layar: kubah dengan sirip seperti ikan layar dan kerang di telinga
      put(ball(0.73, 28, 18, 0, 7, 0, 1.36), mat(accent), 0, 0.04, -0.02);
      put(
        ball(0.735, 26, 12, PI * 0.92, PI * 1.16, 1.3, 1.05),
        mat(accent, { side: 2 }),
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
        mat(shirt),
        -0.035,
        0,
        0
      ).rotation.y = -PI / 2;
      both((q) =>
        [-1, 0, 1].forEach((i) => {
          const e = put(
            new THREE.ConeGeometry(0.13, 0.52, 8),
            mat(i ? shirt : accent),
            q * 0.82,
            0.06 + i * 0.17,
            -0.12
          );
          e.rotation.set(0, 0, -q * (PI / 2 - i * 0.5));
          e.scale.z = 0.5;
        })
      );
    },
    () => {
      // rambut api sasando: helai lebar berlapis yang membuka seperti kipas daun lontar
      put(ball(0.67, 22, 16, 0, 7, 0, 1.38), mat(0x8f1d1a), 0, 0.04, -0.05);
      const m = flatMat(0xffffff, { vertexColors: true, side: 2 });
      // [jumlah, sudut kiri, sudut kanan, panjang, lebar, z]; semua melengkung ke arah yang sama, jadi seperti api tertiup angin laut
      [
        [8, -1.5, 1.9, 0.98, 0.33, -0.34],
        [7, -1.25, 1.6, 0.74, 0.3, -0.16],
        [5, -0.95, 1.15, 0.5, 0.27, 0.04]
      ].forEach(([n, from, to, len, w, z]) => {
        for (let i = 0; i < n; i++) {
          const a = from + ((to - from) * i) / (n - 1);
          const o = put(
            leaf(len * (i % 2 ? 0.86 : 1), w, 0.3),
            m,
            Math.sin(a) * 0.42,
            0.1 + Math.cos(a) * 0.44,
            z - (i % 2) * 0.04
          );
          o.rotation.set(-0.15, 0, -a);
        }
      });
      // poni
      [
        [-0.3, 0.5],
        [-0.02, 0.56],
        [0.27, 0.46]
      ].forEach(([x, len], i) =>
        put(leaf(len, 0.2, -0.16), m, x, 0.66 - Math.abs(x) * 0.25, 0.24).rotation.set(
          2.5,
          0,
          -0.25 - i * 0.12
        )
      );
    }
  ][headgear]();

  // wajah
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
  [
    () => {
      eyes(dark);
      smile();
    },
    () => {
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
    },
    () => {
      strip(mat(accent, { side: 2 }), 1.22, 0.46, 0.64);
      both((s) => {
        const e = put(ball(0.1, 12, 8), flatMat(0xffffff), s * 0.21, 0.06, 0.57);
        e.scale.set(1.25, 0.75, 0.5);
        e.rotation.z = s * 0.25;
      });
      smile();
    },
    () => {
      eyes(dark);
      strip(mat(shirt, { side: 2 }), 1.6, 1.1, 0.65);
    },
    () => {
      strip(mat(0x2b2830, { side: 2 }), 1.2, 0.5, 0.645);
      strip(flatMat(0x7fe3f0, { side: 2 }), 1.36, 0.17, 0.66);
      if (headgear !== 5) {
        smile();
      } else {
        strip(mat(accent, { side: 2 }), 1.75, 0.8, 0.64);
      }
    },
    () => {
      eyes(dark);
      const w = mat(headgear === 0 ? HAIR : 0xe8e3d8);
      const b = put(ball(0.42, 16, 12), w, 0, -0.42, 0.3);
      b.scale.set(1, headgear === 7 ? 1.6 : 0.95, 0.75);
      both((s) => {
        const m = put(new THREE.CapsuleGeometry(0.065, 0.2, 4, 8), w, s * 0.13, -0.13, 0.6);
        m.rotation.z = s * 1.15;
      });
    },
    () => {
      put(ball(0.075, 12, 10), dark, 0.21, 0.06, 0.56);
      const l = put(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 16), dark, -0.21, 0.06, 0.57);
      l.rotation.set(PI / 2, 0, 0.2);
      const t = put(new THREE.TorusGeometry(0.63, 0.025, 6, 36), dark, 0, 0.1, 0);
      t.rotation.set(PI / 2, 0.16, 0);
      smile();
    },
    () => {
      eyes(dark);
      smile();
      both((s) => {
        const m = put(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), mat(HAIR), s * 0.14, -0.1, 0.6);
        m.rotation.z = s * 1.2;
      });
    },
    () => {
      // topeng selam: pelat dengan dua kaca bundar dan celah napas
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
  ][face]();
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.material.transparent;
    }
  });
  return g;
}
export const disposePerson = (g) => g.traverse((o) => o.geometry?.dispose()); // bahan dipakai bersama, jadi hanya bentuknya yang dibuang
