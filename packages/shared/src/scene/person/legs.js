// Kaki tokoh: duduk di kursi dengan telapak di lantai, atau bersila di tikar.
import { mat, metal, skinMat, ball } from './materials.js';
import { limb } from './torso.js';

export const HIP = -0.55; // dasar badan saat duduk di kursi
const DARK = 0x2b2830;

// Celana berwarna gelap, kecuali bajunya sendiri sudah hitam. Tokoh berzirah memakai pelindung kaki.
function trousers({ outfit, shirt }) {
  if (outfit === 2 || outfit === 6) {
    return metal(shirt);
  }
  return mat(shirt === DARK ? 0x4a3a2c : 0x2a2d3d);
}
function addFoot({ body, skin, outfit }, x, y, z, turn) {
  const shoe = outfit === 0 || outfit === 5 ? skinMat(skin) : mat(0x2a1c14, { roughness: 0.5 });
  const foot = body(ball(0.2, 18, 12), shoe, x, y, z);
  foot.scale.set(0.82, 0.6, 1.65);
  foot.rotation.y = turn;
}

function onChair(parts, floor) {
  const cloth = trousers(parts);
  parts.both((s) => {
    const thigh = [
      [s * 0.4, -0.27, -0.25],
      [s * 0.43, -0.28, 0.35],
      [s * 0.45, -0.3, 0.95],
      [s * 0.45, -0.52, 1.2],
      [s * 0.45, -0.95, 1.17],
      [s * 0.45, floor + 0.2, 1.1]
    ];
    parts.body(limb(thigh, [0.34, 0.34, 0.3, 0.26, 0.23, 0.2], 0.025), cloth);
    parts.body(ball(0.15, 12, 8), skinMat(parts.skin), s * 0.45, floor + 0.2, 1.1);
    addFoot(parts, s * 0.46, floor + 0.12, 1.28, s * 0.12);
  });
}
// Satu betis menyilang di depan betis lainnya.
function crossLegged(parts, floor) {
  const cloth = trousers(parts);
  parts.both((s) => {
    const front = s > 0 ? 0.2 : 0;
    const leg = [
      [s * 0.35, floor + 0.36, -0.1],
      [s * 0.85, floor + 0.36, 0.3],
      [s * 1.16, floor + 0.31, 0.7],
      [s * 0.85, floor + 0.26, 0.98 + front * 0.5],
      [s * 0.25, floor + 0.22, 0.96 + front],
      [-s * 0.3, floor + 0.2, 0.86 + front]
    ];
    parts.body(limb(leg, [0.34, 0.33, 0.27, 0.24, 0.21, 0.17], 0.025), cloth);
    addFoot(parts, -s * 0.52, floor + 0.14, 0.82 + front, -s * 1.25);
  });
}

// seat = { style: 'chair' | 'floor', floor: tinggi lantai menurut ukuran tokoh }
export function addLegs(parts, { style, floor }) {
  if (style === 'floor') {
    crossLegged(parts, floor);
  } else {
    onChair(parts, floor);
  }
}
