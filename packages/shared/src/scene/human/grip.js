// Cara memegang kipas kartu: tepi luar kartu masuk di antara ibu jari dan telunjuk. Ibu jari di sisi muka kartu,
// empat jari lain menekuk di pangkalnya lalu rebah di punggung kartu.
// Semua letak dihitung dari tepi kartu paling luar: [keluar dari kipas, naik di sepanjang tepi, ke arah meja].
import * as THREE from 'three';
import { fanEdge } from '../fan.js';

export const GRIP = {
  height: -0.12,
  wrist: [0.223, -0.013, -0.311],
  along: [-0.102, 0.322, 0.812],
  palm: [-1.054, -0.016, 0],
  thumb: [-0.569, 0.212, -0.01],
  curl: [
    [-0.5, 3.8, 10],
    [64, 4, 2],
    [62, 12.5, 2],
    [67.5, 7, 2],
    [70, 4, 2.5]
  ]
};
const LAYERS = 0.014; // di sisi kanan kartu berikutnya bertumpuk ke arah meja, jadi jarinya sedikit lebih maju
export const ONE_HAND = 3; // kartu sesedikit ini cukup dipegang tangan kiri

export function gripFan(skeleton, s, { y, z, scale, n }) {
  const side = s === 'L' ? 1 : -1;
  const { point, turn } = fanEdge(side, n, GRIP.height);
  const place = ([out, up, front]) =>
    new THREE.Vector3(out * side, up, front).applyQuaternion(turn);
  const handTurn = skeleton.handTurn(s, place(GRIP.along), place(GRIP.palm));
  return {
    wrist: place(GRIP.wrist)
      .multiplyScalar(skeleton.handSize)
      .add(place([0, 0, side > 0 ? 0 : LAYERS]))
      .add(point.multiplyScalar(scale))
      .add(new THREE.Vector3(0, y, z)),
    turn: handTurn,
    thumb: place(GRIP.thumb).normalize()
  };
}
