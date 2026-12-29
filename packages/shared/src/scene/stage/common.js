// Alat kecil dan ukuran yang dipakai semua bagian panggung.
import * as THREE from 'three';
import { pen } from '../canvas.js';

// Pemain yang memilih gerakan minimal di perangkatnya.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
export const mesh = (g, m, x = 0, y = 0, z = 0, p) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  p?.add(o);
  return o;
};
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(pen(c), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
