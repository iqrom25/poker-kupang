// Two-bone IK: menghitung putaran dua tulang (lengan atas dan bawah, atau paha dan betis) supaya ujungnya sampai di tujuan.
import * as THREE from 'three';

const side = new THREE.Vector3();
const front = new THREE.Vector3();
const matrix = new THREE.Matrix4();

// Putaran yang sumbu x-nya searah dir, dan bidang tekuknya memuat arah bend.
export function frame(dir, bend, out = new THREE.Quaternion()) {
  side.crossVectors(dir, bend).normalize();
  front.crossVectors(side, dir);
  return out.setFromRotationMatrix(matrix.makeBasis(dir, front, side));
}

const toTarget = new THREE.Vector3();
const bend = new THREE.Vector3();
const upperDir = new THREE.Vector3();
const lowerDir = new THREE.Vector3();
const middle = new THREE.Vector3();

// start = pangkal, target = tujuan ujungnya, pole = arah siku atau lutut menonjol.
// Hasilnya arah kedua tulang dan arah tekuknya, siap dipakai oleh frame().
export function solveTwoBone(start, target, pole, upper, lower) {
  toTarget.subVectors(target, start);
  // Tujuan yang terlalu jauh atau terlalu dekat digeser ke jangkauan tulangnya.
  const reach = THREE.MathUtils.clamp(
    toTarget.length(),
    Math.abs(upper - lower) + 0.02,
    (upper + lower) * 0.998
  );
  toTarget.normalize();
  bend.copy(pole).addScaledVector(toTarget, -pole.dot(toTarget)).normalize();
  const cos = (upper * upper + reach * reach - lower * lower) / (2 * upper * reach);
  const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
  upperDir.copy(toTarget).multiplyScalar(cos).addScaledVector(bend, sin);
  middle.copy(upperDir).multiplyScalar(upper);
  lowerDir.copy(toTarget).multiplyScalar(reach).sub(middle).normalize();
  return { upperDir, lowerDir, bend };
}
