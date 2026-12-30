// Alat kecil untuk meletakkan dan memindahkan kartu di meja, dipakai semua jenis meja.
import * as THREE from 'three';
import { V } from './common.js';

// Kartu rebah di meja, diputar a. lean = sedikit ditegakkan ke arahku.
export const flat = (a, lean = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + lean, 0, a));
const facing = (dx, dz) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0));
export const putAt = (o, { p, q, s }) => {
  o.position.copy(p);
  o.quaternion.copy(q);
  o.scale.setScalar(s);
};
export const relativeTo = (me) => (seat) => (seat - me + 4) % 4;

// Tempat berangkat kartu c yang dimainkan pemain di letak r: dari tanganku, atau dari kipas kartunya.
export const createStartOf = (stage, hand) => (r, c) => {
  const { dir, fan } = stage.layout;
  const [dx, dz] = dir[r];
  return (
    (r === 0 && hand.startOf(c)) || { p: V(dx * fan, 0.9, dz * fan), q: facing(dx, dz), s: 0.7 }
  );
};
