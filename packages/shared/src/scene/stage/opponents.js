// Tiga lawan di seberang meja, bayangannya, dan kipas kartu tertutup di depan mereka.
import * as THREE from 'three';
import { LOCAL } from '../../avatar/avatar.js';
import { buildPerson, disposePerson } from '../person.js';
import { buildChair } from '../chairs.js';
import { contact } from '../gfx.js';
import { BOARD } from './layout.js';

const FAN_CARDS = 16;
const SIZE = 1.12;
const PERSON_Y = -0.9;
const FAN_Y = 0.72;
const EYE_Y = 1.95; // tinggi mata lawan di dunia
const HAPPY_SECONDS = 2.2; // senyum sesudah menurunkan kartu
const FEW_CARDS = 2;

export function createOpponents(stage) {
  const { scene, cards } = stage;
  // Indeksnya letak dari sudut pandangku: 1 kiri, 2 atas, 3 kanan.
  const people = [null, null, null, null];
  const shadows = [null, null, null, null];
  const fans = [null];
  const keys = [];
  const avatars = [];
  const chairs = [null, null, null, null];
  const counts = [0, 0, 0, 0];
  const smileUntil = [0, 0, 0, 0];
  let last = 0;
  const fanAt = () => (stage.boardView ? BOARD.fan * stage.layout.table : stage.layout.fan);

  // Tangan lawan memegang kipas kartunya, atau diletakkan di tepi meja kalau kartunya habis.
  function holdCards(i) {
    const { seat, fanSize } = stage.layout;
    const n = counts[i];
    const { pose } = people[i].userData.person;
    pose.setCards(
      n
        ? {
            y: (FAN_Y - PERSON_Y) / SIZE,
            z: (seat - fanAt()) / SIZE,
            half: ((((n - 1) / 2) * 0.15 + 0.3) * fanSize) / SIZE
          }
        : null
    );
    pose.settle();
  }
  function sit(i) {
    const { dir, seat, fanSize } = stage.layout;
    const [dx, dz] = dir[i];
    const g = people[i];
    const f = fans[i];
    const y = Math.atan2(-dx, -dz);
    for (const o of [g, chairs[i]]) {
      o?.position.set(dx * seat, PERSON_Y, dz * seat);
      o?.rotation.set(0, y, 0);
    }
    if (f) {
      f.position.set(dx * fanAt(), FAN_Y, dz * fanAt());
      f.rotation.y = y;
      f.scale.setScalar(fanSize);
    }
    if (!shadows[i]) {
      shadows[i] = contact(4.6, 0.6);
      scene.add(shadows[i]);
    }
    shadows[i].position.set(dx * seat, stage.arena.floor + 0.05, dz * seat);
    if (g) {
      holdCards(i);
    }
  }
  // list = avatar untuk letak 1, 2, dan 3
  function setPeople(list) {
    const { onFloor, floor } = stage.arena;
    const seat = { style: onFloor ? 'floor' : 'chair', floor: (floor - PERSON_Y) / SIZE };
    list.forEach((av, k) => {
      const i = k + 1;
      const key = [av, seat.style].join();
      avatars[k] = av;
      if (keys[i] === key) {
        return;
      }
      keys[i] = key;
      stage.stale = 3;
      if (people[i]) {
        scene.remove(people[i]);
        disposePerson(people[i]);
      }
      const g = buildPerson(av, seat);
      g.scale.setScalar(SIZE);
      scene.add(g);
      people[i] = g;
      sit(i);
    });
  }
  // Arena berganti: kursinya diganti, dan cara duduknya menyesuaikan.
  function furnish() {
    const { onFloor, floor } = stage.arena;
    for (let i = 1; i < 4; i++) {
      if (chairs[i]) {
        scene.remove(chairs[i]);
        disposePerson(chairs[i]);
        chairs[i] = null;
      }
      if (!onFloor) {
        chairs[i] = buildChair(stage.arenaId, (floor - PERSON_Y) / SIZE);
        chairs[i].scale.setScalar(SIZE);
        scene.add(chairs[i]);
      }
    }
    setPeople([...avatars]);
    [1, 2, 3].forEach(sit);
  }
  function setCounts(list, me) {
    for (let r = 1; r < 4; r++) {
      const n = list[(me + r) % 4];
      if (n < counts[r]) {
        people[r].userData.person.pose.play();
        smileUntil[r] = last + HAPPY_SECONDS;
      }
      if (n !== counts[r]) {
        counts[r] = n;
        holdCards(r);
      }
      fans[r].children.forEach((c, k) => {
        c.visible = k < n;
        const a = k - (n - 1) / 2;
        c.position.set(a * 0.15, -(Math.abs(a) ** 1.7) * 0.012, k * 0.012);
        c.rotation.set(-0.25, 0, -a * 0.055);
        c.scale.setScalar(0.92);
      });
    }
    stage.stale = Math.max(stage.stale, 1);
  }
  // Yang sedang giliran melihat kartunya dan meja bergantian; yang lain melihat pemain yang sedang giliran.
  function lookTarget(i, t, turnRel) {
    const beat = (t * 0.21 + i * 0.37) % 1;
    if (turnRel === i) {
      return beat < 0.6 ? cardsOf(i) : [0, 0, 0];
    }
    if (turnRel < 0 || beat < 0.35) {
      return beat < 0.7 ? [0, 0, 0] : cardsOf(i);
    }
    const [dx, dz] = stage.layout.dir[turnRel];
    return [dx * stage.layout.seat, EYE_Y, dz * stage.layout.seat];
  }
  function cardsOf(i) {
    const [dx, dz] = stage.layout.dir[i];
    return [dx * fanAt(), FAN_Y, dz * fanAt()];
  }
  function lookAt(i, [x, y, z]) {
    const [dx, dz] = stage.layout.dir[i];
    const { seat } = stage.layout;
    const [rx, rz] = [x - dx * seat, z - dz * seat];
    const forward = -(rx * dx + rz * dz);
    const left = -(rx * dz - rz * dx);
    people[i].userData.person.pose.look(
      Math.atan2(left, forward),
      Math.atan2(EYE_Y - y, Math.hypot(rx, rz))
    );
  }
  function moodOf(i, t, turnRel) {
    if (t < smileUntil[i]) {
      return 'happy';
    }
    if (turnRel === i) {
      return 'think';
    }
    const danger = counts.some((n, k) => k !== i && k > 0 && n > 0 && n <= FEW_CARDS);
    return danger ? 'worry' : 'calm';
  }
  function animate(t, turnRel) {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    for (let i = 1; i < 4; i++) {
      const { pose, expression } = people[i].userData.person;
      lookAt(i, lookTarget(i, t, turnRel));
      pose.step(t, dt);
      expression.set(moodOf(i, t, turnRel));
      expression.step(t, dt, i);
    }
  }

  avatars.push(...LOCAL.slice(0, 3));
  furnish();
  for (let i = 1; i < 4; i++) {
    const f = new THREE.Group();
    scene.add(f);
    fans.push(f);
    sit(i);
    for (let k = 0; k < FAN_CARDS; k++) {
      const c = cards.table(-1);
      c.visible = false;
      f.add(c);
    }
  }
  return { setPeople, furnish, setCounts, animate, placeAll: () => [1, 2, 3].forEach(sit) };
}
