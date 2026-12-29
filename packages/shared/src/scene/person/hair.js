// Bentuk rambut: penutup kepala beralur dan rambut panjang di punggung.
import * as THREE from 'three';
import { ball, PI } from './materials.js';

// Rambut yang menutup kepala: beralur, dan batasnya di dahi dibuat tidak rata.
export function hairCap(len) {
  const geo = ball(0.665, 72, 20, 0, PI * 2, 0, len);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.x, v.z);
    const low = Math.acos(Math.min(1, Math.max(-1, v.y / 0.665))) / len;
    const lock = Math.sin(a * 13 + Math.sin(a * 5) * 1.6);
    // di belakang telinga rambut turun sampai tengkuk
    const back = Math.min(1, Math.max(0, (-Math.cos(a) - 0.05) / 0.45));
    if (back > 0 && low > 0) {
      const t = low * (len + (2.25 - len) * back);
      const r = Math.sin(t) * 0.665;
      v.set(Math.sin(a) * r, Math.cos(t) * 0.665, Math.cos(a) * r * (1 + 0.05 * back));
    }
    v.multiplyScalar(1 + lock * 0.018 * low);
    v.y += (0.035 * lock + 0.05 * Math.cos(a * 2)) * low ** 4;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// Rambut panjang yang jatuh di punggung.
export function longHairShape() {
  const geo = new THREE.CapsuleGeometry(0.47, 0.85, 10, 56, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i));
    const k = 1 + 0.05 * Math.sin(a * 15 + p.getY(i) * 2);
    p.setXYZ(i, p.getX(i) * k * (1 - p.getY(i) * 0.1), p.getY(i), p.getZ(i) * k * 0.58);
  }
  geo.computeVertexNormals();
  return geo;
}
