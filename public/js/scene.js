// Panggung 3D: teras tepi pantai Kupang saat sore, meja bertaplak tenun, tiga lawan, dan kartu.
import * as THREE from 'three';
import { makeCards, ikatBand, CARD_H } from './cards.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p?.add(o); return o; };
const ease = t => 1 - (1 - t) ** 3;
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Posisi relatif dari sudut pandangku: 0 aku (bawah), 1 kiri, 2 atas, 3 kanan = searah jarum jam.
const DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]];

export async function createScene(canvas, { onTap, onReorder }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, .1, 300);
  const hud = new THREE.Scene(), hcam = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  const cards = await makeCards(Math.min(8, R.capabilities.getMaxAnisotropy()));

  // cahaya sore
  S.add(new THREE.HemisphereLight(0xfff0dc, 0x9a6a58, 2.1));
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.3); sun.position.set(-9, 15, -5); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 45 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03; S.add(sun);

  // langit, laut, pulau, pasir
  const sky = mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, map: canvasTex(16, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h * .52); [[0, '#2f8fa3'], [.5, '#7cc0b8'], [.78, '#ffd38a'], [.93, '#ff9a5c'], [1, '#f7704a']].forEach(([a, c]) => g.addColorStop(a, c));
    x.fillStyle = g; x.fillRect(0, 0, w, h); }) }), 0, 0, 0, S);
  mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0xfff1c4 }), 14, 8, -135, S);
  const seaTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#15909b'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = Math.random() * h, l = 14 + Math.random() * 60; x.fillStyle = i % 5 ? 'rgba(6,96,112,.35)' : 'rgba(255,214,150,.6)'; x.beginPath(); x.ellipse(Math.random() * w, y, l / 2, 1.6, 0, 0, 7); x.fill(); } });
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(16, 12);
  mesh(new THREE.PlaneGeometry(300, 130), new THREE.MeshBasicMaterial({ map: seaTex }), 0, -2.2, -79, S).rotation.x = -Math.PI / 2;
  mesh(new THREE.PlaneGeometry(300, 60), mat(0xf0cf95), 0, -2.1, 11, S).rotation.x = -Math.PI / 2;
  const foam = mesh(new THREE.PlaneGeometry(300, 1), new THREE.MeshBasicMaterial({ color: 0xfff6e4, transparent: true, opacity: .85 }), 0, -2.05, -19, S); foam.rotation.x = -Math.PI / 2;
  for (const [x, w, h, c] of [[-62, 40, 9, 0x3f7f86], [-28, 26, 5, 0x5a9594], [62, 48, 11, 0x3a767f]]) mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: c }), x, -3, -125, S).scale.set(w, h, 3);

  // perahu layar
  const boat = new THREE.Group(); boat.position.set(-13, -1.7, -44); S.add(boat);
  const hull = mesh(new THREE.SphereGeometry(1, 16, 8, 0, 7, Math.PI / 2, Math.PI / 2), mat(0x7d1420, { side: 2 }), 0, .7, 0, boat); hull.scale.set(3.6, 1.1, .9);
  mesh(new THREE.CylinderGeometry(.07, .07, 6), mat(0x5b3520), 0, 3.4, 0, boat);
  const tri = (a, c) => mesh(new THREE.ShapeGeometry(new THREE.Shape(a.map(p => new THREE.Vector2(...p)))), new THREE.MeshBasicMaterial({ color: c, side: 2 }), 0, 0, 0, boat);
  tri([[.15, 1.4], [3.1, 1.5], [.15, 6.3]], 0xfff3dc); tri([[-.15, 1.5], [-2, 1.6], [-.15, 5.4]], 0xe2a72e);

  // lantai papan
  const deck = mesh(new THREE.CylinderGeometry(12.5, 12.5, .5, 64), [mat(0x6b3d24), mat(0xffffff, { map: canvasTex(1024, 1024, (x, w, h) => {
    for (let i = 0; i < 20; i++) { x.fillStyle = ['#b9794a', '#ad6d40', '#c08352', '#a8683c'][i * 7 % 4]; x.fillRect(0, i * h / 20, w, h / 20); x.fillStyle = '#7a4727'; x.fillRect(0, i * h / 20, w, 3); x.fillRect(i * 331 % w, i * h / 20, 3, h / 20); }
  }) }), mat(0x6b3d24)], 0, -1.95, 0, S); deck.receiveShadow = true;

  // pohon lontar
  const leaf = new THREE.InstancedMesh(new THREE.CircleGeometry(1.9, 7, -.75, 1.5), mat(0x4d7a35, { side: 2 }), 6 * 18), D = new THREE.Object3D(); let li = 0;
  for (const [x, z, h, t] of [[-15, -11, 13, .07], [-20, -7, 10, .12], [-11, -16, 10, -.05], [16, -12, 14, -.08], [21, -9, 10.5, -.13], [12.5, -16.5, 9, .06]]) {
    const g = new THREE.Group(); g.position.set(x, -2.1, z); g.rotation.z = t; S.add(g);
    mesh(new THREE.CylinderGeometry(.24, .42, h, 9), mat(0x74513c), 0, h / 2, 0, g); g.updateMatrixWorld();
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, e = 1.25 - i * .115; // dari tegak di pucuk sampai terkulai
      D.position.set(Math.cos(a) * Math.cos(e) * .5, h + Math.sin(e) * .5, Math.sin(a) * Math.cos(e) * .5); D.rotation.set(0, -a, 0); D.rotateZ(e); D.rotateX(.5); D.updateMatrix();
      leaf.setMatrixAt(li++, D.matrix.premultiply(g.matrixWorld)); leaf.setColorAt(li - 1, new THREE.Color().setHSL(.26 - i * .004, .45, .4 - i * .011));
    }
  }
  S.add(leaf);

  // lampu gantung
  const wood = mat(0x5b3520), bulb = new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), poles = [[-9.5, -6.5], [-3.8, -10.6], [3.8, -10.6], [9.5, -6.5]];
  poles.forEach(([x, z]) => mesh(new THREE.CylinderGeometry(.1, .14, 8, 8), wood, x, 2.1, z, S));
  for (let i = 0; i < 3; i++) { const a = V(poles[i][0], 6, poles[i][1]), b = V(poles[i + 1][0], 6, poles[i + 1][1]), pts = Array.from({ length: 15 }, (_, k) => a.clone().lerp(b, k / 14).setY(6 - Math.sin(k / 14 * Math.PI) * 1.5));
    S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x4a2c1c }))); pts.forEach((p, k) => k % 2 && mesh(new THREE.SphereGeometry(.15, 10, 8), bulb, p.x, p.y - .16, p.z, S)); }

  // meja + taplak tenun
  const cloth = canvasTex(1024, 1024, (x, w) => {
    const c = w / 2; x.fillStyle = '#7d1420'; x.fillRect(0, 0, w, w);
    const ring = (r, h, n, col) => { for (let i = 0; i < n; i++) { x.save(); x.translate(c, c); x.rotate(i / n * Math.PI * 2); const s = 2 * r * Math.tan(Math.PI / n) + 1.5; ikatBand(x, -s / 2, -r - h / 2, s, h, col, s); x.restore(); } };
    x.strokeStyle = '#e2a72e'; x.lineWidth = 5; for (const r of [484, 398, 344, 336]) { x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); }
    ring(441, 74, 36, ['#1d2740', '#fffaf0', '#b3202c']); ring(371, 42, 60, ['#e2a72e', '#7d1420', '#fffaf0']);
    x.globalAlpha = .07; x.fillStyle = '#ffd9a0'; for (let i = 0; i < w; i += 4) { x.fillRect(0, i, w, 1); x.fillRect(i, 0, 1, w); } });
  cloth.anisotropy = 8; cloth.center.set(.5, .5);
  const table = mesh(new THREE.CylinderGeometry(5.1, 5.1, .1, 72), [mat(0x5e0f19), mat(0xffffff, { map: cloth }), wood], 0, -.05, 0, S); table.receiveShadow = true;
  const rim = mesh(new THREE.TorusGeometry(5.16, .17, 10, 72), mat(0x8c5230), 0, -.1, 0, S); rim.rotation.x = Math.PI / 2; rim.castShadow = true;
  mesh(new THREE.CylinderGeometry(.6, 1.2, 1.7, 16), wood, 0, -.95, 0, S);

  // para lawan
  const people = [null], fans = [null], skinM = [0x8a5434, 0x9c623f, 0x7a472b].map(c => mat(c)), hair = mat(0x20150f), gold = mat(0xe2a72e), eye = new THREE.MeshBasicMaterial({ color: 0x160d08 });
  for (let i = 1; i < 4; i++) {
    const g = new THREE.Group(), [dx, dz] = DIR[i]; g.position.set(dx * 6.7, -.9, dz * 6.7); g.rotation.y = Math.atan2(-dx, -dz); g.scale.setScalar(1.12); S.add(g);
    const shirt = [0, 0xf3e6cc, 0xe2a72e, 0x0f7c86][i], sash = canvasTex(512, 64, x => ikatBand(x, 0, 0, 512, 64, [['#b3202c', '#e2a72e', '#1d2740'], ['#1d2740', '#fffaf0', '#b3202c'], ['#7d1420', '#fffaf0', '#e2a72e']][i - 1], 64));
    const prof = [[0, -.9], [1.05, -.9], [1.1, .1], [1.02, .8], [.82, 1.35], [.4, 1.68], [0, 1.72]].map(p => new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(prof, 28), mat(shirt), 0, 0, 0, g).scale.z = .72;
    const sh = mesh(new THREE.CylinderGeometry(1.05, 1.13, .5, 28, 1, true), mat(0xffffff, { map: sash, side: 2 }), 0, .72, 0, g); sh.scale.z = .74; sh.rotation.z = .22;
    const sk = skinM[i - 1]; mesh(new THREE.CylinderGeometry(.24, .28, .4, 12), sk, 0, 1.8, 0, g);
    const head = new THREE.Group(); head.position.y = 2.4; g.add(head); g.userData.head = head;
    mesh(new THREE.SphereGeometry(.62, 24, 18), sk, 0, 0, 0, head).scale.set(.95, 1.06, .95);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.075, 10, 8), eye, s * .21, .06, .56, head); mesh(new THREE.SphereGeometry(.13, 10, 8), sk, s * .6, 0, 0, head);
      const arm = mesh(new THREE.CapsuleGeometry(.2, .95, 4, 10), mat(shirt), s * .98, .72, .5, g); arm.rotation.set(-1.05, 0, s * .32); mesh(new THREE.SphereGeometry(.23, 12, 10), sk, s * .72, .98, 1.12, g); }
    const sm = mesh(new THREE.TorusGeometry(.17, .028, 6, 14, 2.3), eye, 0, -.14, .54, head); sm.rotation.z = Math.PI + .42;
    if (i === 1) { // ti'i langga
      const hat = new THREE.Group(); hat.position.y = .42; hat.rotation.x = -.12; head.add(hat);
      const pts = [[0, .52], [.4, .4], [.62, .06], [1.28, -.06], [1.3, -.1], [.6, -.02]].map(p => new THREE.Vector2(...p)); mesh(new THREE.LatheGeometry(pts, 28), mat(0xdca640, { side: 2 }), 0, 0, 0, hat);
      const horn = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, .4, .2), V(0, 1.1, .2), V(0, 1.3, .85)), 10, .08, 7); mesh(horn, gold, 0, 0, 0, hat);
    } else if (i === 2) { // konde + bula molik
      mesh(new THREE.SphereGeometry(.68, 22, 16, 0, 7, 0, 1.45), hair, 0, .05, -.06, head); mesh(new THREE.SphereGeometry(.3, 14, 12), hair, 0, .78, -.18, head);
      const m = mesh(new THREE.TorusGeometry(.46, .06, 8, 24, Math.PI), gold, 0, .86, .36, head); m.rotation.z = Math.PI;
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.09, 8, 8), gold, s * .64, -.2, .08, head);
    } else { mesh(new THREE.SphereGeometry(.67, 22, 16, 0, 7, 0, 1.35), hair, 0, .04, -.05, head); const b = mesh(new THREE.CylinderGeometry(.64, .66, .24, 24, 1, true), mat(0xffffff, { map: sash, side: 2 }), 0, .32, 0, head); b.scale.z = .98; const k = mesh(new THREE.ConeGeometry(.2, .5, 4), mat(0xb3202c), .3, .66, .4, head); k.rotation.z = -.5; }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); people.push(g);
    const f = new THREE.Group(); f.position.set(dx * 4.35, .72, dz * 4.35); f.rotation.y = g.rotation.y; S.add(f); fans.push(f);
    for (let k = 0; k < 16; k++) { const c = cards.table(-1); c.visible = false; f.add(c); }
  }
  const glow = mesh(new THREE.RingGeometry(.95, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: .8, depthWrite: false }), 0, .012, 0, S); glow.rotation.x = -Math.PI / 2; glow.visible = false;

  // ---- animasi ----
  const tw = new Set();
  function tween(o, to, dur, { delay = 0, arc = 0, done } = {}) {
    for (const t of tw) if (t.o === o) tw.delete(t);
    if (calm.matches) { dur = Math.min(dur, 80); delay = 0; arc = 0; }
    tw.add({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.x, to, t0: performance.now() + delay, dur, arc, done });
  }
  function stepTweens(now) {
    for (const t of tw) {
      const k = Math.min(1, (now - t.t0) / t.dur); if (k < 0) continue;
      const e = ease(k); t.o.position.lerpVectors(t.p, t.to.p, e); t.o.position.y += Math.sin(k * Math.PI) * t.arc;
      if (t.to.q) t.o.quaternion.slerpQuaternions(t.q, t.to.q, e);
      if (t.to.s) t.o.scale.setScalar(t.s + (t.to.s - t.s) * e);
      if (k >= 1) { tw.delete(t); t.done?.(); }
    }
  }

  // ---- ukuran layar & kamera ----
  let W = 1, H = 1, handH = 0, menu = true, camK = 1, narrow = false, offY = 0; const look = V(0, 0, 0), from = {}, goal = {};
  const PITCH = { wide: .42, tall: .58 }, LEAN = .42; // LEAN: kartu di meja sedikit ditegakkan ke arah pemain supaya terbaca
  function pose(m) {
    const a = W / H;
    if (m) return { p: V(a < 1 ? 1.5 : 3.6, 2.9, a < 1 ? 17 : 13), l: V(a < 1 ? 0 : -1.6, a < 1 ? -3 : 1.5, -3), f: a < 1 ? 58 : 44, o: 0 };
    // Sudut pandang duduk di meja: rendah, tapi kepala lawan sampai tepi meja harus muat di antara header dan tombol.
    const f = narrow ? 50 : 46, pitch = narrow ? PITCH.tall : PITCH.wide, short = H < 520, top = narrow ? 118 : short ? 66 : 100, bottom = H - handH - (short ? 44 : 96), k = H / 2 / Math.tan(f * Math.PI / 360), sn = Math.sin(pitch), cs = Math.cos(pitch);
    const at = (d, y, z) => { const depth = d - y * sn - z * cs; return { y: H / 2 - (y * cs - z * sn) / depth * k, depth }; }; // titik (y, z) di layar
    let d = 8, hi, lo;
    for (; d < 60; d += .2) { hi = at(d, 2.5, -6.7).y; lo = at(d, 0, 5.3).y; if (lo - hi <= bottom - top && (narrow ? 5.3 : 7.8) / at(d, 1, 0).depth * k <= W / 2) break; }
    return { p: V(0, sn * d, cs * d), l: V(0, 0, 0), f, o: (hi + lo) / 2 - (top + bottom) / 2 };
  }
  function go(m, snap) { menu = m; Object.assign(from, { p: cam.position.clone(), l: look.clone(), f: cam.fov, o: offY }); Object.assign(goal, pose(m)); camK = snap || calm.matches ? 1 : 0; if (camK) setCam(1); }
  function setCam(e) { cam.position.lerpVectors(from.p, goal.p, e); look.lerpVectors(from.l, goal.l, e); cam.fov = from.f + (goal.f - from.f) * e; offY = from.o + (goal.o - from.o) * e; cam.setViewOffset(W, H, 0, offY, W, H); cam.lookAt(look); }
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; narrow = W / H < .95;
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H, false);
    cam.aspect = W / H; Object.assign(hcam, { right: W, top: H }); hcam.updateProjectionMatrix();
    metrics(); go(menu, true); layoutHand(true);
  }

  // ---- kartu di tanganku (piksel layar) ----
  let hand = [], sel = new Set(), playable = null, focus = -1, M = {};
  const hm = new Map(); let hovered = -1, press = null;
  function metrics() {
    const n = Math.max(hand.length, 1), rows = W < 640 && n > 7 && H > 560 ? 2 : 1, per = Math.ceil(n / rows);
    let cw = rows === 2 || W < 640 ? Math.min(W * .19, 88) : Math.min(116, H * .15); cw = Math.min(cw, H * .17);
    const step = Math.min(cw * (rows === 2 ? .82 : .7), (W - 28 - cw) / Math.max(1, per - 1));
    M = { cw, ch: cw * CARD_H, rows, per, step, rowH: cw * .82 };
    const need = W < 640 && H > 560 ? 2 : 1; // tinggi tetap selama ronde supaya kamera tidak bergeser
    handH = Math.round(M.ch * .92 + (need === 2 ? M.rowH : 0) + cw * .2);
    document.documentElement.style.setProperty('--hand', handH + 'px');
  }
  function slot(i) {
    const n = hand.length, { cw, ch, rows, per, step, rowH } = M, row = rows === 2 && i >= per ? 1 : 0, cnt = rows === 1 ? n : row ? n - per : per, k = (rows === 1 ? i : row ? i - per : i) - (cnt - 1) / 2;
    const bend = rows === 1 ? 1 : .35, c = hand[i], up = sel.has(c) ? cw * .24 : focus === i || hovered === c ? cw * .08 : 0;
    return { p: V(W / 2 + k * step, ch * .42 + (rows === 2 && !row ? rowH : 0) - k * k * step * .018 * bend + up, i + 1), r: -k * .022 * bend };
  }
  const Z = V(0, 0, 1);
  function layoutHand(snap) {
    metrics();
    hand.forEach((c, i) => { const m = hm.get(c); if (!m) return; const s = slot(i); m.material = playable && !playable.has(c) && !sel.has(c) ? cards.dim : cards.hud;
      const to = { p: s.p, q: new THREE.Quaternion().setFromAxisAngle(Z, s.r), s: M.cw }; m.userData.to = to;
      if (press?.moved && press.c === c) { for (const t of tw) if (t.o === m) tw.delete(t); m.position.set(press.x, press.y, 60); m.quaternion.identity(); m.scale.setScalar(M.cw * 1.1); m.userData.fresh = false; return; }
      if (snap) { for (const t of tw) if (t.o === m) tw.delete(t); m.position.copy(to.p); m.quaternion.copy(to.q); m.scale.setScalar(to.s); }
      else tween(m, to, m.userData.fresh ? 420 : 200, { delay: m.userData.fresh ? i * 38 : 0 }); m.userData.fresh = false; });
  }
  function setHand(h, playSet, selected, focusIndex = -1) {
    hand = h; if (press && !h.includes(press.c)) press = null; playable = playSet; sel = selected; focus = focusIndex;
    for (const [c, m] of hm) if (!h.includes(c)) { hud.remove(m); hm.delete(c); }
    for (const c of h) if (!hm.has(c)) { const m = cards.hand(c); m.position.set(W / 2, H * .6, 40); m.scale.setScalar(M.cw * .6 || 40); m.userData.fresh = true; hud.add(m); hm.set(c, m); }
    layoutHand();
  }

  // ---- kartu di meja ----
  const onTable = new Map(), lastPos = new Map(); let trickKey = '';
  const flat = (a, lean = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + lean, 0, a));
  const cs = () => narrow ? 2.1 : 1.9;
  function fromHand(c) { // titik 3D yang tampak persis di posisi kartu tangan
    const s = lastPos.get(c); if (!s) return null;
    const dist = 6, pxPerUnit = H / (2 * Math.tan(cam.fov * Math.PI / 360) * dist);
    const p = V((s.x / W) * 2 - 1, (s.y / H) * 2 - 1, .5).unproject(cam).sub(cam.position); const fwd = V(0, 0, 0); cam.getWorldDirection(fwd); p.multiplyScalar(dist / p.dot(fwd)).add(cam.position);
    return { p, q: cam.quaternion.clone(), s: M.cw / pxPerUnit };
  }
  function setTrick(trick, seq, me) { // trick: [{by, cards}], by = kursi asli
    const want = new Set(trick.flatMap(t => t.cards));
    let k = 0;
    for (const [c, o] of onTable) if (!want.has(c)) { onTable.delete(c); const a = k++ * .35; tween(o, { p: V(-2.5 + a * .1, .05, -9 - a), q: flat(1.2 + a), s: .5 }, 520, { arc: .6, done: () => S.remove(o) }); }
    trick.forEach((t, i) => {
      const rel = (t.by - me + 4) % 4, [dx, dz] = DIR[rel], n = t.cards.length, age = trick.length - 1 - i, s = cs(), sp = Math.min(.64, (narrow ? 6.4 : 7) / s / n), tilt = [0, .1, -.05, -.1][rel];
      t.cards.forEach((c, j) => {
        const u = (j - (n - 1) / 2) * sp * s, to = { p: V(dx * .55 + Math.cos(tilt) * u, .03 + CARD_H / 2 * s * Math.sin(LEAN) + i * .05 + j * .013, dz * .5 + (narrow ? 0 : .15) - Math.sin(tilt) * u - age * .5), q: flat(tilt, LEAN), s };
        let o = onTable.get(c);
        if (!o) { o = cards.table(c); const a = rel === 0 && fromHand(c); if (a) { o.position.copy(a.p); o.quaternion.copy(a.q); o.scale.setScalar(a.s); } else { o.position.set(dx * 4.2, .9, dz * 4.2); o.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz), 0)); o.scale.setScalar(.7); }
          S.add(o); onTable.set(c, o); tween(o, to, 430, { delay: j * 45, arc: rel ? .8 : .3 }); }
        else tween(o, to, 260);
      });
    });
  }
  function clearTable() { for (const o of onTable.values()) S.remove(o); onTable.clear(); }

  function setCounts(counts, me) {
    for (let r = 1; r < 4; r++) { const n = counts[(me + r) % 4]; fans[r].children.forEach((c, k) => { c.visible = k < n; const a = (k - (n - 1) / 2); c.position.set(a * .15, -(Math.abs(a) ** 1.7) * .012, k * .012); c.rotation.set(-.25, 0, -a * .055); c.scale.setScalar(.92); }); }
  }
  let turnRel = -1;
  function setTurn(rel) { turnRel = rel; glow.visible = rel >= 0; if (rel >= 0) glow.position.set(DIR[rel][0] * 3.75, .012, DIR[rel][1] * 3.75); }

  // ---- sentuhan ----
  function hit(e) {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = H - (e.clientY - b.top);
    for (let i = hand.length - 1; i >= 0; i--) { const m = hm.get(hand[i]), t = m?.userData.to; if (!t) continue; const dx = x - t.p.x, dy = y - t.p.y; if (Math.abs(dx) < M.cw / 2 && Math.abs(dy) < M.ch / 2) return hand[i]; }
    return -1;
  }
  // Ketuk = pilih, geser = pindahkan kartu. Susunan baru dikirim setiap kali kartu melewati tempat kartu lain.
  const xy = e => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: H - (e.clientY - b.top) }; };
  canvas.addEventListener('pointerdown', e => {
    if (press || e.button) return; const c = hit(e); if (c < 0) return;
    const p = xy(e), m = hm.get(c); press = { id: e.pointerId, c, x0: p.x, y0: p.y, dx: m.position.x - p.x, dy: m.position.y - p.y, x: 0, y: 0, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* penunjuk sudah lepas */ }
  });
  canvas.addEventListener('pointermove', e => {
    if (press) {
      if (e.pointerId !== press.id) return; const p = xy(e);
      if (!press.moved && Math.hypot(p.x - press.x0, p.y - press.y0) < 9) return;
      press.moved = true; hovered = -1; canvas.style.cursor = 'grabbing'; press.x = p.x + press.dx; press.y = p.y + press.dy;
      let best = 0, near = Infinity; hand.forEach((_, i) => { const q = slot(i).p, d = Math.hypot(press.x - q.x, press.y - q.y); if (d < near) { near = d; best = i; } });
      const from = hand.indexOf(press.c);
      if (best !== from) { const h = hand.filter(c => c !== press.c); h.splice(best, 0, press.c); onReorder(h); } else layoutHand();
      return;
    }
    if (e.pointerType === 'touch') return; const c = hit(e); canvas.style.cursor = c >= 0 ? 'pointer' : ''; if (c !== hovered) { hovered = c; layoutHand(); }
  });
  const release = tap => e => { if (!press || e.pointerId !== press.id) return; const { c, moved } = press; press = null; canvas.style.cursor = ''; if (moved) layoutHand(); else if (tap && hm.has(c)) onTap(c); };
  canvas.addEventListener('pointerup', release(true)); canvas.addEventListener('pointercancel', release(false));
  canvas.addEventListener('pointerleave', () => { if (hovered >= 0) { hovered = -1; layoutHand(); } });

  const tmp = V(0, 0, 0);
  function labelPos(rel) { // tempat papan nama di layar
    const [dx, dz] = DIR[rel]; if (rel === 2 && narrow) { tmp.set(0, 3.05, -6.7).project(cam); return [W / 2, (1 - tmp.y) / 2 * H - 46]; } // layar sempit: di atas kepala
    tmp.set(rel === 2 ? 1.15 : dx * 6.6, rel === 2 ? 1.5 : rel === 1 ? 3.1 : 2.75, dz * 6.7).project(cam); return [(tmp.x + 1) / 2 * W + (rel === 2 ? 58 : 0), (1 - tmp.y) / 2 * H - (rel === 2 ? 22 : 48)];
  }
  let last = 0, frameCb = null;
  function frame(now = performance.now()) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
    if (camK < 1) { camK = Math.min(1, camK + dt / 1.5); setCam(camK * camK * (3 - 2 * camK)); }
    else if (menu && !calm.matches) { cam.position.x = goal.p.x + Math.sin(t * .13) * 1.4; cam.lookAt(look); }
    if (!calm.matches) { seaTex.offset.set(Math.sin(t * .1) * .04, t * .008); foam.position.z = -19 + Math.sin(t * .7) * .5; boat.rotation.z = Math.sin(t * .9) * .05; boat.position.x = -13 + Math.sin(t * .05) * 5;
      for (let i = 1; i < 4; i++) { const h = people[i].userData.head, on = turnRel === i; h.rotation.y = Math.sin(t * (on ? 1.6 : .5) + i * 2) * (on ? .16 : .3); h.position.y = 2.4 + (on ? Math.abs(Math.sin(t * 3)) * .07 : 0); }
      glow.material.opacity = .55 + Math.sin(t * 4) * .3; }
    stepTweens(now);
    for (const [c, m] of hm) lastPos.set(c, { x: m.position.x, y: m.position.y });
    R.clear(); R.render(S, cam); if (!menu) { R.clearDepth(); R.render(hud, hcam); }
    frameCb?.(labelPos, narrow, W);
  }
  addEventListener('resize', resize); new ResizeObserver(resize).observe(canvas); resize();
  const loop = n => { frame(n); if (!api.paused) requestAnimationFrame(loop); };
  const api = { setHand, setTrick, clearTable, setCounts, setTurn, setMenu: m => go(m), onFrame: f => frameCb = f, start: () => { api.paused = false; requestAnimationFrame(loop); }, frame, paused: false, handHeight: () => handH };
  return api;
}
