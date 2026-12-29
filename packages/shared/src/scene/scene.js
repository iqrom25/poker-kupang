// Panggung 3D: teras tepi pantai Kupang saat sore, meja bertaplak tenun, tiga lawan, dan kartu.
import * as THREE from 'three';
import { makeCards, ikatBand, pen, CARD_H } from './cards.js';
import { buildPerson, disposePerson } from './person.js';
import { LOCAL } from '../avatar/avatar.js';
import { buildArena } from './arena.js';
import { pileSpots, LEAN } from '../cards/pile.js';
import { surface, relief, contact, createEffects, shared } from './gfx.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, p) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  p?.add(o);
  return o;
};
const ease = (t) => 1 - (1 - t) ** 3;
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(pen(c), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Posisi relatif dari sudut pandangku: 0 aku (bawah), 1 kiri, 2 atas, 3 kanan = searah jarum jam.
// Di layar tegak meja lebih kecil dan pemain kiri-kanan duduk agak ke belakang, supaya ketiganya masuk layar.
const WIDE = {
  pile: { z: 1.8, gap: 0.34 },
  dir: [
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 0]
  ],
  table: 1,
  seat: 6.7,
  fan: 4.35,
  fanSize: 1,
  glow: 3.75,
  glowSize: 1
};
const TALL = {
  pile: { z: 2.45, gap: 0.26 },
  dir: [
    [0, 1],
    [-0.83, -0.56],
    [0, -1],
    [0.83, -0.56]
  ],
  table: 0.8,
  seat: 5.55,
  fan: 3.55,
  fanSize: 0.86,
  glow: 2.95,
  glowSize: 0.82
};

// Papan: empat tumpukan menurun, satu tiap gambar. Meja dilihat dari lebih atas. Kartu teratas dan terbawah tiap tumpukan terbaca jelas,
// karena hanya kedua ujung itu yang bisa disambung; kartu di antaranya dirapatkan. endGap, tightGap = jarak antar kartu, closedRadius = letak kartu yang ditutup.
const BOARD = {
  size: 1.86,
  columnGap: 2,
  endGap: 0.62,
  tightGap: 0.15,
  z: 0.12,
  lean: 0.16,
  fan: 4.95,
  stackGap: 0.035,
  as: 0.5,
  closedRadius: 4.6,
  closedAngle: 0.62,
  closedSize: 0.74
};

export async function createScene(
  canvas,
  { onTap, onReorder, arena: firstArena = 'pantai', boardView = false, quality }
) {
  const R = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  R.autoClear = false;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
  cam.layers.enable(1);
  // Mutu grafis: HP mulai dari versi ringan, laptop dari versi penuh. Lihat gfx.js.
  const fx = createEffects(R);
  let level = quality ?? (matchMedia('(pointer: coarse)').matches ? 1 : 2);
  const hud = new THREE.Scene();
  const hcam = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  const cards = await makeCards(Math.min(8, R.capabilities.getMaxAnisotropy()));

  // cahaya sore
  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x9a6a58, 2.1);
  S.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.3);
  sun.position.set(-9, 15, -5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 45 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  S.add(sun);

  // arena di sekeliling meja
  let arena = null;
  let arenaId = '';
  let stale = 3; // berapa gambar lagi yang bayangan, pantulan, dan AO-nya harus dihitung penuh
  function setArena(id) {
    if (id === arenaId) {
      return;
    }
    arenaId = id;
    stale = 3;
    if (arena) {
      S.remove(arena.group);
      arena.dispose();
    }
    arena = buildArena(id);
    S.add(arena.group);
    const [sky, ground, amb, col, power, pos] = arena.light;
    hemi.color.set(sky);
    hemi.groundColor.set(ground);
    hemi.intensity = amb;
    sun.color.set(col);
    sun.intensity = power;
    sun.position.set(...pos);
  }
  setArena(firstArena);
  const wood = surface(mat(0x5b3520), { scale: [1.2, 0.2, 1.2], tint: 0.25 });

  // meja + taplak tenun
  const cloth = canvasTex(1024, 1024, (x, w) => {
    const c = w / 2;
    x.fillStyle = '#7d1420';
    x.fillRect(0, 0, w, w);
    const ring = (r, h, n, col) => {
      for (let i = 0; i < n; i++) {
        x.save();
        x.translate(c, c);
        x.rotate((i / n) * Math.PI * 2);
        const s = 2 * r * Math.tan(Math.PI / n) + 1.5;
        ikatBand(x, -s / 2, -r - h / 2, s, h, col, s);
        x.restore();
      }
    };
    x.strokeStyle = '#e2a72e';
    x.lineWidth = 5;
    for (const r of [484, 398, 344, 336]) {
      x.beginPath();
      x.arc(c, c, r, 0, 7);
      x.stroke();
    }
    ring(441, 74, 36, ['#1d2740', '#fffaf0', '#b3202c']);
    ring(371, 42, 60, ['#e2a72e', '#7d1420', '#fffaf0']);
    x.globalAlpha = 0.07;
    x.fillStyle = '#ffd9a0';
    for (let i = 0; i < w; i += 4) {
      x.fillRect(0, i, w, 1);
      x.fillRect(i, 0, 1, w);
    }
  });
  cloth.anisotropy = 8;
  cloth.center.set(0.5, 0.5);
  const T = new THREE.Group();
  S.add(T);
  let L = WIDE;
  const lacquer = surface(
    new THREE.MeshPhongMaterial({ color: 0x8c5230, specular: 0x553a28, shininess: 45 }),
    { scale: [0.5, 2.5, 0.5], bump: 0.2, tint: 0.25 }
  );
  const blobs = [contact(13, 0.62)];
  S.add(blobs[0]);
  const table = mesh(
    new THREE.CylinderGeometry(5.1, 5.1, 0.1, 72),
    [
      mat(0x5e0f19),
      relief(
        surface(mat(0xffffff, { map: cloth }), { scale: [1.6, 1.6, 1.6], bump: 0.16, tint: 0.07 }),
        0.9,
        512
      ),
      wood
    ],
    0,
    -0.05,
    0,
    T
  );
  table.receiveShadow = table.castShadow = true;
  const rim = mesh(new THREE.TorusGeometry(5.16, 0.17, 10, 72), lacquer, 0, -0.1, 0, T);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  mesh(new THREE.CylinderGeometry(0.6, 1.2, 1.7, 16), wood, 0, -0.95, 0, T);

  // para lawan
  const fanAt = () => (boardView ? BOARD.fan * L.table : L.fan); // letak kipas kartu lawan
  const people = [null, null, null, null];
  const fans = [null];
  const keys = [];
  function setPeople(list) {
    // avatar untuk posisi 1 (kiri), 2 (atas), 3 (kanan)
    list.forEach((av, k) => {
      const i = k + 1;
      const key = String(av);
      if (keys[i] === key) {
        return;
      }
      keys[i] = key;
      stale = 3;
      if (people[i]) {
        S.remove(people[i]);
        disposePerson(people[i]);
      }
      const g = buildPerson(av);
      g.scale.setScalar(1.12);
      S.add(g);
      people[i] = g;
      sit(i);
    });
  }
  const sit = (i) => {
    const [dx, dz] = L.dir[i];
    const g = people[i];
    const f = fans[i];
    const y = Math.atan2(-dx, -dz);
    g.position.set(dx * L.seat, -0.9, dz * L.seat);
    g.rotation.y = y;
    if (f) {
      f.position.set(dx * fanAt(), 0.72, dz * fanAt());
      f.rotation.y = y;
      f.scale.setScalar(L.fanSize);
    }
    blobs[i] ??= S.add(contact(4.6, 0.6)).children.at(-1);
    blobs[i].position.set(dx * L.seat, -1.65, dz * L.seat);
  };
  setPeople(LOCAL.slice(0, 3));
  for (let i = 1; i < 4; i++) {
    const f = new THREE.Group();
    S.add(f);
    fans.push(f);
    sit(i);
    for (let k = 0; k < 16; k++) {
      const c = cards.table(-1);
      c.visible = false;
      f.add(c);
    }
  }

  // foto avatar untuk menu: dirender di kanvas utama lalu langsung disalin
  const studio = new THREE.Scene();
  const pcam = new THREE.PerspectiveCamera(29, 1, 0.1, 50);
  const shots = new Map();
  pcam.position.set(0, 2.75, 9.2);
  const FRAMING = { full: [29, 2.3], head: [19.5, 2.98], face: [12.5, 2.4], body: [18.5, 1.25] }; // [bukaan lensa, tinggi titik tengah]
  studio.background = new THREE.Color(0xffcf8c);
  studio.add(new THREE.HemisphereLight(0xfff0dc, 0x9a6a58, 2.4));
  const key = new THREE.DirectionalLight(0xffe6c0, 2.2);
  key.position.set(-4, 6, 7);
  studio.add(key);
  function portraits(list, view = 'full') {
    // -> [dataURL]
    const need = [...new Map(list.map((a) => [view + a, a]))].filter(([k]) => !shots.has(k));
    const size = Math.min(160, W, H);
    const px = size * R.getPixelRatio();
    if (need.length) {
      const c = document.createElement('canvas');
      c.width = c.height = 200;
      const x = pen(c);
      pcam.fov = FRAMING[view][0];
      pcam.updateProjectionMatrix();
      pcam.lookAt(0, FRAMING[view][1], 0);
      R.setViewport(0, 0, size, size);
      R.setScissor(0, 0, size, size);
      R.setScissorTest(true);
      for (const [k, a] of need) {
        const g = buildPerson(a);
        g.rotation.y = -0.28;
        studio.add(g);
        R.clear();
        R.render(studio, pcam);
        x.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, 200, 200);
        studio.remove(g);
        disposePerson(g);
        if (shots.size > 400) {
          shots.clear();
        }
        shots.set(k, c.toDataURL('image/jpeg', 0.9));
      }
      R.setScissorTest(false);
      R.setViewport(0, 0, W, H);
      frame();
    }
    return list.map((a) => shots.get(view + a));
  }
  // Gambar kecil arena untuk Pengaturan. Hanya dipakai saat membuat ulang file assets/arena-*.webp, karena terlalu berat untuk HP.
  const views = new Map();
  const vcam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 300);
  vcam.layers.enable(1);
  vcam.position.set(2.4, 3.6, 13.5);
  vcam.lookAt(-0.4, 1.9, -3);
  function arenaShot(id) {
    if (!views.has(id)) {
      const w = Math.min(320, W);
      const h = w / 1.6;
      const q = R.getPixelRatio();
      const was = arenaId;
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 200;
      setArena(id);
      arena.update(1, vcam.position);
      R.setViewport(0, 0, w, h);
      R.setScissor(0, 0, w, h);
      R.setScissorTest(true);
      draw(vcam);
      pen(c).drawImage(canvas, 0, canvas.height - h * q, w * q, h * q, 0, 0, 320, 200);
      R.setScissorTest(false);
      R.setViewport(0, 0, W, H);
      setArena(was);
      frame();
      views.set(id, c.toDataURL('image/jpeg', 0.88));
    }
    return views.get(id);
  }
  const glow = mesh(
    new THREE.RingGeometry(0.95, 1.35, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffd76a,
      transparent: true,
      opacity: 0.8,
      depthWrite: false
    }),
    0,
    0.012,
    0,
    S
  );
  glow.layers.set(1);
  glow.rotation.x = -Math.PI / 2;
  glow.visible = false;

  // ---- animasi ----
  const tw = new Set();
  function tween(o, to, dur, { delay = 0, arc = 0, done } = {}) {
    for (const t of tw) {
      if (t.o === o) {
        tw.delete(t);
      }
    }
    if (calm.matches) {
      dur = Math.min(dur, 80);
      delay = 0;
      arc = 0;
    }
    tw.add({
      o,
      p: o.position.clone(),
      q: o.quaternion.clone(),
      s: o.scale.x,
      to,
      t0: performance.now() + delay,
      dur,
      arc,
      done
    });
  }
  function stepTweens(now) {
    for (const t of tw) {
      const k = Math.min(1, (now - t.t0) / t.dur);
      if (k < 0) {
        continue;
      }
      const e = ease(k);
      t.o.position.lerpVectors(t.p, t.to.p, e);
      t.o.position.y += Math.sin(k * Math.PI) * t.arc;
      if (t.to.q) {
        t.o.quaternion.slerpQuaternions(t.q, t.to.q, e);
      }
      if (t.to.s) {
        t.o.scale.setScalar(t.s + (t.to.s - t.s) * e);
      }
      if (k >= 1) {
        tw.delete(t);
        t.done?.();
      }
    }
  }

  // ---- ukuran layar & kamera ----
  let W = 1;
  let H = 1;
  let handH = 0;
  let menu = true;
  let camK = 1;
  let narrow = false;
  let offY = 0;
  const look = V(0, 0, 0);
  const from = {};
  const goal = {};
  const PITCH = boardView ? { wide: 0.64, tall: 0.8 } : { wide: 0.42, tall: 0.37 };
  function pose(m) {
    const a = W / H;
    if (m) {
      return {
        p: V(a < 1 ? 1.5 : 3.6, 2.9, a < 1 ? 17 : 13),
        l: V(a < 1 ? 0 : -1.6, a < 1 ? -3 : 1.5, -3),
        f: a < 1 ? 58 : 44,
        o: 0
      };
    }
    // Sudut pandang duduk di meja: rendah, tapi kepala lawan sampai tepi meja harus muat di antara header dan tombol.
    // Di layar tegak ruang sisanya diberikan ke arena di atas kepala lawan, jadi meja merapat ke bawah.
    const f = narrow ? 50 : 46;
    const pitch = narrow ? PITCH.tall : PITCH.wide;
    const short = H < 520;
    const top = narrow ? 150 : short ? 66 : 100;
    const bottom = H - handH - (narrow ? 158 : short ? 44 : 96);
    const k = H / 2 / Math.tan((f * Math.PI) / 360);
    const sn = Math.sin(pitch);
    const cs = Math.cos(pitch);
    // titik (y, z) di layar
    const at = (d, y, z) => {
      const depth = d - y * sn - z * cs;
      return { y: H / 2 - ((y * cs - z * sn) / depth) * k, depth };
    };
    const fits = (d) =>
      narrow
        ? (5.9 / at(d, 1, L.dir[1][1] * L.seat).depth) * k <= W / 2 &&
          (4.3 / at(d, 0, 0).depth) * k <= W / 2
        : (7.8 / at(d, 1, 0).depth) * k <= W / 2;
    let d = 8;
    let hi;
    let lo;
    for (; d < 60; d += 0.2) {
      hi = at(d, 2.5, -L.seat).y;
      lo = at(d, 0, 5.3 * L.table).y;
      if (lo - hi <= bottom - top && fits(d)) {
        break;
      }
    }
    return {
      p: V(0, sn * d, cs * d),
      l: V(0, 0, 0),
      f,
      o: narrow ? lo - bottom : (hi + lo) / 2 - (top + bottom) / 2
    };
  }
  function go(m, snap) {
    menu = m;
    Object.assign(from, { p: cam.position.clone(), l: look.clone(), f: cam.fov, o: offY });
    Object.assign(goal, pose(m));
    camK = snap || calm.matches ? 1 : 0;
    if (camK) {
      setCam(1);
    }
  }
  function setCam(e) {
    cam.position.lerpVectors(from.p, goal.p, e);
    look.lerpVectors(from.l, goal.l, e);
    cam.fov = from.f + (goal.f - from.f) * e;
    offY = from.o + (goal.o - from.o) * e;
    cam.setViewOffset(W, H, 0, offY, W, H);
    cam.lookAt(look);
  }
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    narrow = W / H < 0.95;
    const was = L;
    L = narrow ? TALL : WIDE;
    if (L !== was) {
      T.scale.set(L.table, 1, L.table);
      blobs[0].scale.setScalar(L.table);
      for (let i = 1; i < 4; i++) {
        sit(i);
      }
      glow.scale.setScalar(L.glowSize);
      setTurn(turnRel);
    }
    const ratio = Math.min([1.4, 1.75, 2][level], devicePixelRatio || 1);
    R.setPixelRatio(ratio);
    R.setSize(W, H, false);
    fx.size(W, H, ratio, level);
    cam.aspect = W / H;
    Object.assign(hcam, { right: W, top: H });
    hcam.updateProjectionMatrix();
    metrics();
    go(menu, true);
    layoutHand(true);
    stale = 3;
  }

  // ---- kartu di tanganku (piksel layar) ----
  let hand = [];
  let sel = new Set();
  let playable = null;
  let focus = -1;
  let M = {};
  const hm = new Map();
  let hovered = -1;
  let press = null;
  function metrics() {
    const n = Math.max(hand.length, 1);
    const rows = W < 640 && n > 7 && H > 560 ? 2 : 1;
    const per = Math.ceil(n / rows);
    let cw = rows === 2 || W < 640 ? Math.min(W * 0.19, 88) : Math.min(116, H * 0.15);
    cw = Math.min(cw, H * 0.17);
    const step = Math.min(cw * (rows === 2 ? 0.82 : 0.7), (W - 28 - cw) / Math.max(1, per - 1));
    const need = W < 640 && H > 560 ? 2 : 1; // tinggi tetap selama ronde supaya kamera tidak bergeser. Kalau tinggal satu baris, kartunya naik ke tengah ruang itu
    M = { cw, ch: cw * CARD_H, rows, per, step, rowH: cw * 0.82, need };
    handH = Math.round(M.ch * 0.92 + (need === 2 ? M.rowH : 0) + cw * 0.2);
    document.documentElement.style.setProperty('--hand', handH + 'px');
  }
  function slot(i) {
    const n = hand.length;
    const { cw, ch, rows, per, step, rowH } = M;
    const row = rows === 2 && i >= per ? 1 : 0;
    const cnt = rows === 1 ? n : row ? n - per : per;
    const k = (rows === 1 ? i : row ? i - per : i) - (cnt - 1) / 2;
    const bend = rows === 1 ? 1 : 0.35;
    const c = hand[i];
    const up = sel.has(c) ? cw * 0.24 : focus === i || hovered === c ? cw * 0.08 : 0;
    return {
      p: V(
        W / 2 + k * step,
        ch * 0.42 +
          (rows === 2 && !row ? rowH : rows < M.need ? rowH / 2 : 0) -
          k * k * step * 0.018 * bend +
          up,
        i + 1
      ),
      r: -k * 0.022 * bend
    };
  }
  const Z = V(0, 0, 1);
  function layoutHand(snap) {
    metrics();
    hand.forEach((c, i) => {
      const m = hm.get(c);
      if (!m) {
        return;
      }
      const s = slot(i);
      m.material = playable && !playable.has(c) && !sel.has(c) ? cards.dim : cards.hud;
      const to = { p: s.p, q: new THREE.Quaternion().setFromAxisAngle(Z, s.r), s: M.cw };
      m.userData.to = to;
      if (press?.moved && press.c === c) {
        for (const t of tw) {
          if (t.o === m) {
            tw.delete(t);
          }
        }
        m.position.set(press.x, press.y, 60);
        m.quaternion.identity();
        m.scale.setScalar(M.cw * 1.1);
        m.userData.fresh = false;
        return;
      }
      if (snap) {
        for (const t of tw) {
          if (t.o === m) {
            tw.delete(t);
          }
        }
        m.position.copy(to.p);
        m.quaternion.copy(to.q);
        m.scale.setScalar(to.s);
      } else {
        tween(m, to, m.userData.fresh ? 420 : 200, { delay: m.userData.fresh ? i * 38 : 0 });
      }
      m.userData.fresh = false;
    });
  }
  function setHand(h, playSet, selected, focusIndex = -1) {
    hand = h;
    if (press && !h.includes(press.c)) {
      press = null;
    }
    playable = playSet;
    sel = selected;
    focus = focusIndex;
    for (const [c, m] of hm) {
      if (!h.includes(c)) {
        hud.remove(m);
        hm.delete(c);
      }
    }
    for (const c of h) {
      if (!hm.has(c)) {
        const m = cards.hand(c);
        m.position.set(W / 2, H * 0.6, 40);
        m.scale.setScalar(M.cw * 0.6 || 40);
        m.userData.fresh = true;
        hud.add(m);
        hm.set(c, m);
      }
    }
    layoutHand();
  }

  // ---- kartu di meja ----
  const onTable = new Map();
  const lastPos = new Map();
  const flat = (a, lean = 0) =>
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + lean, 0, a));
  const cs = () => 1.9;
  function fromHand(c) {
    // titik 3D yang tampak persis di posisi kartu tangan
    const s = lastPos.get(c);
    if (!s) {
      return null;
    }
    const dist = 6;
    const pxPerUnit = H / (2 * Math.tan((cam.fov * Math.PI) / 360) * dist);
    const p = V((s.x / W) * 2 - 1, (s.y / H) * 2 - 1, 0.5)
      .unproject(cam)
      .sub(cam.position);
    const fwd = V(0, 0, 0);
    cam.getWorldDirection(fwd);
    p.multiplyScalar(dist / p.dot(fwd)).add(cam.position);
    return { p, q: cam.quaternion.clone(), s: M.cw / pxPerUnit };
  }
  function setTrick(trick, seq, me) {
    // trick: [{by, cards}], by = kursi asli
    const want = new Set(trick.flatMap((t) => t.cards));
    let k = 0;
    for (const [c, o] of onTable) {
      if (!want.has(c)) {
        onTable.delete(c);
        const a = k++ * 0.35;
        tween(o, { p: V(-2.5 + a * 0.1, 0.05, -9 - a), q: flat(1.2 + a), s: 0.5 }, 520, {
          arc: 0.6,
          done: () => S.remove(o)
        });
      }
    }
    const s = cs();
    const step = (n) => Math.min(0.64, (narrow ? 6.4 : 7) / s / n) * s;
    const rels = trick.map((t) => (t.by - me + 4) % 4);
    const spots = pileSpots(
      trick.map((t, i) => ({ rel: rels[i], n: t.cards.length })),
      (CARD_H / 2) * s,
      step,
      L.pile
    );
    trick.forEach((t, i) => {
      const rel = rels[i];
      const [dx, dz] = L.dir[rel];
      t.cards.forEach((c, j) => {
        const a = spots[i][j];
        const to = { p: V(a.x, a.y, a.z), q: flat(a.tilt, LEAN), s };
        let o = onTable.get(c);
        if (!o) {
          o = cards.table(c);
          const a = rel === 0 && fromHand(c);
          if (a) {
            o.position.copy(a.p);
            o.quaternion.copy(a.q);
            o.scale.setScalar(a.s);
          } else {
            o.position.set(dx * L.fan, 0.9, dz * L.fan);
            o.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0));
            o.scale.setScalar(0.7);
          }
          S.add(o);
          onTable.set(c, o);
          tween(o, to, 430, { delay: j * 45, arc: rel ? 0.8 : 0.3 });
        } else {
          tween(o, to, 260);
        }
      });
    });
  }
  // Papan: columns = 4 daftar kartu terbuka, dari yang teratas. ghosts = kartu yang ditunggu di kolom kosong, digambar samar.
  // finished = kolom yang sudah ditutup A: kartunya dibalik dan dirapikan, hanya A (kartu terakhir) yang terbuka di atasnya.
  // closedCounts = jumlah kartu yang ditutup tiap kursi, ditumpuk tertutup di dekat pemainnya. by = kursi yang baru melangkah.
  const ghostMaterial = cards.hud.clone();
  Object.assign(ghostMaterial, { transparent: true, opacity: 0.3, depthWrite: false });
  const flip = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
  function setBoard(columns, ghosts, finished, closedCounts, by, me) {
    const q = BOARD;
    const rel = (by - me + 4) % 4;
    const want = new Set();
    const startOf = (r, c) => {
      const a = r === 0 && fromHand(c);
      const [dx, dz] = L.dir[r];
      return (
        a || {
          p: V(dx * L.fan, 0.9, dz * L.fan),
          q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0)),
          s: 0.7
        }
      );
    };
    const place = (key, create, to, origin, wait = 0) => {
      want.add(key);
      let o = onTable.get(key);
      if (o) {
        if (!o.userData.to?.p.equals(to.p) || !o.userData.to.q.equals(to.q)) {
          o.userData.to = to;
          tween(o, to, wait ? 420 : 300, { delay: wait, arc: wait ? 1.1 : 0 });
        }
        return;
      }
      o = create();
      o.userData.to = to;
      const a = origin || to;
      o.position.copy(a.p);
      o.quaternion.copy(a.q);
      o.scale.setScalar(a.s);
      S.add(o);
      onTable.set(key, o);
      if (origin) {
        tween(o, to, 460, { arc: 0.7 });
      }
    };
    columns.forEach((list, k) => {
      const x = (k - 1.5) * q.columnGap * L.table;
      const s = q.size * L.table;
      const isFinished = finished[k];
      const n = list.length - 1;
      const span = isFinished
        ? q.as + (n - 1) * q.stackGap
        : n > 0
          ? q.endGap + (n - 1) * q.tightGap
          : 0;
      if (!list.length) {
        place('h' + ghosts[k], () => new THREE.Mesh(cards.geos[ghosts[k]], ghostMaterial), {
          p: V(x, 0.03, q.z * L.table),
          q: flat(0),
          s
        });
      }
      list.forEach((c, i) => {
        const z =
          q.z -
          span / 2 +
          (isFinished ? (i < n ? i * q.stackGap : span) : i ? q.endGap + (i - 1) * q.tightGap : 0);
        const faceUp = flat(0, q.lean);
        const faceDown = isFinished && i < n;
        place(
          c,
          () => cards.table(c),
          {
            p: V(x, 0.06 + ((s * CARD_H) / 2) * Math.sin(q.lean) + i * 0.016, z * L.table),
            q: faceDown ? faceUp.multiply(flip) : faceUp,
            s
          },
          by >= 0 && startOf(rel, c),
          faceDown ? 380 + (n - i) * 22 : 0
        );
      });
    });
    closedCounts.forEach((n, seat) => {
      const r = (seat - me + 4) % 4;
      const a = Math.atan2(L.dir[r][1], L.dir[r][0]) - q.closedAngle;
      const x = Math.cos(a) * q.closedRadius * L.table;
      const z = Math.sin(a) * q.closedRadius * L.table;
      for (let k = 0; k < n; k++) {
        place(
          `t${seat}-${k}`,
          () => cards.table(-1),
          {
            p: V(x + ((k % 3) - 1) * 0.05, 0.05 + k * 0.016, z),
            q: flat(-a - Math.PI / 2 + (k % 2 ? 0.12 : -0.08)),
            s: q.closedSize * L.table
          },
          seat === by && k === n - 1 && startOf(r, -1)
        );
      }
    });
    for (const [key, o] of onTable) {
      if (!want.has(key)) {
        onTable.delete(key);
        S.remove(o);
      }
    }
    stale = Math.max(stale, 1);
  }
  function clearTable() {
    stale = 3;
    for (const o of onTable.values()) {
      S.remove(o);
    }
    onTable.clear();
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
    stale = Math.max(stale, 1);
  }
  let turnRel = -1;
  function setTurn(rel) {
    turnRel = rel;
    glow.visible = rel >= 0;
    if (rel >= 0) {
      glow.position.set(L.dir[rel][0] * L.glow, 0.012, L.dir[rel][1] * L.glow);
    }
  }

  // ---- sentuhan ----
  function hit(e) {
    const b = canvas.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = H - (e.clientY - b.top);
    for (let i = hand.length - 1; i >= 0; i--) {
      const m = hm.get(hand[i]);
      const t = m?.userData.to;
      if (!t) {
        continue;
      }
      const dx = x - t.p.x;
      const dy = y - t.p.y;
      if (Math.abs(dx) < M.cw / 2 && Math.abs(dy) < M.ch / 2) {
        return hand[i];
      }
    }
    return -1;
  }
  // Ketuk = pilih, geser = pindahkan kartu. Susunan baru dikirim setiap kali kartu melewati tempat kartu lain.
  const xy = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: H - (e.clientY - b.top) };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (press || e.button) {
      return;
    }
    const c = hit(e);
    if (c < 0) {
      return;
    }
    const p = xy(e);
    const m = hm.get(c);
    press = {
      id: e.pointerId,
      c,
      x0: p.x,
      y0: p.y,
      dx: m.position.x - p.x,
      dy: m.position.y - p.y,
      x: 0,
      y: 0,
      moved: false
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* penunjuk sudah lepas */
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (press) {
      if (e.pointerId !== press.id) {
        return;
      }
      const p = xy(e);
      if (!press.moved && Math.hypot(p.x - press.x0, p.y - press.y0) < 9) {
        return;
      }
      press.moved = true;
      hovered = -1;
      canvas.style.cursor = 'grabbing';
      press.x = p.x + press.dx;
      press.y = p.y + press.dy;
      let best = 0;
      let near = Infinity;
      hand.forEach((_, i) => {
        const q = slot(i).p;
        const d = Math.hypot(press.x - q.x, press.y - q.y);
        if (d < near) {
          near = d;
          best = i;
        }
      });
      const from = hand.indexOf(press.c);
      if (best !== from) {
        const h = hand.filter((c) => c !== press.c);
        h.splice(best, 0, press.c);
        onReorder(h);
      } else {
        layoutHand();
      }
      return;
    }
    if (e.pointerType === 'touch') {
      return;
    }
    const c = hit(e);
    canvas.style.cursor = c >= 0 ? 'pointer' : '';
    if (c !== hovered) {
      hovered = c;
      layoutHand();
    }
  });
  const release = (tap) => (e) => {
    if (!press || e.pointerId !== press.id) {
      return;
    }
    const { c, moved } = press;
    press = null;
    canvas.style.cursor = '';
    if (moved) {
      layoutHand();
    } else if (tap && hm.has(c)) {
      onTap(c);
    }
  };
  canvas.addEventListener('pointerup', release(true));
  canvas.addEventListener('pointercancel', release(false));
  canvas.addEventListener('pointerleave', () => {
    if (hovered >= 0) {
      hovered = -1;
      layoutHand();
    }
  });

  const tmp = V(0, 0, 0);
  function labelPos(rel) {
    // tempat papan nama di layar
    const [dx, dz] = L.dir[rel];
    // layar sempit: di atas kepala
    if (narrow) {
      tmp.set(dx * L.seat, 3.05, dz * L.seat).project(cam);
      return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H - 46];
    }
    tmp
      .set(rel === 2 ? 1.15 : dx * 6.6, rel === 2 ? 1.5 : rel === 1 ? 3.1 : 2.75, dz * 6.7)
      .project(cam);
    return [
      ((tmp.x + 1) / 2) * W + (rel === 2 ? 58 : 0),
      ((1 - tmp.y) / 2) * H - (rel === 2 ? 22 : 48)
    ];
  }
  let last = 0;
  let frameCb = null;
  blobs[0].position.y = -1.66;
  function frame(now = performance.now()) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (camK < 1) {
      camK = Math.min(1, camK + dt / 1.5);
      setCam(camK * camK * (3 - 2 * camK));
    } else if (menu && !calm.matches) {
      cam.position.x = goal.p.x + Math.sin(t * 0.13) * 1.4;
      cam.lookAt(look);
    }
    if (!calm.matches) {
      shared.gfxTime.value = t;
      arena.update(t, cam.position);
      for (let i = 1; i < 4; i++) {
        const h = people[i].userData.head;
        const on = turnRel === i;
        h.rotation.y = Math.sin(t * (on ? 1.6 : 0.5) + i * 2) * (on ? 0.16 : 0.3);
        h.position.y = 2.4 + (on ? Math.abs(Math.sin(t * 3)) * 0.07 : 0);
      }
      glow.material.opacity = 0.55 + Math.sin(t * 4) * 0.3;
    }
    stepTweens(now);
    for (const [c, m] of hm) {
      lastPos.set(c, { x: m.position.x, y: m.position.y });
    }
    draw(cam);
    if (!menu) {
      R.clearDepth();
      R.render(hud, hcam);
    }
    frameCb?.(labelPos, narrow, W);
  }
  // Satu gambar lengkap: pantulan dulu, lalu dunia, lalu ambient occlusion. Peta bayangan cukup dihitung sekali per frame.
  let tick = 0;
  let drawn = 0;
  function draw(c) {
    // Selama kartu atau kamera bergerak semuanya dihitung tiap gambar. Saat meja tenang, bayangan, pantulan, dan AO cukup dihitung sesekali.
    const m = arena.mirror;
    const live = c !== cam || busy() || stale > 0;
    const due = (n) => live || tick % n === 0;
    R.shadowMap.autoUpdate = false;
    R.shadowMap.needsUpdate = due(level > 1 ? 3 : 5);
    tick++;
    if (stale > 0) {
      stale--;
    }
    if (
      m &&
      level &&
      (c !== cam ||
        stale > 0 ||
        (live ? level > 1 || tick % 2 : menu ? tick % 2 : tick % (level > 1 ? 4 : 8) === 1))
    ) {
      const r = sun.shadow.radius;
      sun.shadow.radius = 0.5;
      fx.reflect(S, c, m.y, m.mesh);
      sun.shadow.radius = r;
    }
    R.setRenderTarget(null);
    R.clear();
    R.render(S, c);
    if (level > 1 && c === cam) {
      fx.occlude(S, c, menu || due(3));
    }
  }
  const busy = () => tw.size > 0 || camK < 1 || press?.moved;
  function setQuality(q) {
    level = q;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    const s = q > 1 ? 2048 : 1024;
    sun.shadow.mapSize.set(s, s);
    sun.shadow.radius = q > 1 ? 2 : 1;
    shared.gfxMirrorOn.value = q ? 1 : 0;
    stale = 3;
  }
  // Kalau rata-rata gambar di bawah 26 per detik selama 2,5 detik, mutu turun satu tingkat. Jeda panjang (tab tersembunyi) tidak dihitung.
  let since = 0;
  let seen = 0;
  let prev = 0;
  function watch(now) {
    if (quality !== undefined || !level) {
      return;
    }
    if (!since || now - prev > 1500) {
      since = now + 1500;
      seen = 0;
    } else if (now > since) {
      seen++;
    }
    prev = now;
    const span = now - since;
    if (span < 2500) {
      return;
    }
    if (span / seen > 38) {
      setQuality(level - 1);
      resize();
      since = 0;
    } else {
      since = now;
      seen = 0;
    }
  }
  setQuality(level);
  addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);
  resize();
  // Saat meja tenang cukup 30 gambar per detik, supaya HP tidak panas dan baterai awet.
  const loop = (n) => {
    watch(n);
    if (busy() || stale > 0 || (menu && level > 1) || n - drawn > 30) {
      drawn = n;
      frame(n);
    }
    if (!api.paused) {
      requestAnimationFrame(loop);
    }
  };
  const api = {
    setHand,
    setTrick,
    setBoard,
    clearTable,
    setCounts,
    setTurn,
    setPeople,
    portraits,
    setArena,
    arenaShot,
    setMenu: (m) => go(m),
    onFrame: (f) => (frameCb = f),
    start: () => {
      api.paused = false;
      requestAnimationFrame(loop);
    },
    frame,
    paused: false,
    handHeight: () => handH,
    quality: () => level
  };
  return api;
}
