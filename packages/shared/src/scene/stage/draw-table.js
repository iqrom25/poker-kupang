// Meja untuk permainan ambil dan buang (TJ): tumpukan tertutup dan kartu terbuka di tengah, buangan tiap pemain di depannya.
import * as THREE from 'three';
import { CARD_H } from '../card-paper.js';
import { createStartOf, flat, putAt, relativeTo } from './card-moves.js';
import { V } from './common.js';
import { DRAW_TABLE } from './layout.js';

const GLOW_CARD = 54; // bentuk punggung kartu, dipakai sebagai bingkai bercahaya
const FLY_MS = 420;
const FLIP = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);

export function createDrawTable(stage, hand, onTap) {
  const { scene, cards, tweens } = stage;
  const { size, lean, lift, spots, stockX, openX, shownDiscards, cardsPerLayer } = DRAW_TABLE;
  const onTable = new Map(); // kunci -> benda yang sedang tergeletak
  const startOf = createStartOf(stage, hand);
  let stockCount = 0;

  const glowMaterial = new THREE.MeshBasicMaterial({
    color: 0xffc933,
    toneMapped: false,
    transparent: true,
    depthWrite: false
  });
  // Bingkai bercahaya di bawah kartu yang boleh kuambil. Sekaligus menjadi bidang yang bisa diketuk.
  const glows = Object.fromEntries(
    ['stock', 'discard'].map((from) => {
      const glow = new THREE.Mesh(cards.geos[GLOW_CARD], glowMaterial);
      glow.layers.set(1);
      glow.visible = false;
      scene.add(glow);
      return [from, glow];
    })
  );

  // Letak kartu ke-k dari bawah di titik x, z.
  function spotAt(x, z, k, tilt = 0) {
    const { table } = stage.layout;
    const s = size * table;
    const y = 0.06 + ((s * CARD_H) / 2) * Math.sin(lean) + k * lift;
    return { p: V(x * table, y, z * table), q: flat(tilt, lean), s };
  }
  // Buangan sedikit miring, tidak rapi seperti tumpukan. Kemiringannya tetap untuk kartu yang sama.
  const messyTilt = (c) => (((c * 37) % 7) - 3) * 0.035;

  function add(key, c, at) {
    const o = cards.table(c);
    putAt(o, at);
    scene.add(o);
    onTable.set(key, o);
    return o;
  }
  function remove(key) {
    scene.remove(onTable.get(key));
    onTable.delete(key);
  }
  // Benda terbang ke tangan pemain di letak r, lalu hilang.
  function flyToHand(o, r) {
    tweens.start(o, startOf(r, -1), FLY_MS, { arc: 0.7, done: () => scene.remove(o) });
  }

  function drawStock(count, by) {
    const layers = Math.ceil(count / cardsPerLayer);
    for (let k = 0; k < layers; k++) {
      if (!onTable.has('stock' + k)) {
        add('stock' + k, -1, spotAt(stockX, 0, k));
      }
    }
    for (let k = layers; onTable.has('stock' + k); k++) {
      remove('stock' + k);
    }
    if (count < stockCount && by >= 0) {
      const o = cards.table(-1);
      putAt(o, spotAt(stockX, 0, layers));
      scene.add(o);
      flyToHand(o, by);
    }
    stockCount = count;
  }
  // Kartu penentu joker. open = null: ditutup. Kartunya dibalik di tempat.
  function drawOpen(open) {
    const faceUp = spotAt(openX, 0, 0);
    const faceDown = { ...faceUp, q: faceUp.q.clone().multiply(FLIP) };
    const target = open === null ? faceDown : faceUp;
    let o = onTable.get('open');
    if (o && open !== null && o.userData.card !== open) {
      // Tadi belum tahu kartunya, karena masuk saat sudah ditutup.
      remove('open');
      o = add('open', open, faceDown);
    } else if (!o) {
      o = open === null ? add('open', -1, faceUp) : add('open', open, target);
      o.userData.card = open;
      o.userData.shown = open !== null;
      return;
    }
    const shown = open !== null;
    if (o.userData.shown !== shown) {
      tweens.start(o, target, FLY_MS, { arc: 1 });
    }
    o.userData.shown = shown;
    o.userData.card = open ?? o.userData.card;
  }
  function drawDiscards(discards, relOf, by) {
    const want = new Set();
    discards.forEach((pile, seat) => {
      const r = relOf(seat);
      const [x, z] = spots[r];
      const first = Math.max(0, pile.length - shownDiscards);
      pile.slice(first).forEach((c, k) => {
        const to = spotAt(x, z, k, messyTilt(c));
        want.add(c);
        const o = onTable.get(c);
        if (!o) {
          tweens.start(add(c, c, startOf(r, c)), to, FLY_MS, { arc: r ? 0.7 : 0.3 });
        } else if (o.userData.k !== k) {
          tweens.start(o, to, 200);
        }
        onTable.get(c).userData.k = k;
      });
    });
    for (const [key, o] of onTable) {
      if (typeof key !== 'number' || want.has(key)) {
        continue;
      }
      onTable.delete(key);
      const taken = !discards.some((pile) => pile.includes(key));
      if (taken && by >= 0) {
        flyToHand(o, by);
      } else {
        scene.remove(o);
      }
    }
  }
  // stock = sisa tumpukan, open = kartu terbuka atau null kalau ditutup, discards = buangan tiap kursi, by = kursi yang baru melangkah atau -1.
  function setDrawTable({ stock, open, discards, by, me }) {
    const relOf = relativeTo(me);
    const mover = by < 0 ? -1 : relOf(by);
    drawStock(stock, mover);
    drawOpen(open);
    drawDiscards(discards, relOf, mover);
    stage.stale = Math.max(stage.stale, 1);
  }
  // Yang boleh kuambil sekarang: { stock, discard }. Buangan pemain sebelumku selalu di kananku.
  function setOffers({ stock, discard }) {
    const places = { stock: [stockX, 0], discard: spots[3] };
    for (const [from, on] of Object.entries({ stock, discard })) {
      const glow = glows[from];
      const { p, q, s } = spotAt(...places[from], 0);
      glow.visible = on;
      putAt(glow, { p: p.setY(p.y - 0.02), q, s: s * 1.2 });
    }
  }
  function clearDrawTable() {
    for (const key of [...onTable.keys()]) {
      remove(key);
    }
    stockCount = 0;
    setOffers({ stock: false, discard: false });
  }

  const ray = new THREE.Raycaster();
  ray.layers.set(1);
  stage.canvas.addEventListener('click', (e) => {
    if (hand.covers(e)) {
      return;
    }
    const box = stage.canvas.getBoundingClientRect();
    const point = new THREE.Vector2(
      ((e.clientX - box.left) / stage.width) * 2 - 1,
      1 - ((e.clientY - box.top) / stage.height) * 2
    );
    ray.setFromCamera(point, stage.camera);
    const from = Object.keys(glows).find(
      (name) => glows[name].visible && ray.intersectObject(glows[name]).length
    );
    if (from) {
      onTap(from);
    }
  });
  return { setDrawTable, setOffers, clearDrawTable };
}
