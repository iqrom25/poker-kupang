// Kartu yang tergeletak di meja: tumpukan putaran (Poker Kupang) atau papan empat kolom (7 Sekop).
import * as THREE from 'three';
import { CARD_H } from '../card-paper.js';
import { pileSpots, discardSpots, LEAN } from '../../cards/pile.js';
import { V, calm } from './common.js';
import { BOARD } from './layout.js';

const TRICK_CARD = 1.9; // ukuran kartu di tumpukan putaran

const DISCARD_CARD = 1.45; // ukuran kartu yang dibuang di awal ronde
const DISCARD_GAP_MS = 170; // jeda antar kartu yang dibuang

const flat = (a, lean = 0) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + lean, 0, a));
const facing = (dx, dz) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0));
const putAt = (o, { p, q, s }) => {
  o.position.copy(p);
  o.quaternion.copy(q);
  o.scale.setScalar(s);
};
const relativeTo = (me) => (seat) => (seat - me + 4) % 4;

// Letak tiap kartu di satu kolom papan. offset = jarak dari ujung atas kolom, lift = tinggi tambahan di atas meja.
function openColumn(last) {
  const { endGap, tightGap, lift } = BOARD;
  return {
    span: last > 0 ? endGap + (last - 1) * tightGap : 0,
    offset: (i) => (i ? endGap + (i - 1) * tightGap : 0),
    lift: (i) => i * lift
  };
}
// Kolom yang sudah ditutup A: kartunya dirapatkan, dan A menindihnya di ujung atas ('high') atau ujung bawah ('low').
function finishedColumn(last, aceSide) {
  const { as, stackGap, lean, lift } = BOARD;
  const span = as + (last - 1) * stackGap;
  if (aceSide === 'low') {
    return { span, offset: (i) => (i < last ? i * stackGap : span), lift: (i) => i * lift };
  }
  // Kartu miring ke arahku, jadi A di ujung atas harus diangkat supaya tidak tertembus tumpukan di depannya.
  const aceLift = last * lift + span * Math.tan(lean);
  return {
    span,
    offset: (i) => (i < last ? as + i * stackGap : 0),
    lift: (i) => (i < last ? i * lift : aceLift)
  };
}

export function createTableCards(stage, hand) {
  const { scene, cards, tweens } = stage;
  const onTable = new Map(); // kunci -> benda yang sedang tergeletak
  const ghostMaterial = cards.hud.clone();
  Object.assign(ghostMaterial, { transparent: true, opacity: 0.3, depthWrite: false });
  const flip = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);

  // Tempat berangkat kartu c yang dimainkan pemain di letak r: dari tanganku, atau dari kipas kartunya.
  function startOf(r, c) {
    const { dir, fan } = stage.layout;
    const [dx, dz] = dir[r];
    return (
      (r === 0 && hand.startOf(c)) || { p: V(dx * fan, 0.9, dz * fan), q: facing(dx, dz), s: 0.7 }
    );
  }

  // Kartu putaran sebelumnya disapu ke seberang meja.
  function sweep(want) {
    let k = 0;
    for (const [c, o] of onTable) {
      if (!want.has(c)) {
        onTable.delete(c);
        const a = k++ * 0.35;
        tweens.start(o, { p: V(-2.5 + a * 0.1, 0.05, -9 - a), q: flat(1.2 + a), s: 0.5 }, 520, {
          arc: 0.6,
          done: () => scene.remove(o)
        });
      }
    }
  }
  // trick: [{ by, cards }], by = kursi asli
  function setTrick(trick, seq, me) {
    sweep(new Set(trick.flatMap((t) => t.cards)));
    const s = TRICK_CARD;
    const step = (n) => Math.min(0.64, (stage.narrow ? 6.4 : 7) / s / n) * s;
    const rels = trick.map((t) => relativeTo(me)(t.by));
    const spots = pileSpots(
      trick.map((t, i) => ({ rel: rels[i], n: t.cards.length })),
      (CARD_H / 2) * s,
      step,
      stage.layout.pile
    );
    trick.forEach((t, i) => {
      const rel = rels[i];
      t.cards.forEach((c, j) => {
        const spot = spots[i][j];
        const to = { p: V(spot.x, spot.y, spot.z), q: flat(spot.tilt, LEAN), s };
        let o = onTable.get(c);
        if (o) {
          tweens.start(o, to, 260);
          return;
        }
        o = cards.table(c);
        putAt(o, startOf(rel, c));
        scene.add(o);
        onTable.set(c, o);
        tweens.start(o, to, 430, { delay: j * 45, arc: rel ? 0.8 : 0.3 });
      });
    });
  }

  // Kartu yang dibuang di awal ronde: dilempar satu per satu dari tangan tiap pemain ke depannya, dan tergeletak sampai
  // setTrick() menyapunya. piles = kartu tiap kursi. onLand dipanggil tiap kartu mendarat, sekali saja kalau gerakannya minimal.
  function discard(piles, me, onLand) {
    const { dir, table } = stage.layout;
    const s = DISCARD_CARD * table;
    let k = 0;
    for (let rel = 0; rel < 4; rel++) {
      const pile = piles[(me + rel) % 4];
      const spots = discardSpots(pile.length, rel, dir[rel], s, (CARD_H / 2) * s, table);
      pile.forEach((c, j) => {
        const { x, y, z, tilt } = spots[j];
        const o = cards.table(c);
        putAt(o, startOf(rel, c));
        scene.add(o);
        onTable.set(c, o);
        tweens.start(o, { p: V(x, y, z), q: flat(tilt, LEAN), s }, 560, {
          delay: k * DISCARD_GAP_MS,
          arc: rel ? 0.9 : 0.4,
          done: calm.matches && k ? undefined : onLand
        });
        k++;
      });
    }
  }

  // Menaruh satu benda papan, atau memindahkannya kalau sudah ada. from = tempat berangkat, kosong = langsung di tempat.
  function place(key, create, to, from, delay = 0) {
    let o = onTable.get(key);
    if (o) {
      const old = o.userData.to;
      if (!old?.p.equals(to.p) || !old.q.equals(to.q)) {
        o.userData.to = to;
        tweens.start(o, to, delay ? 420 : 300, { delay, arc: delay ? 1.1 : 0 });
      }
      return;
    }
    o = create();
    o.userData.to = to;
    putAt(o, from || to);
    scene.add(o);
    onTable.set(key, o);
    if (from) {
      tweens.start(o, to, 460, { arc: 0.7 });
    }
  }
  function placeColumn(list, k, { ghost, aceSide, from, want }) {
    const { table } = stage.layout;
    const x = (k - 1.5) * BOARD.columnGap * table;
    const s = BOARD.size * table;
    if (!list.length) {
      const key = 'h' + ghost;
      want.add(key);
      place(key, () => new THREE.Mesh(cards.geos[ghost], ghostMaterial), {
        p: V(x, 0.03, BOARD.z * table),
        q: flat(0),
        s
      });
      return;
    }
    const last = list.length - 1;
    const { span, offset, lift } = aceSide ? finishedColumn(last, aceSide) : openColumn(last);
    list.forEach((c, i) => {
      const z = BOARD.z - span / 2 + offset(i);
      const y = 0.06 + ((s * CARD_H) / 2) * Math.sin(BOARD.lean) + lift(i);
      const q = flat(0, BOARD.lean);
      const faceDown = aceSide && i < last;
      want.add(c);
      place(
        c,
        () => cards.table(c),
        { p: V(x, y, z * table), q: faceDown ? q.multiply(flip) : q, s },
        from(c),
        faceDown ? 380 + (last - i) * 22 : 0
      );
    });
  }
  // Tumpukan tertutup di dekat pemain di letak r. from = tempat berangkat kartu yang baru ditutup.
  function placeClosed(count, seat, r, { from, want }) {
    const { dir, table } = stage.layout;
    const a = Math.atan2(dir[r][1], dir[r][0]) - BOARD.closedAngle;
    const x = Math.cos(a) * BOARD.closedRadius * table;
    const z = Math.sin(a) * BOARD.closedRadius * table;
    for (let k = 0; k < count; k++) {
      const key = `t${seat}-${k}`;
      want.add(key);
      place(
        key,
        () => cards.table(-1),
        {
          p: V(x + ((k % 3) - 1) * 0.05, 0.05 + k * 0.016, z),
          q: flat(-a - Math.PI / 2 + (k % 2 ? 0.12 : -0.08)),
          s: BOARD.closedSize * table
        },
        k === count - 1 && from
      );
    }
  }
  // Papan: columns = 4 daftar kartu terbuka, dari yang teratas. ghosts = kartu yang ditunggu di kolom kosong, digambar samar.
  // aceSides = sisi A di tiap kolom, 'high' atau 'low', kosong kalau belum ditutup. Kolom yang ditutup dibalik dan dirapikan,
  // hanya A (kartu terakhir) yang terbuka di atasnya.
  // closedCounts = jumlah kartu yang ditutup tiap kursi, ditumpuk tertutup di dekat pemainnya. by = kursi yang baru melangkah.
  function setBoard(columns, ghosts, aceSides, closedCounts, by, me) {
    const want = new Set();
    const relOf = relativeTo(me);
    const from = (c) => by >= 0 && startOf(relOf(by), c);
    columns.forEach((list, k) =>
      placeColumn(list, k, { ghost: ghosts[k], aceSide: aceSides[k], from, want })
    );
    closedCounts.forEach((n, seat) => {
      const r = relOf(seat);
      placeClosed(n, seat, r, { from: seat === by && startOf(r, -1), want });
    });
    for (const [key, o] of onTable) {
      if (!want.has(key)) {
        onTable.delete(key);
        scene.remove(o);
      }
    }
    stage.stale = Math.max(stage.stale, 1);
  }
  function clearTable() {
    stage.stale = 3;
    for (const o of onTable.values()) {
      scene.remove(o);
    }
    onTable.clear();
  }
  return { setTrick, discard, setBoard, clearTable };
}
