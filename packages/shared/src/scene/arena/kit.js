// Alat bantu arena: bahan dan bentuk dasar, ditambah benda dari props.js.
import * as THREE from 'three';
import { pen } from '../canvas.js';
import { surface, relief } from '../gfx.js';
import * as props from './props.js';
import { PI } from './materials.js';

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
  const tools = { G, mat, glow, tex, add, box, pole, ball, flat, ground, ceiling, group };
  for (const name in props) {
    tools[name] = (...args) => props[name](tools, ...args);
  }
  return tools;
}
