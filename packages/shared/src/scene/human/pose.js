// Sikap tokoh: badan bernapas, tangan memegang kartu lewat IK, kaki menapak di lantai, serta kepala dan mata yang mengikuti arah pandang.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HOLD_CURL = [
  [10, 20, 15],
  [38, 42, 25],
  [42, 45, 28],
  [46, 48, 30],
  [50, 50, 32]
];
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
  table: { wrist: [0.62, 1.0, 1.45], along: [-0.55, -0.12, 0.8], palm: [-0.1, -1, 0] },
  // kartu terakhir dilempar ke tengah meja
  play: { wrist: [0.2, 1.35, 2.3], along: [-0.1, -0.25, 1], palm: [0, -1, -0.1] }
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
          [along[0] * k, along[1], along[2]],
          [palm[0] * k, palm[1], palm[2]]
        )
      }
    ])
  );
}

const wrist = V(0, 0, 0);
const turn = new THREE.Quaternion();
const spin = new THREE.Quaternion();
const eyeAim = new THREE.Euler();

export function createPose(skeleton) {
  const { bones } = skeleton;
  const poses = Object.fromEntries(
    Object.entries(POSES).map(([name, p]) => [name, mirrored(skeleton, p)])
  );
  const gaze = { yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 };
  let hold = null; // letak kipas kartu menurut badan: { y, z, half }
  let played = -10; // kapan kartu terakhir dimainkan
  let clock = 0;

  // Kedua tangan memegang kipas dari sisi kiri dan kanan bawah: jari di balik kartu, ibu jari di depannya.
  function setCards(cards) {
    hold = cards;
    if (cards) {
      poses.hold = mirrored(skeleton, {
        wrist: [cards.half + 0.16, cards.y - 0.42, cards.z - 0.06],
        along: [-0.62, 0.62, 0.32],
        palm: [-0.25, 0.1, -1]
      });
    }
  }
  function arm(s, k) {
    const base = poses[hold ? 'hold' : skeleton.seated ? 'table' : 'lap'][s];
    wrist.copy(base.wrist);
    turn.copy(base.turn);
    if (k > 0) {
      wrist.lerp(poses.play[s].wrist, k);
      wrist.y += Math.sin(k * Math.PI) * 0.12;
      turn.slerp(poses.play[s].turn, k);
    }
    wrist.y += Math.sin(clock * 1.5) * 0.008;
    skeleton.reach(s, wrist, V(s === 'L' ? 0.75 : -0.75, -0.8, -0.45), turn);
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
    bones.spine.rotation.x = 0.05 + (hold ? 0.03 : 0);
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
    for (const s of ['L', 'R']) {
      skeleton.curlFingers(s, hold ? HOLD_CURL : REST_CURL);
    }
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
