// Bahan dan bentuk dasar tokoh. Bahan disimpan supaya dipakai bersama oleh semua tokoh.
import * as THREE from 'three';
import { ikatBand, pen } from '../canvas.js';
import { surface, relief } from '../gfx.js';

// Tekstur yang ikut bergerak bersama tokoh.
const CLOTH = { scale: [0.55, 0.4, 0.55], bump: 0.5, tint: 0.24, own: true };
const SKIN = { scale: [3, 3, 3], bump: 0.07, tint: 0.09, own: true, skin: true };
const STRANDS = { scale: [5, 0.35, 5], bump: 0.6, tint: 0.7, own: true };
const mats = new Map();
const sashes = new Map();
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!mats.has(k)) {
    mats.set(k, surface(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }), CLOTH));
  }
  return mats.get(k);
};
// emas, baja, dan zirah
export const metal = (color, o = {}) => mat(color, { metalness: 0.85, roughness: 0.34, ...o });

const ROBOT_SKIN = 0x9aa6ae;
// map = warna bibir dan pipi, hanya untuk kepala
export const skinMat = (color, map = null) => {
  if (color === ROBOT_SKIN) {
    return metal(color);
  }
  const k = 's' + color + map?.uuid;
  if (!mats.has(k)) {
    mats.set(k, surface(new THREE.MeshStandardMaterial({ color, map, roughness: 0.56 }), SKIN));
  }
  return mats.get(k);
};
// permukaan licin tanpa serat: lensa dan mata
export const gloss = (color) => {
  const k = 'k' + color;
  if (!mats.has(k)) {
    mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.08 }));
  }
  return mats.get(k);
};
// anyaman daun lontar
export const strawMat = () => {
  if (!mats.has('straw')) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = pen(c);
    x.fillStyle = '#6b4319';
    x.fillRect(0, 0, 64, 64);
    for (const [i, j] of [
      [0, 0],
      [1, 1]
    ]) {
      x.fillStyle = '#dcae62';
      x.fillRect(i * 32 + 1, j * 32 + 3, 30, 26);
      x.fillStyle = '#c08d45';
      x.fillRect((1 - i) * 32 + 3, j * 32 + 1, 26, 30);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(34, 9);
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.75, side: 2 });
    mats.set('straw', relief(surface(m, { bump: 0.2, tint: 0.3, own: true }), 0.8, 64));
  }
  return mats.get('straw');
};
export const hairMat = (color = HAIR) => {
  const k = 'h' + color;
  if (!mats.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.46, side: 2 });
    mats.set(k, surface(m, STRANDS));
  }
  return mats.get(k);
};

// bright di atas 1 membuatnya berpendar
export const flatMat = (color, { bright = 1, ...o } = {}) => {
  const k = 'b' + color + bright + JSON.stringify(o);
  if (!mats.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color, ...o });
    m.color.multiplyScalar(bright);
    mats.set(k, m);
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
    sashes.set(k, relief(new THREE.MeshStandardMaterial({ map: t, side: 2, roughness: 0.9 }), 0.8));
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
