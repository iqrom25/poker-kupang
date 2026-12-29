// Tiga lawan di seberang meja, bayangannya, dan kipas kartu tertutup di depan mereka.
import * as THREE from 'three';
import { LOCAL } from '../../avatar/avatar.js';
import { buildPerson, disposePerson, HEAD_Y } from '../person.js';
import { setLids } from '../person/eyes.js';
import { buildChair } from '../chairs.js';
import { contact } from '../gfx.js';
import { BOARD } from './layout.js';

const FAN_CARDS = 16;
const SIZE = 1.12;
const PERSON_Y = -0.9;

export function createOpponents(stage) {
  const { scene, cards } = stage;
  // Indeksnya letak dari sudut pandangku: 1 kiri, 2 atas, 3 kanan.
  const people = [null, null, null, null];
  const shadows = [null, null, null, null];
  const fans = [null];
  const keys = [];
  const avatars = [];
  const chairs = [null, null, null, null];
  const fanAt = () => (stage.boardView ? BOARD.fan * stage.layout.table : stage.layout.fan);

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
      f.position.set(dx * fanAt(), 0.72, dz * fanAt());
      f.rotation.y = y;
      f.scale.setScalar(fanSize);
    }
    if (!shadows[i]) {
      shadows[i] = contact(4.6, 0.6);
      scene.add(shadows[i]);
    }
    shadows[i].position.set(dx * seat, stage.arena.floor + 0.05, dz * seat);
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
  function setCounts(counts, me) {
    for (let r = 1; r < 4; r++) {
      const n = counts[(me + r) % 4];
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
  // Kepala menoleh pelan. Yang sedang giliran bergerak lebih cepat.
  function animate(t, turnRel) {
    for (let i = 1; i < 4; i++) {
      const h = people[i].userData.head;
      const on = turnRel === i;
      h.rotation.y = Math.sin(t * (on ? 1.6 : 0.5) + i * 2) * (on ? 0.16 : 0.3);
      setLids(h, (t * 0.23 + i * 0.37) % 1 < 0.035 ? 1 : 0); // berkedip
      h.position.y = HEAD_Y + (on ? Math.abs(Math.sin(t * 3)) * 0.04 : 0);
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
