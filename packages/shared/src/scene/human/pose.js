// Sikap tokoh: badan bernapas, tangan memegang kartu lewat IK, kaki menapak di lantai, serta kepala dan mata yang mengikuti arah pandang.
import * as THREE from 'three';
import { GRIP, ONE_HAND, gripFan } from './grip.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const REST_CURL = [
  [8, 12, 10],
  [14, 20, 12],
  [18, 24, 14],
  [22, 26, 16],
  [26, 28, 18]
];
const PLAY_SECONDS = 1.1;
const UPRIGHT = 0.12; // leher menegakkan kepala saat punggung condong
const FORWARD = V(0, 0, 1);

// Letak pergelangan dan arah tangan kiri (x positif). Tangan kanan adalah cerminannya.
const POSES = {
  // di pangkuan, untuk foto avatar
  lap: { wrist: [0.5, 0.42, 0.95], along: [-0.55, -0.35, 0.75], palm: [-0.2, -1, -0.2] },
  // di tepi meja
  table: { wrist: [0.85, 1.0, 1.4], along: [-0.55, -0.12, 0.8], palm: [-0.1, -1, 0] }
};

function mirrored(skeleton, { wrist, along, palm }) {
  return Object.fromEntries(
    [
      ['L', 1],
      ['R', -1]
    ].map(([s, k]) => [
      s,
      {
        wrist: V(wrist[0] * k, wrist[1], wrist[2]),
        turn: skeleton.handTurn(
          s,
          V(along[0] * k, along[1], along[2]),
          V(palm[0] * k, palm[1], palm[2])
        )
      }
    ])
  );
}

const wrist = V(0, 0, 0);
const point = V(0, 0, 0);
const turn = new THREE.Quaternion();
const spin = new THREE.Quaternion();
const eyeAim = new THREE.Euler();

export function createPose(skeleton) {
  const { bones } = skeleton;
  const poses = Object.fromEntries(
    Object.entries(POSES).map(([name, p]) => [name, mirrored(skeleton, p)])
  );
  const gaze = { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 };
  let hold = {}; // letak tangan yang sedang memegang kipas kartu
  let played = -10; // kapan kartu terakhir dimainkan
  let clock = 0;

  // cards = { y, z, scale, n }: letak kipas menurut badan, ukurannya, dan banyak kartunya. null = tidak memegang kartu.
  function setCards(cards) {
    hold = {};
    if (cards) {
      hold.L = gripFan(skeleton, 'L', cards);
      hold.R = cards.n > ONE_HAND ? gripFan(skeleton, 'R', cards) : null;
    }
  }
  // k = 0 di sikap biasa, 1 di puncak gerakan menurunkan kartu
  function arm(s, k) {
    const grip = hold[s];
    const base = grip ?? poses[skeleton.seated ? 'table' : 'lap'][s];
    const side = s === 'L' ? 1 : -1;
    wrist.copy(base.wrist);
    turn.copy(base.turn);
    if (k > 0) {
      // Tangan lepas ke samping dulu, baru maju di sebelah kipas, supaya tidak menembus kartunya.
      const forward = THREE.MathUtils.smoothstep(k, 0.35, 1);
      const aside = grip ? 0.45 * THREE.MathUtils.smoothstep(k, 0, 0.35) : 0;
      wrist.add(point.set(side * aside, 0.1 * forward, 0.5 * forward));
      turn.slerp(poses.table[s].turn, forward);
    }
    if (!grip) {
      wrist.y += Math.sin(clock * 1.5) * 0.008;
    }
    skeleton.reach(s, wrist, point.set(side * 0.75, -0.8, -0.45), turn);
    fingers(s, grip, k);
  }
  function fingers(s, grip, k) {
    const open = grip ? THREE.MathUtils.smoothstep(k, 0.3, 1) : 1;
    skeleton.curlFingers(
      s,
      REST_CURL.map((rest, i) => rest.map((r, j) => THREE.MathUtils.lerp(GRIP.curl[i][j], r, open)))
    );
    if (grip && k < 0.5) {
      skeleton.aimThumb(s, grip.thumb, turn);
    }
  }
  // Duduk di kursi: telapak rata di lantai. Di tikar: bersila.
  function sit({ style, floor }) {
    skeleton.seated = true;
    for (const [s, k] of [
      ['L', 1],
      ['R', -1]
    ]) {
      if (style === 'floor') {
        const front = k > 0 ? 0.24 : 0;
        spin.setFromUnitVectors(FORWARD, V(-k * 0.75, -0.5, 0.35).normalize());
        skeleton.step(s, V(-k * 0.3, floor + 0.2, 0.75 + front), V(k, 0.12, 0.35), spin);
      } else {
        spin.setFromAxisAngle(V(0, 1, 0), k * 0.15);
        skeleton.step(s, V(k * 0.42, floor + 0.22, 1.75), V(k * 0.12, 1, 0.3), spin);
      }
    }
  }
  // Arah pandang dalam radian menurut badan: yaw ke kiri tokoh, pitch ke bawah.
  function look(yaw, pitch) {
    gaze.wantYaw = THREE.MathUtils.clamp(yaw, -1.1, 1.1);
    gaze.wantPitch = THREE.MathUtils.clamp(pitch, -0.5, 0.6);
  }
  function turnHead(dt) {
    const ease = 1 - Math.exp(-dt * 4);
    gaze.yaw += (gaze.wantYaw - gaze.yaw) * ease;
    gaze.pitch += (gaze.wantPitch - gaze.pitch) * ease;
    bones.neck.rotation.set(gaze.pitch * 0.3 - UPRIGHT, gaze.yaw * 0.3, 0);
    bones.head.rotation.set(gaze.pitch * 0.4, gaze.yaw * 0.45, 0);
    // Mata lebih dulu sampai daripada kepala, lalu kembali ke tengah.
    eyeAim.set(
      THREE.MathUtils.clamp(gaze.wantPitch - gaze.pitch * 0.7, -0.3, 0.3),
      THREE.MathUtils.clamp(gaze.wantYaw - gaze.yaw * 0.75, -0.5, 0.5),
      0
    );
    bones.eyeL.rotation.copy(eyeAim);
    bones.eyeR.rotation.copy(eyeAim);
  }
  function step(t, dt) {
    clock = t;
    const breath = Math.sin(t * 1.5) * 0.012;
    bones.spine.rotation.x = 0.05 + (hold.L ? 0.03 : 0);
    bones.chest.rotation.x = 0.04 + breath;
    for (const [s, k] of [
      ['L', 1],
      ['R', -1]
    ]) {
      bones[`clavicle${s}`].rotation.z = -k * 0.05 + k * breath;
    }
    turnHead(dt);
    const since = (t - played) / PLAY_SECONDS;
    const k = since > 0 && since < 1 ? Math.sin(since * Math.PI) ** 1.5 : 0;
    arm('L', 0);
    arm('R', k);
  }
  function settle() {
    step(clock, 10);
  }
  return {
    sit,
    look,
    step,
    settle,
    setCards,
    play: () => {
      played = clock;
    }
  };
}
