// Bahan dan bentuk dasar tokoh. Bahan disimpan supaya dipakai bersama oleh semua tokoh.
import * as THREE from 'three';
import { ikatBand, pen } from '../canvas.js';
import { surface, relief } from '../gfx.js';

const FELT = { scale: [0.9, 0.9, 0.9], bump: 0.16, tint: 0.1, own: true }; // tekstur halus yang ikut bergerak bersama tokoh
const mats = new Map();
const sashes = new Map();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) {
    mats.set(k, surface(new THREE.MeshLambertMaterial({ color, ...o }), FELT));
  }
  return mats.get(k);
};

export const flatMat = (color, o = {}) => {
  const k = 'b' + color + JSON.stringify(o);
  if (!mats.has(k)) {
    mats.set(k, new THREE.MeshBasicMaterial({ color, ...o }));
  }
  return mats.get(k);
};

export function sashMat(a, b) {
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

export const V2 = (a) => a.map((p) => new THREE.Vector2(...p));
export const lathe = (p, n = 28, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(V2(p), n, a, l);
export const ball = (r, w = 22, h = 16, ...o) => new THREE.SphereGeometry(r, w, h, ...o);
export const PI = Math.PI;
export const GOLD = 0xe2a72e;
export const HAIR = 0x20150f;
export const STEEL = 0xaeb9c2;
