// Alat bantu arena: bahan, bentuk dasar, dan benda yang dipakai di beberapa arena.
import * as THREE from 'three';
import { pen } from '../cards.js';
import { surface, relief } from '../gfx.js';
import { FLOOR, PI, V } from './materials.js';

export function kit() {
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
