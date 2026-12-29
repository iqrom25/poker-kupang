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
const ease = (from, to, v) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
// Rambut perempuan yang disisir: garis dahi melengkung rapi sampai atas telinga.
// drop = panjang rambut yang jatuh lurus di samping dan belakang, 0 berarti disanggul.
export function combedHair(drop) {
  const cols = 96;
  const rows = 48;
  const geo = ball(1, cols, rows);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const turn = ((i % (cols + 1)) / cols) * PI * 2 - PI;
    const side = Math.abs(turn);
    const low = Math.min(1, Math.floor(i / (cols + 1)) / (rows - 1)); // baris terakhir ditumpuk, supaya ujungnya tidak bergerigi
    const hairline = 1.02 + 0.5 * ease(0.35, 1.25, side) + 0.7 * ease(1.75, 2.3, side);
    const fall = drop * ease(0.72, 1.05, side);
    const reach = fall ? hairline + (PI / 2 - hairline) * ease(0.72, 1.05, side) : hairline;
    // t melewati kepala dulu, sisanya jatuh ke bawah
    const total = reach + fall / 0.665;
    const t = Math.min(low * total, reach);
    const down = low * total - t;
    const strand = 1 + 0.012 * Math.sin(turn * 19 + Math.sin(turn * 7)) * Math.min(1, low * 3);
    const parting =
      1 - 0.02 * Math.exp(-((Math.sin(turn) * Math.sin(t)) ** 2) / 0.002) * Number(side < PI / 2);
    const r = 0.665 * strand * parting;
    const tuck = 1 - 0.13 * ease(0.3, 1.1, down * 0.665);
    p.setXYZ(
      i,
      Math.sin(turn) * Math.sin(t) * r * tuck,
      Math.cos(t) * r - down * 0.665,
      Math.cos(turn) * Math.sin(t) * r * tuck * (side > PI / 2 ? 1.05 : 1)
    );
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
