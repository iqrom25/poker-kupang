// Kartu di tanganku, digambar di atas adegan dengan satuan piksel layar.
import * as THREE from 'three';
import { CARD_H } from '../card-paper.js';
import { V } from './common.js';
import { listenHand } from './hand-input.js';

const Z = V(0, 0, 1);
const FRAME_CARD = 54; // bentuk punggung kartu, sedikit dibesarkan menjadi bingkai

// Ukuran kartu dan jarak antar kartu untuk n kartu di layar ini.
function measure({ width: W, height: H, smallHand }, n) {
  const phone = W < 640;
  const twoRows = phone && !smallHand && H > 560;
  const rows = twoRows && n > 7 ? 2 : 1;
  const per = Math.ceil(n / rows);
  let cw = rows === 2 || phone ? Math.min(W * 0.19, 88) : Math.min(116, H * 0.15);
  cw = Math.min(cw, H * 0.17);
  const step = Math.min(cw * (rows === 2 ? 0.82 : 0.7), (W - 28 - cw) / Math.max(1, per - 1));
  // tinggi tetap selama ronde supaya kamera tidak bergeser. Kalau tinggal satu baris, kartunya naik ke tengah ruang itu
  const need = twoRows ? 2 : 1;
  return { cw, ch: cw * CARD_H, rows, per, step, rowH: cw * 0.82, need };
}

export function createHand(stage, { onTap, onReorder }) {
  const { hud, cards, tweens } = stage;
  const meshes = new Map(); // kartu -> bentuknya
  const lastPos = new Map(); // tempat terakhir kartu di layar, supaya kartu yang dimainkan berangkat dari situ
  let hand = [];
  let sel = new Set();
  let playable = null;
  let focus = -1;
  let size = {};

  function metrics() {
    size = measure(stage, Math.max(hand.length, 1));
    stage.handHeight = Math.round(
      size.ch * 0.92 + (size.need === 2 ? size.rowH : 0) + size.cw * 0.2
    );
    document.documentElement.style.setProperty('--hand', stage.handHeight + 'px');
  }
  // Baris dan urutan kartu ke-i di barisnya
  function rowOf(i) {
    const { rows, per } = size;
    if (rows === 1) {
      return { index: i, count: hand.length, lift: size.need > 1 ? size.rowH / 2 : 0 };
    }
    return i < per
      ? { index: i, count: per, lift: size.rowH }
      : { index: i - per, count: hand.length - per, lift: 0 };
  }
  function raise(c, i) {
    if (sel.has(c)) {
      return size.cw * 0.24;
    }
    return focus === i || input.hovered() === c ? size.cw * 0.08 : 0;
  }
  function slot(i) {
    const { index, count, lift } = rowOf(i);
    const k = index - (count - 1) / 2;
    const bend = size.rows === 1 ? 1 : 0.35;
    return {
      p: V(
        stage.width / 2 + k * size.step,
        size.ch * 0.42 + lift - k * k * size.step * 0.018 * bend + raise(hand[i], i),
        i + 1
      ),
      r: -k * 0.022 * bend
    };
  }
  function layout(snap) {
    metrics();
    const drag = input.dragging();
    hand.forEach((c, i) => {
      const m = meshes.get(c);
      if (!m) {
        return;
      }
      const s = slot(i);
      m.material = playable && !playable.has(c) && !sel.has(c) ? cards.dim : cards.hud;
      const to = { p: s.p, q: new THREE.Quaternion().setFromAxisAngle(Z, s.r), s: size.cw };
      const { fresh } = m.userData;
      m.userData.to = to;
      m.userData.fresh = false;
      if (drag?.c === c) {
        tweens.cancel(m);
        m.position.set(drag.x, drag.y, 60);
        m.quaternion.identity();
        m.scale.setScalar(size.cw * 1.1);
      } else if (snap) {
        tweens.cancel(m);
        m.position.copy(to.p);
        m.quaternion.copy(to.q);
        m.scale.setScalar(to.s);
      } else {
        tweens.start(m, to, fresh ? 420 : 200, { delay: fresh ? i * 38 : 0 });
      }
    });
  }
  // Bingkai emas untuk kartu istimewa, misalnya joker di TJ.
  const frameMaterial = new THREE.MeshBasicMaterial({ color: 0xf0a51e, toneMapped: false });
  function addFrame(m) {
    const frame = new THREE.Mesh(cards.geos[FRAME_CARD], frameMaterial);
    frame.scale.set(1.1, 1.075, 1);
    frame.position.z = -0.002;
    m.add(frame);
    m.userData.frame = frame;
  }
  // Bingkai bisa hilang di tengah ronde, misalnya saat joker ditutup.
  function updateFrame(m, on) {
    if (on && !m.userData.frame) {
      addFrame(m);
    } else if (!on && m.userData.frame) {
      m.remove(m.userData.frame);
      m.userData.frame = null;
    }
  }
  // playSet = kartu yang bisa dimainkan (yang lain diredupkan), atau null. markedCards = kartu yang dibingkai.
  function set(h, playSet, selected, focusIndex = -1, markedCards = new Set()) {
    hand = h;
    input.keep(h);
    playable = playSet;
    sel = selected;
    focus = focusIndex;
    for (const [c, m] of meshes) {
      if (!h.includes(c)) {
        hud.remove(m);
        meshes.delete(c);
      }
    }
    for (const c of h) {
      if (!meshes.has(c)) {
        const m = cards.hand(c);
        m.position.set(stage.width / 2, stage.height * 0.6, 40);
        m.scale.setScalar(size.cw * 0.6 || 40);
        m.userData.fresh = true;
        hud.add(m);
        meshes.set(c, m);
      }
      updateFrame(meshes.get(c), markedCards.has(c));
    }
    layout();
  }
  const input = listenHand(stage.canvas, {
    stage,
    cards: () => hand,
    meshOf: (c) => meshes.get(c),
    size: () => size,
    slot,
    layout,
    onTap,
    onReorder
  });

  return {
    set,
    metrics,
    layout,
    dragging: () => !!input.dragging(),
    covers: input.covers, // sentuhan ini mengenai kartu tangan
    // Titik 3D yang tampak persis di posisi kartu tangan
    startOf(c) {
      const s = lastPos.get(c);
      if (!s) {
        return null;
      }
      const { camera: cam, width, height } = stage;
      const dist = 6;
      const pxPerUnit = height / (2 * Math.tan((cam.fov * Math.PI) / 360) * dist);
      const p = V((s.x / width) * 2 - 1, (s.y / height) * 2 - 1, 0.5)
        .unproject(cam)
        .sub(cam.position);
      const fwd = V(0, 0, 0);
      cam.getWorldDirection(fwd);
      p.multiplyScalar(dist / p.dot(fwd)).add(cam.position);
      return { p, q: cam.quaternion.clone(), s: size.cw / pxPerUnit };
    },
    remember() {
      for (const [c, m] of meshes) {
        lastPos.set(c, { x: m.position.x, y: m.position.y });
      }
    }
  };
}
