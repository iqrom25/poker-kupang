// Arena: semua yang ada di sekeliling meja. Tiap arena mengisi satu Group dan mengembalikan cahaya serta animasinya.
// Lantai tempat duduk ada di y = -1,7. Kamera melihat ke arah -z; satu satuan kira-kira 33 cm.
import * as THREE from 'three';
import { ikatBand, pen } from './cards.js';
import { surface, relief, water } from './gfx.js';

const FLOOR = -1.7;
const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FONT = '"Lilita One",Impact,sans-serif';

function kit() {
  // alat bantu; semua bentuk dan bahan masuk ke satu Group supaya mudah dibuang
  const G = new THREE.Group();
  const mats = new Map();
  const id = (o) =>
    Object.entries(o)
      .map(([a, v]) => a + (v?.uuid ?? v))
      .join();
  // Semua bahan mendapat noise halus. fx = pengaturan surface(); dent = kedalaman normal map dari gambarnya.
  const mat = (color, o = {}, fx = {}, dent = 0) => {
    const k = color + id(o) + JSON.stringify(fx);
    if (!mats.has(k)) {
      const m = surface(new THREE.MeshLambertMaterial({ color, ...o }), fx);
      mats.set(k, dent ? relief(m, dent) : m);
    }
    return mats.get(k);
  };
  const glow = (color, o = {}) => {
    const k = 'g' + color + id(o);
    if (!mats.has(k)) {
      mats.set(k, new THREE.MeshBasicMaterial({ color, ...o }));
    }
    return mats.get(k);
  };
  const tex = (w, h, draw, repeat) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(pen(c), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(...repeat);
    }
    return t;
  };
  const add = (geo, m, x = 0, y = 0, z = 0, p = G) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial;
    p.add(o);
    return o;
  };
  const box = (w, h, d, c, x, y, z, p) =>
    add(new THREE.BoxGeometry(w, h, d), c.isMaterial ? c : mat(c), x, y, z, p);
  const pole = (r, h, c, x, y, z, p) =>
    add(new THREE.CylinderGeometry(r, r, h, 10), c.isMaterial ? c : mat(c), x, y, z, p);
  const ball = (r, c, x, y, z, p) =>
    add(new THREE.SphereGeometry(r, 16, 12), c.isMaterial ? c : mat(c), x, y, z, p);
  const flat = (w, h, m, x, y, z, ry = 0) => {
    const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z);
    o.rotation.y = ry;
    o.castShadow = false;
    return o;
  };
  const ground = (w, d, m, y, z = 0) => {
    const o = flat(w, d, m, 0, y, z);
    o.rotation.x = -PI / 2;
    return o;
  };
  // satu sisi: tidak terlihat dari atas
  const ceiling = (w, d, m, y, z = 0) => {
    const o = flat(w, d, m, 0, y, z);
    o.rotation.x = PI / 2;
    o.receiveShadow = false;
    o.layers.set(1);
    return o;
  };
  const group = (x, y, z, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    G.add(g);
    return g;
  };
  const sky = (stops, clouds) => {
    const m = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      map: tex(16, 512, (x, w, h) => {
        const g = x.createLinearGradient(0, 0, 0, h * 0.52);
        stops.forEach(([a, c]) => g.addColorStop(a, c));
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
      })
    });
    add(new THREE.SphereGeometry(150, 32, 16), clouds ? surface(m, { clouds }) : m);
  };
  // ambient occlusion di sudut tembok dan lantai: satu jalur gelap di lantai, satu di tembok
  let fade = null;
  const corner = (w, x, z, ry = 0, y = FLOOR, dark = 0.3) => {
    fade ??= new THREE.MeshBasicMaterial({
      color: 0x2a1210,
      transparent: true,
      opacity: dark,
      depthWrite: false,
      alphaMap: tex(4, 64, (c, a, h) => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#000');
        g.addColorStop(0.6, '#3a3a3a');
        g.addColorStop(1, '#fff');
        c.fillStyle = g;
        c.fillRect(0, 0, a, h);
      })
    });
    const g = group(x, y, z, ry);
    add(new THREE.PlaneGeometry(w, 2.2), fade, 0, 1.1, 0.02, g);
    const down = add(new THREE.PlaneGeometry(w, 2.6), fade, 0, 0.035, 1.3, g);
    down.rotation.set(-PI / 2, 0, PI);
    down.scale.x = -1;
    down.material = fade.clone();
    down.material.side = THREE.DoubleSide;
  };
  const hills = (list) => {
    for (const [x, w, h, c] of list) {
      add(new THREE.SphereGeometry(1, 24, 12), glow(c), x, -3, -125).scale.set(w, h, 3);
    }
  };
  const palms = (list, base, tone = 1) => {
    // pohon lontar
    const leaf = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1.9, 7, -0.75, 1.5),
      new THREE.MeshLambertMaterial({ color: 0x4d7a35, side: 2 }),
      list.length * 18
    );
    const D = new THREE.Object3D();
    let li = 0;
    for (const [x, z, h, t] of list) {
      const g = group(x, base, z);
      g.rotation.z = t;
      add(new THREE.CylinderGeometry(0.24, 0.42, h, 9), mat(0x74513c), 0, h / 2, 0, g);
      g.updateMatrixWorld();
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4;
        const e = 1.25 - i * 0.115;
        D.position.set(
          Math.cos(a) * Math.cos(e) * 0.5,
          h + Math.sin(e) * 0.5,
          Math.sin(a) * Math.cos(e) * 0.5
        );
        D.rotation.set(0, -a, 0);
        D.rotateZ(e);
        D.rotateX(0.5);
        D.updateMatrix();
        leaf.setMatrixAt(li++, D.matrix.premultiply(g.matrixWorld));
        leaf.setColorAt(
          li - 1,
          new THREE.Color().setHSL(0.26 - i * 0.004, 0.45, (0.4 - i * 0.011) * tone)
        );
      }
    }
    G.add(leaf);
  };
  const banana = (x, z, base, s = 1, c = 0x4f8f3a) => {
    // pohon pisang
    const g = group(x, base, z, x);
    g.scale.setScalar(s);
    add(new THREE.CylinderGeometry(0.22, 0.34, 4, 9), mat(0x7f9a55), 0, 2, 0, g);
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.1);
    sh.quadraticCurveTo(1.6, -0.75, 3.6, 0);
    sh.quadraticCurveTo(1.6, 0.75, 0, 0.1);
    const geo = new THREE.ShapeGeometry(sh, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, -((p.getX(i) / 3.6) ** 2) * 1.5);
    }
    geo.rotateX(-PI / 2);
    geo.computeVertexNormals();
    for (let i = 0; i < 7; i++) {
      const l = add(geo, mat(c, { side: 2 }), 0, 3.9, 0, g);
      l.rotation.set(0, i * 0.9, 0.75 - (i % 3) * 0.3, 'YXZ');
    }
  };
  const pot = (x, z, color, plant, s = 1) => {
    // tanaman pot
    const g = group(x, FLOOR, z);
    g.scale.setScalar(s);
    add(new THREE.CylinderGeometry(0.75, 0.5, 1.1, 16), mat(color), 0, 0.55, 0, g);
    pole(0.8, 0.16, color, 0, 1.12, 0, g);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4;
      const l = add(
        new THREE.ConeGeometry(0.2, 1.9 + (i % 3) * 0.4, 5),
        mat(plant),
        Math.cos(a) * 0.35,
        2,
        Math.sin(a) * 0.35,
        g
      );
      l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      l.scale.z = 0.35;
    }
    return g;
  };
  const lamps = (pts, color = 0xffe9a8) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = V(...pts[i]);
      const b = V(...pts[i + 1]);
      const line = Array.from({ length: 15 }, (_, k) =>
        a
          .clone()
          .lerp(b, k / 14)
          .setY(a.y + ((b.y - a.y) * k) / 14 - Math.sin((k / 14) * PI) * 1.5)
      );
      G.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(line),
          new THREE.LineBasicMaterial({ color: 0x4a2c1c })
        )
      );
      line.forEach(
        (p, k) =>
          k % 2 && add(new THREE.SphereGeometry(0.15, 10, 8), glow(color), p.x, p.y - 0.16, p.z)
      );
    }
  };
  return {
    G,
    mat,
    glow,
    tex,
    add,
    box,
    pole,
    ball,
    flat,
    ground,
    ceiling,
    group,
    sky,
    hills,
    palms,
    banana,
    pot,
    lamps,
    corner
  };
}

// serat kayu memanjang
const GRAIN = { scale: [0.1, 0.5, 1.1], bump: 0.22, tint: 0.16 };
// rumput
const GRASS = { scale: [0.5, 0.5, 0.5], bump: 0.7, tint: 0.3 };
const tiles =
  (a, b, line, n = 8) =>
  (x, w) => {
    const s = w / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        x.fillStyle = (i + j) % 2 ? a : b;
        x.fillRect(i * s, j * s, s, s);
      }
    }
    x.strokeStyle = line;
    x.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      x.strokeRect(i * s, -5, 0, w + 10);
      x.strokeRect(-5, i * s, w + 10, 0);
    }
  };
const planks =
  (cols, line, n = 20) =>
  (x, w, h) => {
    for (let i = 0; i < n; i++) {
      x.fillStyle = cols[(i * 7) % cols.length];
      x.fillRect(0, (i * h) / n, w, h / n);
      x.fillStyle = line;
      x.fillRect(0, (i * h) / n, w, 3);
      x.fillRect((i * 331) % w, (i * h) / n, 3, h / n);
    }
  };

function buildBeach(k) {
  k.sky(
    [
      [0, '#2f8fa3'],
      [0.5, '#7cc0b8'],
      [0.78, '#ffd38a'],
      [0.93, '#ff9a5c'],
      [1, '#f7704a']
    ],
    [0xffe3c0, 0.6]
  );
  k.add(new THREE.CircleGeometry(9, 48), k.glow(0xfff1c4), 14, 8, -135);
  const sea = k.ground(300, 130, water(), -2.2, -79);
  k.ground(
    300,
    60,
    k.mat(0xf0cf95, {}, { scale: [0.22, 0.22, 0.42], bump: 0.55, tint: 0.16 }),
    -2.1,
    11
  );
  const foam = k.ground(300, 1, k.glow(0xfff6e4, { transparent: true, opacity: 0.85 }), -2.05, -19);
  k.hills([
    [-62, 40, 9, 0x3f7f86],
    [-28, 26, 5, 0x5a9594],
    [62, 48, 11, 0x3a767f]
  ]);
  const boat = k.group(-13, -1.7, -44);
  k.add(
    new THREE.SphereGeometry(1, 16, 8, 0, 7, PI / 2, PI / 2),
    k.mat(0x7d1420, { side: 2 }),
    0,
    0.7,
    0,
    boat
  ).scale.set(3.6, 1.1, 0.9);
  k.pole(0.07, 6, 0x5b3520, 0, 3.4, 0, boat);
  const tri = (a, c) =>
    k.add(
      new THREE.ShapeGeometry(new THREE.Shape(a.map((p) => new THREE.Vector2(...p)))),
      k.glow(c, { side: 2 }),
      0,
      0,
      0,
      boat
    );
  tri(
    [
      [0.15, 1.4],
      [3.1, 1.5],
      [0.15, 6.3]
    ],
    0xfff3dc
  );
  tri(
    [
      [-0.15, 1.5],
      [-2, 1.6],
      [-0.15, 5.4]
    ],
    0xe2a72e
  );
  k.add(
    new THREE.CylinderGeometry(12.5, 12.5, 0.5, 64),
    [
      k.mat(0x6b3d24),
      k.mat(
        0xffffff,
        { map: k.tex(1024, 1024, planks(['#b9794a', '#ad6d40', '#c08352', '#a8683c'], '#7a4727')) },
        GRAIN,
        1.6
      ),
      k.mat(0x6b3d24)
    ],
    0,
    -1.95,
    0
  );
  k.palms(
    [
      [-15, -11, 13, 0.07],
      [-20, -7, 10, 0.12],
      [-11, -16, 10, -0.05],
      [16, -12, 14, -0.08],
      [21, -9, 10.5, -0.13],
      [12.5, -16.5, 9, 0.06]
    ],
    -2.1
  );
  const posts = [
    [-9.5, 6, -6.5],
    [-3.8, 6, -10.6],
    [3.8, 6, -10.6],
    [9.5, 6, -6.5]
  ];
  for (const [x, , z] of posts) {
    k.pole(0.12, 8, 0x5b3520, x, 2.1, z);
  }
  k.lamps(posts);
  return {
    light: [0xfff0dc, 0x9a6a58, 2.1, 0xffd9a0, 2.3, [-9, 15, -5]],
    moving: [sea, foam, boat],
    mirror: { mesh: sea, y: -2.2 },
    update: (t) => {
      foam.position.z = -19 + Math.sin(t * 0.7) * 0.5;
      boat.rotation.z = Math.sin(t * 0.9) * 0.05;
      boat.position.x = -13 + Math.sin(t * 0.05) * 5;
    }
  };
}

function buildSchool(k) {
  // ruang kelas
  k.sky([
    [0, '#4aa3d8'],
    [1, '#dff3f7']
  ]);
  const floor = k.ground(
    34,
    46,
    k.mat(
      0xffffff,
      { map: k.tex(512, 512, tiles('#d9c7a2', '#c9b48b', '#ab9670'), [4.5, 6]) },
      { bump: 0.1, tint: 0.1, mirror: 0.5, blur: 1.6 },
      1.4
    ),
    FLOOR,
    7
  );
  k.ceiling(34, 46, k.mat(0xf7f2e6), 11, 7);
  // tembok sekolah: atas krem, bawah hijau
  const Z = -14.5;
  const wall = 0xf6edd6;
  const low = 0x5aa08c;
  k.flat(34, 13, k.mat(wall), 0, 4.7, Z);
  k.box(34, 4, 0.12, low, 0, 0.3, Z + 0.06);
  k.box(34, 0.16, 0.2, 0x3d7a69, 0, 2.35, Z + 0.1);
  k.corner(34, 0, Z + 0.13);
  for (const s of [-1, 1]) {
    k.corner(46, s * 16.9, 7, (-s * PI) / 2);
  }
  // papan tulis
  k.box(15.4, 6.2, 0.3, 0x9a6236, 0, 5.4, Z + 0.2);
  k.box(15.4, 0.2, 0.8, 0x9a6236, 0, 2.3, Z + 0.5);
  k.flat(
    14.6,
    5.4,
    k.mat(0xffffff, {
      map: k.tex(1024, 380, (x, w, h) => {
        x.fillStyle = '#23513f';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 26; i++) {
          x.fillStyle = 'rgba(255,255,255,.025)';
          x.fillRect(Math.random() * w, Math.random() * h, 260, 24);
        }
        x.fillStyle = '#f4f1e4';
        x.font = '62px ' + FONT;
        x.fillText('Poker Kupang', 44, 84);
        x.strokeStyle = '#f0b93a';
        x.lineWidth = 5;
        x.beginPath();
        x.moveTo(44, 102);
        x.lineTo(400, 98);
        x.stroke();
        x.font = '36px ' + FONT;
        ['5 + 3 + 1 + 0 = 9', '4 x 13 = 52', '3 < K < A < 2'].forEach((t, i) =>
          x.fillText(t, 48, 168 + i * 60)
        );
        x.font = '118px ' + FONT;
        [
          ['♦', '#ff8f7f'],
          ['♣', '#f4f1e4'],
          ['♥', '#ff8f7f'],
          ['♠', '#f4f1e4']
        ].forEach(([s, c], i) => {
          x.fillStyle = c;
          x.fillText(s + '\uFE0E', 560 + i * 108, 236);
        });
      })
    }),
    0,
    5.4,
    Z + 0.37
  );
  [-4, -3.4, 2.2].forEach((x, i) =>
    k.box(0.5, 0.1, 0.1, [0xffffff, 0xffe28a, 0xf6b0b0][i], x, 2.46, Z + 0.6)
  );
  // jam, bendera, lemari buku, meja guru
  const clock = k.pole(0.85, 0.16, 0x24345f, -10.6, 7.6, Z + 0.15);
  clock.rotation.x = PI / 2;
  k.add(new THREE.CircleGeometry(0.72, 28), k.glow(0xffffff), -10.6, 7.6, Z + 0.25);
  const hand = (l, a) => {
    const g = k.group(-10.6, 7.6, Z + 0.28);
    g.rotation.z = a;
    k.box(0.07, l, 0.03, 0x20150f, 0, l / 2, 0, g);
  };
  hand(0.55, -0.5);
  hand(0.38, 1.9);
  const flag = k.group(10.9, FLOOR, Z + 1.3);
  k.pole(0.08, 8.5, 0xe2a72e, 0, 4.25, 0, flag);
  k.ball(0.18, 0xe2a72e, 0, 8.6, 0, flag);
  k.box(2.7, 0.85, 0.06, 0xd0202c, 1.4, 7.9, 0, flag);
  k.box(2.7, 0.85, 0.06, 0xffffff, 1.4, 7.05, 0, flag);
  k.pole(0.6, 0.25, 0x5b3520, 0, 0.12, 0, flag);
  const shelf = k.group(-13.2, FLOOR, Z + 1.1);
  k.box(4.4, 5, 1.3, 0xa56a3a, 0, 2.5, 0, shelf);
  for (let r = 0; r < 3; r++) {
    k.box(4, 1.3, 0.1, 0x6f4322, 0, 0.95 + r * 1.55, 0.63, shelf);
    for (let i = 0; i < 11; i++) {
      const h = 0.8 + ((i * 7 + r * 3) % 4) * 0.11;
      k.box(
        0.27,
        h,
        0.5,
        [0xb3202c, 0x24345f, 0xe2a72e, 0x0f7c86, 0xf3e6cc][(i * 3 + r) % 5],
        -1.75 + i * 0.35,
        0.32 + r * 1.55 + h / 2,
        0.5,
        shelf
      );
    }
  }
  // bangku murid di kiri dan kanan
  const desk = (x, z, ry) => {
    const g = k.group(x, FLOOR, z, ry);
    const w = 0xc08650;
    const d = 0x8c5a30;
    k.box(3.6, 0.18, 1.6, w, 0, 2.3, 0, g);
    k.box(3.4, 0.7, 0.1, d, 0, 1.9, 0.7, g);
    for (const a of [-1.6, 1.6]) {
      for (const b of [-0.6, 0.6]) {
        k.box(0.16, 2.3, 0.16, d, a, 1.15, b, g);
      }
    }
    k.box(3, 0.14, 0.9, w, 0, 1.35, -1.7, g);
    k.box(3, 0.8, 0.12, w, 0, 2.3, -2.15, g);
    for (const a of [-1.35, 1.35]) {
      k.box(0.14, 2.7, 0.14, d, a, 1.35, -2.15, g);
      k.box(0.14, 1.35, 0.14, d, a, 0.67, -1.35, g);
    }
    k.box(0.8, 0.12, 1, [0xb3202c, 0x0f7c86, 0xe2a72e][Math.abs((x * 3) | 0) % 3], 0.6, 2.45, 0, g);
  };
  for (const [x, z] of [
    [-6.4, -11.2],
    [6.2, -11.2],
    [-12.6, -6.6],
    [12.6, -6.6],
    [-13, -0.5],
    [13, -0.5]
  ]) {
    desk(x, z, PI + (x > 0 ? 0.06 : -0.05));
  }
  // jendela
  for (const s of [-1, 1]) {
    const X = s * 17;
    k.flat(46, 13, k.mat(wall), X, 4.7, 7, (-s * PI) / 2);
    k.box(0.12, 4, 46, low, X - s * 0.06, 0.3, 7);
    for (const z of [-9.5, -2.5, 4.5]) {
      k.box(0.3, 4.8, 5.2, 0xffffff, X - s * 0.1, 5.7, z);
      k.flat(4.7, 4.3, k.glow(0xbfe6f2), X - s * 0.28, 5.7, z, (-s * PI) / 2);
      k.box(0.36, 4.4, 0.18, 0xffffff, X - s * 0.16, 5.7, z);
      k.box(0.36, 0.18, 4.8, 0xffffff, X - s * 0.16, 5.7, z);
    }
  }
  for (const x of [-7, 7]) {
    for (const z of [-6, 5]) {
      k.box(0.7, 0.12, 5, k.glow(0xffffff), x, 10.9, z);
    }
  }
  return {
    moving: [floor],
    mirror: { mesh: floor, y: FLOOR },
    light: [0xffffff, 0xc9b48f, 2.1, 0xfff3d6, 1.6, [-8, 15, 4]]
  };
}

function buildGuardPost(k) {
  // malam di pos ronda
  k.sky(
    [
      [0, '#0b1638'],
      [0.6, '#1d2f63'],
      [1, '#4b5f95']
    ],
    [0x5b6da3, 0.45]
  );
  const stars = new Float32Array(420);
  for (let i = 0; i < 140; i++) {
    stars.set(
      [(Math.random() - 0.5) * 230, 8 + Math.random() * 90, -118 - Math.random() * 8],
      i * 3
    );
  }
  G_points(k, stars);
  k.add(new THREE.CircleGeometry(6, 40), k.glow(0xfff4d2), 26, 27, -115);
  k.hills([
    [-55, 50, 13, 0x1a2a55],
    [40, 60, 16, 0x16244b]
  ]);
  k.ground(300, 220, k.mat(0x3f5a48, {}, GRASS), -3.3, -60);
  k.ground(
    300,
    9,
    k.mat(0x565c72, {}, { scale: [0.8, 0.8, 0.8], bump: 0.4, tint: 0.18 }),
    -3.27,
    -25
  );
  for (let i = -6; i < 7; i++) {
    const l = k.flat(3.4, 0.35, k.mat(0xd9d6c4), i * 8, -3.24, -25);
    l.rotation.x = -PI / 2;
  }
  // panggung bambu, tikar, tiang, dinding setengah, atap
  const bamboo = k.tex(
    512,
    512,
    (x, w, h) => {
      for (let i = 0; i < 20; i++) {
        x.fillStyle = ['#d2ab62', '#c79d55', '#dcb870', '#bf934c'][(i * 7) % 4];
        x.fillRect(0, (i * h) / 20, w, h / 20);
        x.fillStyle = 'rgba(70,40,10,.5)';
        x.fillRect(0, (i * h) / 20, w, 3);
        x.fillStyle = 'rgba(90,55,15,.55)';
        x.fillRect((i * 173) % w, (i * h) / 20, 5, h / 20);
        x.fillRect((i * 173 + 260) % w, (i * h) / 20, 5, h / 20);
      }
    },
    [2, 2]
  );
  const floor = k.box(
    23,
    0.4,
    24,
    k.mat(0xffffff, { map: bamboo }, { ...GRAIN, mirror: 0.38, blur: 2 }, 1.8),
    0,
    FLOOR - 0.2,
    1
  );
  k.corner(22, 0, -10.66);
  for (const s of [-1, 1]) {
    k.corner(14, s * 10.96, -3.8, (-s * PI) / 2);
  }
  k.box(23.2, 1.3, 0.3, 0x7a5228, 0, FLOOR - 0.95, -11);
  k.ground(
    15.5,
    15.5,
    k.mat(0xffffff, {
      map: k.tex(512, 512, (x, w) => {
        x.fillStyle = '#d9b878';
        x.fillRect(0, 0, w, w);
        for (let i = 0; i < 64; i++) {
          x.fillStyle = i % 2 ? 'rgba(120,80,30,.22)' : 'rgba(255,240,200,.18)';
          x.fillRect(0, i * 8, w, 4);
        }
        for (const [m, a, b, c] of [
          [14, '#e2a72e', '#7d1420', '#fffaf0'],
          [70, '#0f7c86', '#fffaf0', '#e2a72e']
        ]) {
          for (let r = 0; r < 4; r++) {
            x.save();
            x.translate(w / 2, w / 2);
            x.rotate((r * PI) / 2);
            ikatBand(x, -w / 2 + m, -w / 2 + m, w - m * 2, 40, [a, b, c], 40);
            x.restore();
          }
        }
      })
    }),
    FLOOR + 0.02,
    0
  );
  const wood = 0x8a5d30;
  for (const x of [-11, 11]) {
    k.pole(0.28, 11, wood, x, 3.5, -10.6);
    k.pole(0.28, 11, wood, x, 3.5, 11.5);
  }
  const weave = k.tex(
    256,
    256,
    (x, w) => {
      x.fillStyle = '#b98d4c';
      x.fillRect(0, 0, w, w);
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          x.fillStyle = (i + j) % 2 ? '#d9b36c' : '#a67a3b';
          x.fillRect(i * 32 + 2, j * 32 + 2, 28, 28);
          x.fillStyle = 'rgba(60,35,10,.35)';
          for (let q = 1; q < 4; q++) {
            if ((i + j) % 2) {
              x.fillRect(i * 32 + 2, j * 32 + q * 8, 28, 1.5);
            } else {
              x.fillRect(i * 32 + q * 8, j * 32 + 2, 1.5, 28);
            }
          }
        }
      }
    },
    [9, 1.6]
  );
  k.box(22, 4, 0.25, k.mat(0xffffff, { map: weave }, {}, 1.5), 0, 0.3, -10.8);
  k.box(22.6, 0.3, 0.5, wood, 0, 2.35, -10.8);
  for (const s of [-1, 1]) {
    k.box(0.25, 2.6, 14, k.mat(0xffffff, { map: weave }, {}, 1.5), s * 11.1, -0.4, -3.8);
    k.box(0.5, 0.25, 14, wood, s * 11.1, 0.95, -3.8);
  }
  k.box(22.6, 0.4, 0.4, wood, 0, 8.7, -10.6);
  const roof = k.ceiling(27, 27, k.mat(0x9a6a3c, {}), 9.4, 0);
  roof.rotation.x = PI / 2;
  const rafters = k.group(0, 9.2, 0);
  for (let i = -5; i < 6; i++) {
    k.box(0.22, 0.22, 26, 0x6b4522, i * 2.4, 0, 0, rafters).castShadow = false;
  }
  // papan nama
  k.box(9.6, 1.9, 0.2, 0x24345f, 0, 7.3, -10.5);
  k.flat(9.3, 1.65, k.glow(0xffffff, {}).clone(), 0, 7.3, -10.37).material.map = k.tex(
    720,
    128,
    (x, w, h) => {
      x.fillStyle = '#24345f';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f0b93a';
      x.lineWidth = 6;
      x.strokeRect(8, 8, w - 16, h - 16);
      x.fillStyle = '#fff6e6';
      x.font = '74px ' + FONT;
      x.textAlign = 'center';
      x.fillText('POS RONDA', w / 2, 90);
    }
  );
  // kentongan, lampu, termos dan kopi, sarung, senter
  const slitDrum = k.group(-7.4, 6.6, -9.9);
  k.pole(0.04, 2.2, 0x3a2412, 0, 1, 0, slitDrum);
  k.pole(0.55, 3.2, 0xa5672f, 0, -1.6, 0, slitDrum);
  k.box(0.18, 2, 0.2, 0x2b1708, 0, -1.6, 0.5, slitDrum);
  const drumStick = k.pole(0.12, 1.8, 0xd9b36c, 0.95, -1.2, 0.2, slitDrum);
  drumStick.rotation.z = -0.25;
  for (const [x, z] of [
    [-4.6, -7.6],
    [5.4, -7.6]
  ]) {
    k.pole(0.03, 1.8, 0x20150f, x, 8.5, z);
    k.ball(0.36, k.glow(0xffeeb0), x, 7.4, z);
    k.add(
      new THREE.ConeGeometry(0.95, 0.55, 20, 1, true),
      k.mat(0x2f6b52, { side: 2 }),
      x,
      7.85,
      z
    );
    k.ball(
      0.75,
      k.glow(0xffdf8a, { transparent: true, opacity: 0.2, depthWrite: false }),
      x,
      7.4,
      z
    );
  }
  const tray = k.group(-9, FLOOR, -8.2);
  k.box(2.8, 0.7, 1.8, 0x8a5d30, 0, 0.35, 0, tray);
  k.pole(0.48, 1.7, 0xb3202c, -0.7, 1.55, 0, tray);
  k.pole(0.36, 0.4, 0xe8e3d8, -0.7, 2.55, 0, tray);
  for (const [a, b] of [
    [0.35, 0.3],
    [0.95, -0.3]
  ]) {
    k.pole(0.24, 0.55, 0xdfeff0, a, 0.98, b, tray);
    k.pole(0.2, 0.4, 0x3a1d0c, a, 1.08, b, tray);
  }
  const sar = k.tex(256, 256, (x, w) => {
    x.fillStyle = '#24345f';
    x.fillRect(0, 0, w, w);
    for (let i = 0; i < 6; i++) {
      x.fillStyle = 'rgba(226,167,46,.75)';
      x.fillRect(i * 44, 0, 8, w);
      x.fillRect(0, i * 44, w, 8);
      x.fillStyle = 'rgba(179,32,44,.8)';
      x.fillRect(i * 44 + 16, 0, 14, w);
      x.fillRect(0, i * 44 + 16, w, 14);
    }
  });
  k.box(3.4, 2.6, 0.5, k.mat(0xffffff, { map: sar }), 7.6, 1.35, -10.75);
  // rumah tetangga, pohon pisang, motor
  const house = (x, z, c, lit) => {
    const g = k.group(x, -3.3, z);
    k.box(13, 7, 8, c, 0, 3.5, 0, g);
    const r = k.add(new THREE.ConeGeometry(10.6, 4.4, 4), k.mat(0x6b2f2a), 0, 9.2, 0, g);
    r.rotation.y = PI / 4;
    r.scale.z = 0.75;
    k.box(2, 4.6, 0.1, 0x3a2a24, 0, 2.3, 4.05, g);
    lit.forEach((a) => {
      k.box(2.7, 2.3, 0.1, 0x2a2430, a, 4, 4.03, g);
      k.box(2.3, 1.9, 0.1, k.glow(0xffd77a), a, 4, 4.08, g);
    });
  };
  house(-21, -38, 0x6c7894, [-4, 4]);
  house(1, -42, 0x857a86, [4]);
  house(23, -38, 0x62808a, [-4]);
  k.banana(-15.5, -13, -3.3, 1.5, 0x3f7a45);
  k.banana(16, -14.5, -3.3, 1.7, 0x3a7040);
  k.banana(-23, -17, -3.3, 1.4, 0x3a7040);
  const lampPost = k.group(12, -3.3, -19.5);
  k.pole(0.16, 12, 0x3b4256, 0, 6, 0, lampPost);
  k.box(2.4, 0.16, 0.16, 0x3b4256, -1.1, 12, 0, lampPost);
  k.ball(0.42, k.glow(0xfff0b8), -2.2, 11.7, 0, lampPost);
  const pool = k.add(
    new THREE.CircleGeometry(5, 32),
    k.glow(0xffe29a, { transparent: true, opacity: 0.16, depthWrite: false }),
    9.8,
    -3.22,
    -19.5
  );
  pool.rotation.x = -PI / 2;
  const flies = Array.from({ length: 12 }, (_, i) =>
    k.ball(0.09, k.glow(0xe6ff8a), -16 + i * 2.9, 0, -14 - (i % 4) * 2)
  );
  return {
    moving: [floor, rafters, ...flies],
    mirror: { mesh: floor, y: FLOOR },
    roof: rafters,
    light: [0xb9c6ff, 0x8a5a3a, 1.75, 0xffd08a, 2.3, [3, 15, 3]],
    update: (t) =>
      flies.forEach((f, i) => {
        f.position.y = 1 + Math.sin(t * 0.8 + i * 2) * 1.6;
        f.position.x = -16 + i * 2.9 + Math.sin(t * 0.5 + i) * 1.5;
        f.scale.setScalar(0.6 + Math.abs(Math.sin(t * 2 + i * 1.3)) * 0.8);
      })
  };
}
function G_points(k, pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  k.G.add(
    new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false })
    )
  );
}

function buildTerrace(k) {
  // teras rumah di siang hari
  k.sky(
    [
      [0, '#3f9ed6'],
      [0.7, '#a9dcec'],
      [1, '#eef8ee']
    ],
    [0xffffff, 0.85]
  );
  k.hills([
    [-70, 60, 17, 0x7fae8c],
    [72, 60, 20, 0x74a684]
  ]);
  k.ground(300, 200, k.mat(0x86ab58, {}, GRASS), -2.6, -40);
  k.box(28, 0.9, 30, 0xd8cbb4, 0, FLOOR - 0.47, 3.5);
  const floor = k.ground(
    28,
    30,
    k.mat(
      0xffffff,
      { map: k.tex(512, 512, tiles('#c8643f', '#d9774e', '#a34e30'), [3.5, 3.75]) },
      { bump: 0.12, tint: 0.16, mirror: 0.42, blur: 1.8 },
      1.8
    ),
    FLOOR + 0.01,
    3.5
  );
  const Z = -11.4;
  const wall = 0xf7e3b4;
  k.box(28, 12, 0.4, wall, 0, 4.3, Z);
  k.box(28.1, 1.2, 0.5, 0xa34e30, 0, FLOOR + 0.6, Z + 0.03);
  k.ceiling(30, 24, k.mat(0xfff8e8), 10, 0.5);
  const eaves = k.box(29, 0.7, 0.4, 0x8c4a2a, 0, 9.7, 11.5);
  eaves.castShadow = false;
  k.corner(28, 0, Z + 0.32);
  // pintu dan jendela krepyak
  const frame = 0xffffff;
  const leaf = 0x1f7d7a;
  const slats = (w, h, x, y, z) => {
    k.box(w, h, 0.16, leaf, x, y, z);
    for (let i = 0; i < h / 0.42 - 1; i++) {
      k.box(w - 0.3, 0.12, 0.1, 0x2f9c96, x, y - h / 2 + 0.4 + i * 0.42, z + 0.1);
    }
  };
  k.box(5.2, 8.2, 0.3, frame, 5.6, FLOOR + 4.1, Z + 0.2);
  for (const s of [-1, 1]) {
    slats(2.2, 7.6, 5.6 + s * 1.15, FLOOR + 3.85, Z + 0.4);
    k.ball(0.13, 0xe2a72e, 5.6 + s * 0.25, FLOOR + 3.6, Z + 0.6);
  }
  for (const x of [-6.2, 11.8]) {
    k.box(5, 5.2, 0.3, frame, x, 4, Z + 0.2);
    for (const s of [-1, 1]) {
      slats(2.1, 4.6, x + s * 1.1, 4, Z + 0.4);
    }
    k.box(5.5, 0.28, 0.9, frame, x, 1.3, Z + 0.5);
  }
  const mat_ = k.box(
    4.6,
    0.08,
    2,
    k.mat(0xffffff, {
      map: k.tex(256, 110, (x) =>
        ikatBand(x, 0, 0, 256, 110, ['#1d2740', '#fffaf0', '#b3202c'], 64)
      )
    }),
    5.6,
    FLOOR + 0.06,
    Z + 1.8
  );
  mat_.castShadow = false;
  // tenun bingkai, kursi rotan, sangkar burung, sandal
  k.box(3, 3.6, 0.15, 0x5b3520, 0, 5, Z + 0.3);
  k.flat(
    2.6,
    3.2,
    k.mat(0xffffff, {
      map: k.tex(208, 256, (x) => {
        for (let i = 0; i < 4; i++) {
          ikatBand(
            x,
            0,
            i * 64,
            208,
            64,
            i % 2 ? ['#1d2740', '#fffaf0', '#0f7c86'] : ['#b3202c', '#e2a72e', '#1d2740'],
            64
          );
        }
      })
    }),
    0,
    5,
    Z + 0.4
  );
  const chair = (x, z, ry) => {
    const g = k.group(x, FLOOR, z, ry);
    const c = 0xc98d47;
    k.pole(1.25, 0.3, c, 0, 1.5, 0, g);
    k.pole(1.12, 0.3, 0xb3202c, 0, 1.72, 0, g);
    for (const a of [0.8, 2.35, 3.9, 5.5]) {
      k.pole(0.1, 1.5, c, Math.cos(a), 0.75, Math.sin(a), g);
    }
    const b = k.add(
      new THREE.CylinderGeometry(1.4, 1.25, 1.9, 20, 1, true, PI * 0.5, PI),
      k.mat(0xd9a35c, { side: 2 }),
      0,
      2.5,
      0,
      g
    );
    b.rotation.y = 0;
    const r = k.add(new THREE.TorusGeometry(1.4, 0.1, 8, 20, PI), k.mat(c), 0, 3.45, 0, g);
    r.rotation.set(-PI / 2, 0, 0);
  };
  chair(-10.6, -7.6, 0.9);
  chair(11, -8, -0.6);
  k.pole(0.85, 0.14, 0x8c5a30, -7.4, FLOOR + 1.5, -9.4);
  k.pole(0.12, 1.5, 0x8c5a30, -7.4, FLOOR + 0.75, -9.4);
  k.pole(0.2, 0.45, 0xffffff, -7.4, FLOOR + 1.8, -9.4);
  const cage = k.group(-2.9, 7.2, -8.6);
  k.pole(0.03, 2, 0x5b3520, 0, 1.9, 0, cage);
  k.pole(0.95, 0.12, 0x8c5a30, 0, -1, 0, cage);
  for (let i = 0; i < 14; i++) {
    k.pole(
      0.03,
      1.6,
      0xc98d47,
      Math.cos((i * PI) / 7) * 0.88,
      -0.2,
      Math.sin((i * PI) / 7) * 0.88,
      cage
    );
  }
  k.add(
    new THREE.SphereGeometry(0.9, 14, 8, 0, 7, 0, PI / 2),
    k.mat(0xc98d47, { wireframe: true }),
    0,
    0.6,
    0,
    cage
  );
  const bird = k.group(0, 0, 0);
  cage.add(bird);
  k.ball(0.26, 0xf0b93a, 0, -0.35, 0, bird).scale.x = 1.4;
  k.ball(0.17, 0xf0b93a, 0.3, -0.05, 0, bird);
  k.add(new THREE.ConeGeometry(0.06, 0.16, 6), k.mat(0xd0502a), 0.5, -0.05, 0, bird).rotation.z =
    -PI / 2;
  for (const x of [3.1, 3.6]) {
    k.box(0.34, 0.1, 0.85, 0xb3202c, x, FLOOR + 0.06, Z + 3.2);
  }
  k.pot(-12.4, -4.2, 0x0f7c86, 0x3f8a45, 1.15);
  k.pot(-3, -10, 0xe08a3a, 0x5a9a3a, 0.95);
  k.pot(1.9, -10.1, 0xfffaf0, 0x3f8a45, 0.8);
  k.pot(12.6, -4, 0xb3202c, 0x5a9a3a, 1.2);
  k.pot(9, -10, 0x24345f, 0x3f8a45, 0.85);
  // pagar samping dan halaman
  for (const s of [-1, 1]) {
    k.box(0.4, 0.3, 26, 0xffffff, s * 13.7, FLOOR + 2.7, 2);
    for (let i = 0; i < 14; i++) {
      k.pole(0.17, 2.6, 0xffffff, s * 13.7, FLOOR + 1.3, -10 + i * 1.9);
    }
    k.box(0.7, 11.7, 0.7, 0xffffff, s * 13.7, 4.1, 8);
  }
  k.palms(
    [
      [-24, -16, 15, 0.06],
      [-31, -8, 12, -0.08],
      [25, -15, 14, -0.05],
      [33, -20, 16, 0.08]
    ],
    -2.6,
    1.15
  );
  k.banana(-20, -8, -2.6, 1.7);
  k.banana(20.5, -9, -2.6, 1.6);
  for (const [x, z, c] of [
    [-18, -2, 0xd6417f],
    [18.4, -3, 0xe0662b]
  ]) {
    for (let i = 0; i < 9; i++) {
      k.ball(
        1.1,
        0x4d8a3c,
        x + Math.cos(i * 2.4) * 1.4,
        -1.6 + (i % 3) * 0.9,
        z + Math.sin(i * 2.4) * 1.4
      );
      for (let j = 0; j < 3; j++) {
        k.ball(
          0.28,
          c,
          x + Math.cos(i * 2.4 + j) * 2.3,
          -0.9 + ((i + j) % 4) * 0.7,
          z + Math.sin(i * 2.4 + j) * 2.3
        );
      }
    }
  }
  return {
    moving: [floor, eaves, cage],
    mirror: { mesh: floor, y: FLOOR + 0.01 },
    roof: eaves,
    light: [0xf4fbff, 0xb9835a, 2.4, 0xfff0cc, 2.2, [-9, 16, 7]],
    update: (t) => {
      cage.rotation.z = Math.sin(t * 1.1) * 0.04;
      bird.position.y = Math.abs(Math.sin(t * 2.3)) > 0.96 ? 0.16 : 0;
      bird.rotation.y = Math.sin(t * 0.6) > 0 ? 0 : PI;
    }
  };
}

// Menyatukan semua benda diam yang bahannya sama menjadi satu bentuk, supaya HP tidak perlu menggambar ratusan benda satu per satu.
function mergeStill(G, moving) {
  const bins = new Map();
  const skip = new Set(moving);
  G.updateMatrixWorld(true);
  (function walk(o) {
    if (skip.has(o)) {
      return;
    }
    if (
      o.isMesh &&
      !o.isInstancedMesh &&
      !Array.isArray(o.material) &&
      !o.material.transparent &&
      o.geometry.attributes.uv
    ) {
      const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask].join();
      if (!bins.has(k)) {
        bins.set(k, []);
      }
      bins.get(k).push(o);
    }
    o.children.forEach(walk);
  })(G);
  for (const list of bins.values()) {
    if (list.length < 2) {
      continue;
    }
    let v = 0;
    let n = 0;
    for (const { geometry: g } of list) {
      v += g.attributes.position.count;
      n += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(v * 3);
    const nor = new Float32Array(v * 3);
    const uv = new Float32Array(v * 2);
    const idx = new Uint32Array(n);
    let a = 0;
    let b = 0;
    for (const o of list) {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, a * 3);
      nor.set(g.attributes.normal.array, a * 3);
      uv.set(g.attributes.uv.array, a * 2);
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) {
          idx[b++] = g.index.getX(i) + a;
        }
      } else {
        for (let i = 0; i < c; i++) {
          idx[b++] = a + i;
        }
      }
      a += c;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, list[0].material);
    m.castShadow = list[0].castShadow;
    m.receiveShadow = list[0].receiveShadow;
    m.layers.mask = list[0].layers.mask;
    for (const o of list) {
      o.geometry.dispose();
      if (o.children.length) {
        o.geometry = new THREE.BufferGeometry();
      } else {
        o.removeFromParent();
      }
    }
    G.add(m);
  }
  // matriksnya tidak akan berubah lagi
  G.traverse((o) => {
    if (
      ![...skip].some((s) => {
        for (let p = o; p; p = p.parent) {
          if (p === s) {
            return true;
          }
        }
        return false;
      })
    ) {
      o.matrixAutoUpdate = false;
    }
  });
}

const BUILD = {
  pantai: buildBeach,
  sekolah: buildSchool,
  ronda: buildGuardPost,
  teras: buildTerrace
};
export function buildArena(id) {
  const k = kit();
  const r = (BUILD[id] || buildBeach)(k);
  const move = r.update || (() => {});
  // di HP kamera lebih tinggi dari atap, jadi atapnya disembunyikan
  k.G.traverse((o) => {
    const m = [o.material].flat()[0];
    if (m && (m.transparent || m.side === THREE.BackSide || o.isPoints || o.isLine)) {
      o.layers.set(1);
    }
  });
  mergeStill(k.G, r.moving);
  return {
    group: k.G,
    light: r.light,
    mirror: r.mirror,
    update(t, eye) {
      move(t);
      if (r.roof) {
        r.roof.visible = eye.y < 8.5;
      }
    },
    dispose() {
      k.G.traverse((o) => {
        o.geometry?.dispose();
        if (o.isInstancedMesh) {
          o.dispose();
        }
        for (const m of [o.material].flat()) {
          if (m) {
            m.map?.dispose();
            m.normalMap?.dispose();
            m.alphaMap?.dispose();
          }
        } /* bahannya sengaja tidak di-dispose: program GPU-nya dipakai lagi oleh arena berikutnya */
      });
    }
  };
}
