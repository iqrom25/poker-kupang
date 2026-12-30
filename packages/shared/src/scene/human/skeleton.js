// Tulang tokoh. Semua tulang tidak berputar di sikap awal, jadi arah tiap tulang cukup dihitung dari letak sendinya.
import * as THREE from 'three';
import { human } from './human-data.js';
import { frame, solveTwoBone } from './two-bone-ik.js';

const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const DEG = Math.PI / 180;
const V = (a) => new THREE.Vector3(...a);

function buildBones(joints) {
  const list = human().bones;
  const index = Object.fromEntries(list.map(([name], i) => [name, i]));
  const bones = {};
  list.forEach(([name, parent], i) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.copy(V(joints[i]));
    if (parent) {
      bone.position.sub(V(joints[index[parent]]));
      bones[parent].add(bone);
    }
    bones[name] = bone;
  });
  return { bones, at: (name) => V(joints[index[name]]) };
}

// Ukuran dan arah awal satu anggota badan bertulang dua.
function limbRest(a, b, c) {
  const upper = b.clone().sub(a);
  const lower = c.clone().sub(b);
  const line = c.clone().sub(a).normalize();
  const bend = upper.clone().addScaledVector(line, -upper.dot(line)).normalize();
  const lengths = [upper.length(), lower.length()];
  upper.normalize();
  lower.normalize();
  return {
    lengths,
    upperBack: frame(upper, bend).invert(),
    lowerBack: frame(lower, bend).invert(),
    lowerDir: lower
  };
}

function handRest(at, tips, s) {
  const wrist = at(`hand${s}`);
  const knuckle = at(`middle1${s}`);
  const along = knuckle.clone().sub(wrist).normalize();
  // Di sikap awal jari sedikit menekuk ke arah telapak, jadi arah telapak terbaca dari ujung jarinya.
  const tip = V(tips[`middle${s}`]).sub(knuckle);
  const palm = tip.addScaledVector(along, -tip.dot(along)).normalize();
  const axes = {};
  for (const finger of FINGERS) {
    const dir = at(`${finger}2${s}`)
      .sub(at(`${finger}1${s}`))
      .normalize();
    axes[finger] = new THREE.Vector3().crossVectors(dir, palm).normalize();
  }
  const thumb = at(`thumb2${s}`)
    .sub(at(`thumb1${s}`))
    .normalize();
  return { back: frame(along, palm).invert(), axes, thumb };
}

const parentTurn = new THREE.Quaternion();
const upperTurn = new THREE.Quaternion();
const lowerTurn = new THREE.Quaternion();
const spare = new THREE.Quaternion();
const start = new THREE.Vector3();
const point = new THREE.Vector3();

export function createSkeleton(sex) {
  const { joints, tips } = human().body[sex];
  const { bones, at } = buildBones(joints);
  bones.hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(human().bones.map(([name]) => bones[name]));
  const arms = {};
  const legs = {};
  const hands = {};
  for (const s of ['L', 'R']) {
    arms[s] = limbRest(at(`upperArm${s}`), at(`foreArm${s}`), at(`hand${s}`));
    legs[s] = limbRest(at(`thigh${s}`), at(`shin${s}`), at(`foot${s}`));
    hands[s] = handRest(at, tips, s);
  }

  // Letak dan putaran tulang menurut badan tokoh, dihitung dari induk-induknya.
  function place(bone, outPosition, outTurn) {
    outPosition.copy(bone.position);
    outTurn.copy(bone.quaternion);
    for (let up = bone.parent; up?.isBone; up = up.parent) {
      outPosition.applyQuaternion(up.quaternion).add(up.position);
      outTurn.premultiply(up.quaternion);
    }
  }
  // Hasil: putaran tulang bawah ada di lowerTurn.
  function solve(upper, lower, rest, target, pole) {
    place(upper.parent, point, parentTurn);
    start.copy(upper.position).applyQuaternion(parentTurn).add(point);
    const found = solveTwoBone(start, target, pole, ...rest.lengths);
    frame(found.upperDir, found.bend, upperTurn).multiply(rest.upperBack);
    frame(found.lowerDir, found.bend, lowerTurn).multiply(rest.lowerBack);
    upper.quaternion.copy(parentTurn).invert().multiply(upperTurn);
    lower.quaternion.copy(upperTurn).invert().multiply(lowerTurn);
  }
  // turn = putaran tangan menurut badan
  function reach(s, target, pole, turn) {
    solve(bones[`upperArm${s}`], bones[`foreArm${s}`], arms[s], target, pole);
    // Puntiran pergelangan dibagi dua dengan tulang tengah lengan, supaya kulitnya tidak terpelintir.
    const wrist = spare.copy(lowerTurn).invert().multiply(turn);
    const { lowerDir } = arms[s];
    const spin = Math.atan2(point.set(wrist.x, wrist.y, wrist.z).dot(lowerDir), wrist.w);
    const twist = bones[`twist${s}`].quaternion.setFromAxisAngle(
      lowerDir,
      Math.atan(Math.tan(spin)) // setengah putaran, lewat jalan terdekat
    );
    bones[`hand${s}`].quaternion.copy(twist).invert().multiply(wrist);
  }
  function step(s, target, pole, turn) {
    solve(bones[`thigh${s}`], bones[`shin${s}`], legs[s], target, pole);
    bones[`foot${s}`].quaternion.copy(lowerTurn).invert().multiply(turn);
  }
  // Putaran tangan yang jarinya mengarah ke along dan telapaknya menghadap palm.
  const handTurn = (s, along, palm) =>
    frame(along.clone().normalize(), palm.clone().normalize()).multiply(hands[s].back);
  // Pangkal ibu jari diarahkan ke dir (menurut badan), untuk tangan yang putarannya turn.
  function aimThumb(s, dir, turn) {
    point.copy(dir).applyQuaternion(spare.copy(turn).invert());
    bones[`thumb1${s}`].quaternion.setFromUnitVectors(hands[s].thumb, point);
  }
  // curl = [ibu jari, telunjuk, tengah, manis, kelingking], masing-masing derajat tekuk tiga ruas
  function curlFingers(s, curl) {
    FINGERS.forEach((finger, i) => {
      for (let k = 0; k < 3; k++) {
        bones[`${finger}${k + 1}${s}`].quaternion.setFromAxisAngle(
          hands[s].axes[finger],
          curl[i][k] * DEG
        );
      }
    });
  }
  const handSize = at('handL').distanceTo(at('middle1L')) * 2; // 1 = tangan pria
  return { bones, skeleton, at, handSize, reach, step, handTurn, aimThumb, curlFingers };
}
