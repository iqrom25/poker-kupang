// Membangun tokoh 3D setengah badan dari data avatar. Tokoh menghadap +z, kepala berjari-jari sekitar 0,62.
import * as THREE from 'three';
import { COLORS, SKINS, cleanAvatar } from './avatar.js';
import { ikatBand, pen } from './cards.js';
import { surface, relief } from './gfx.js';

const FELT = { scale: [.9, .9, .9], bump: .16, tint: .1, own: true }; // tekstur halus yang ikut bergerak bersama tokoh
const mats = new Map(), sashes = new Map(), hex = c => '#' + c.toString(16).padStart(6, '0');
const mat = (color, o = {}) => { const k = color + JSON.stringify(o); if (!mats.has(k)) mats.set(k, surface(new THREE.MeshLambertMaterial({ color, ...o }), FELT)); return mats.get(k); };
const flatMat = (color, o = {}) => { const k = 'b' + color + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color, ...o })); return mats.get(k); };
function sashMat(a, b) {
  const k = a + ',' + b;
  if (!sashes.has(k)) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; ikatBand(pen(c), 0, 0, 512, 64, [hex(a), a === 0xe2a72e ? '#fffaf0' : '#e2a72e', hex(b === a ? 0x1d2740 : b)], 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sashes.set(k, relief(new THREE.MeshLambertMaterial({ map: t, side: 2 }), .8));
  }
  return sashes.get(k);
}
const V2 = a => a.map(p => new THREE.Vector2(...p)), lathe = (p, n = 28, a = 0, l = Math.PI * 2) => new THREE.LatheGeometry(V2(p), n, a, l);
const ball = (r, w = 22, h = 16, ...o) => new THREE.SphereGeometry(r, w, h, ...o), PI = Math.PI;
const GOLD = 0xe2a72e, HAIR = 0x20150f, STEEL = 0xaeb9c2;

// Satu helai lebar melengkung seperti daun lontar pada sasando: merah bara di pangkal, jingga, lalu toska di ujung.
const FIRE = [0x8f1d1a, 0xd8452a, 0xf0913a, 0x2fc4b8].map(c => new THREE.Color(c));
function leaf(len, width, bend) {
  const geo = new THREE.PlaneGeometry(1, 1, 4, 12), p = geo.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + .5, k = t ** 1.35 * 2.999, f = Math.floor(k);
    p.setXYZ(i, u * width * (.45 + .55 * Math.sin(Math.min(1, t * 1.25) * PI * .5)) * Math.sqrt(1 - t ** 5) + bend * t * t, t * len, -.22 * t * t - .07 * Math.abs(u) * (1 - t * .5));
    c.copy(FIRE[f]).lerp(FIRE[f + 1], k - f).multiplyScalar(1 - .22 * Math.abs(u)); col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return geo;
}

export function buildPerson(avatar) {
  const [sk, sh, ac, headgear, face, outfit] = cleanAvatar(avatar), skin = SKINS[sk][1], shirt = COLORS[sh][1], accent = COLORS[ac][1];
  const g = new THREE.Group(), head = new THREE.Group(); head.position.y = 2.4; g.add(head); g.userData.head = head;
  const put = (geo, m, x = 0, y = 0, z = 0, p = head) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const body = (geo, m, x, y, z) => put(geo, m, x, y, z, g), both = f => [-1, 1].forEach(f), dark = flatMat(0x160d08);

  // badan, tangan, leher
  body(lathe([[0, -.9], [1.05, -.9], [1.1, .1], [1.02, .8], [.82, 1.35], [.4, 1.68], [0, 1.72]]), mat(shirt)).scale.z = .72;
  body(new THREE.CylinderGeometry(.24, .28, .4, 12), mat(skin), 0, 1.8, 0);
  both(s => { const a = body(new THREE.CapsuleGeometry(.2, .95, 4, 10), mat(shirt), s * .98, .72, .5); a.rotation.set(-1.05, 0, s * .32); body(ball(.23, 12, 10), mat(outfit === 2 || outfit === 6 ? accent : skin), s * .72, .98, 1.12); });
  if (outfit === 0) { const o = body(new THREE.CylinderGeometry(1.05, 1.13, .5, 28, 1, true), sashMat(accent, shirt), 0, .72, 0); o.scale.z = .74; o.rotation.z = .22; }
  if (outfit === 1) {
    const o = body(lathe([[1.5, -.95], [1.34, .2], [1.12, 1.1], [.62, 1.72], [.44, 1.95]], 24, PI * .36, PI * 1.28), mat(accent, { side: 2 }), 0, 0, -.06); o.scale.z = .85;
    both(s => body(ball(.12, 12, 8), mat(GOLD), s * .42, 1.52, .42));
  }
  if (outfit === 2) {
    both(s => { body(ball(.42, 18, 10, 0, 7, 0, 1.6), mat(accent), s * .92, 1.12, .08); });
    const o = body(lathe([[1.13, .45], [1.1, .85], [.9, 1.36], [.6, 1.6]], 20, -1.05, 2.1), mat(accent, { side: 2 }), 0, 0, .03); o.scale.z = .78;
    const d = body(new THREE.CylinderGeometry(.17, .17, .1, 6), flatMat(0xffe9a8), 0, 1.02, .87); d.rotation.x = PI / 2 - .2;
  }
  if (outfit === 3) {
    const tri = new THREE.Shape(V2([[-.36, 1.62], [.36, 1.62], [0, .5]])), tie = new THREE.Shape(V2([[-.08, 1.5], [.08, 1.5], [.13, .82], [0, .66], [-.13, .82]]));
    const a = body(new THREE.ShapeGeometry(tri), mat(0xffffff, { side: 2 }), 0, .1, .74), b = body(new THREE.ShapeGeometry(tie), mat(accent === shirt ? 0xb3202c : accent, { side: 2 }), 0, .1, .78); a.rotation.x = b.rotation.x = -.3; a.position.z = 1.0; b.position.z = 1.03;
  }

  if (outfit === 5) { // baju silat: kerah menyilang, ikat pinggang tenun dengan ujung menjuntai
    const cloth = sashMat(accent, shirt);
    both(s => { const o = body(new THREE.CapsuleGeometry(.075, .74, 4, 10), mat(accent), s * .2, 1.15, .61); o.rotation.set(-.49, 0, -s * .5); });
    const o = body(new THREE.CylinderGeometry(1.09, 1.13, .34, 28, 1, true), cloth, 0, .2, 0); o.scale.z = .75;
    body(ball(.17, 12, 10), mat(accent), .42, .2, .8); both(s => { const e = body(new THREE.PlaneGeometry(.2, .75), cloth, .42 + s * .13, -.2, .88); e.rotation.z = s * .16; });
    both(s => { const c = body(new THREE.TorusGeometry(.215, .06, 8, 16), mat(accent), s * .78, .87, .93); c.rotation.set(.5, 0, 0); });
  }
  if (outfit === 6) { // zirah kerang: pelindung bahu berlapis seperti kerang dan pita tenun di dada
    both(s => [0, 1, 2].forEach(i => { const o = body(ball(.47 - i * .04, 18, 8, 0, 7, 0, 1.25), mat(i % 2 ? shirt : accent), s * (.86 + i * .13), 1.2 - i * .2, .06); o.rotation.z = -s * (.35 + i * .22); }));
    const p = body(lathe([[1.15, .2], [1.12, .8], [.92, 1.36], [.58, 1.62]], 24, -1.2, 2.4), mat(accent, { side: 2 }), 0, 0, .03); p.scale.z = .78;
    const t = body(new THREE.CylinderGeometry(1.1, 1.17, .3, 28, 1, true, -1.25, 2.5), sashMat(shirt, accent), 0, .74, .05); t.scale.z = .8;
    body(new THREE.TorusGeometry(.46, .13, 8, 22), mat(shirt), 0, 1.68, 0).rotation.x = PI / 2;
  }

  // kepala
  put(ball(.62, 24, 18), mat(skin)).scale.set(.95, 1.06, .95);
  if (![5, 9, 11, 12, 15].includes(headgear)) both(s => put(ball(.13, 10, 8), mat(skin), s * .6, 0, 0));
  const hair = (len = 1.35) => put(ball(.67, 22, 16, 0, 7, 0, len), mat(face === 5 && headgear !== 0 ? 0xe8e3d8 : HAIR), 0, .04, -.05);
  const band = (r, h, y, m) => put(new THREE.CylinderGeometry(r, r + .02, h, 26, 1, true), m, 0, y, 0);
  const longHair = () => { hair(1.45); const o = put(new THREE.CapsuleGeometry(.48, .75, 6, 14), mat(HAIR), 0, -.35, -.34); o.scale.z = .55; };
  [
    () => hair(),
    longHair,
    () => { // ti'i langga, topi lontar dari Rote
      const h = new THREE.Group(); h.position.y = .42; h.rotation.x = -.12; head.add(h);
      put(lathe([[0, .52], [.4, .4], [.62, .06], [1.28, -.06], [1.3, -.1], [.6, -.02]]), mat(0xdca640, { side: 2 }), 0, 0, 0, h);
      put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .4, .2), new THREE.Vector3(0, 1.1, .2), new THREE.Vector3(0, 1.3, .85)), 10, .08, 7), mat(GOLD), 0, 0, 0, h);
    },
    () => { hair(1.45); put(ball(.3, 14, 12), mat(HAIR), 0, .78, -.18); put(new THREE.TorusGeometry(.46, .06, 8, 24, PI), mat(GOLD), 0, .86, .36).rotation.z = PI; both(s => put(ball(.09, 8, 8), mat(GOLD), s * .64, -.2, .08)); },
    () => { hair(); band(.65, .24, .32, sashMat(accent, shirt)); put(new THREE.ConeGeometry(.2, .5, 4), mat(accent), .3, .66, .4).rotation.z = -.5; },
    () => { put(ball(.73, 26, 16, 0, 7, 0, 1.3), mat(accent), 0, .04, 0); put(ball(.74, 26, 12, PI * .86, PI * 1.28, 1.2, 1.15), mat(accent, { side: 2 }), 0, .04, 0); const c = put(new THREE.BoxGeometry(.13, .3, 1.15), mat(shirt), 0, .7, -.05); c.rotation.x = -.12; both(s => { const e = put(new THREE.CylinderGeometry(.19, .19, .12, 16), mat(shirt), s * .73, .02, 0); e.rotation.z = PI / 2; }); },
    () => { put(ball(.71, 26, 14, 0, 7, 0, 1.32), mat(STEEL), 0, .05, -.02); band(.72, .14, .2, mat(GOLD)); put(new THREE.BoxGeometry(.1, .34, .08), mat(GOLD), 0, .08, .67);
      both(s => put(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * .62, .32, 0), new THREE.Vector3(s * 1.25, .38, 0), new THREE.Vector3(s * 1.16, 1.02, .1)), 10, .11, 8), mat(0xf3e6cc))); },
    () => { hair(1.4); const h = new THREE.Group(); h.position.y = .38; h.rotation.x = -.14; head.add(h); put(lathe([[0, 1.75], [.1, 1.5], [.3, .85], [.6, .1], [1.2, 0], [1.22, -.05], [.58, .02]]), mat(shirt, { side: 2 }), 0, 0, 0, h); const b = put(new THREE.CylinderGeometry(.56, .63, .17, 26, 1, true), mat(accent), 0, .15, 0, h); b.material = mat(accent, { side: 2 }); put(new THREE.OctahedronGeometry(.13), flatMat(0xffe9a8), 0, .17, .62, h); },
    () => { hair(1.45); const s = new THREE.Shape(); s.moveTo(-1.05, .22); s.quadraticCurveTo(-.5, .28, -.42, .7); s.quadraticCurveTo(0, 1.08, .42, .7); s.quadraticCurveTo(.5, .28, 1.05, .22); s.quadraticCurveTo(0, -.02, -1.05, .22);
      const h = put(new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 2 }), mat(accent), 0, .18, -.12); h.rotation.x = -.1; put(ball(.13, 12, 10), mat(0xfff6e6), 0, .72, .46); both(q => { const b = put(new THREE.CapsuleGeometry(.03, .34, 3, 6), mat(0xfff6e6), 0, .55, .5); b.rotation.z = q * 1.1; }); },
    () => { put(ball(.78, 26, 18, PI * .8, PI * 1.4, 0, 2.5), mat(accent, { side: 2 }), 0, .04, -.03); put(new THREE.ConeGeometry(.3, .5, 12), mat(accent), 0, .7, -.35).rotation.x = -.9; put(new THREE.TorusGeometry(.55, .16, 8, 22), mat(accent), 0, -.72, .02).rotation.x = PI / 2; },
    () => { longHair(); const c = band(.5, .22, .66, mat(GOLD, { side: 2 })); c.position.z = -.02; for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; put(new THREE.ConeGeometry(.13, .34, 4), mat(GOLD), Math.sin(a) * .5, .9, Math.cos(a) * .5 - .02); } put(ball(.09, 10, 8), mat(accent), 0, .68, .5); },
    () => { hair(); put(ball(.92, 28, 20), flatMat(0xcfeaf5, { transparent: true, opacity: .26, depthWrite: false }), 0, .02, 0); put(new THREE.TorusGeometry(.72, .13, 10, 28), mat(accent), 0, -.62, 0).rotation.x = PI / 2; both(s => { const e = put(new THREE.CylinderGeometry(.17, .17, .16, 14), mat(accent), s * .9, .02, 0); e.rotation.z = PI / 2; }); },
    () => both(s => { const a = put(new THREE.CylinderGeometry(.035, .05, .6, 8), mat(skin), s * .3, .82, 0); a.rotation.z = -s * .3; put(ball(.13, 12, 10), mat(accent), s * .4, 1.14, 0); }),
    () => {},
    () => { // ikat pendekar: rambut dikuncir rendah, ikat kepala tenun bersimpul di samping
      hair(1.42); const q = put(new THREE.CapsuleGeometry(.15, .75, 5, 12), mat(HAIR), .42, -.55, -.38); q.rotation.set(.15, 0, .3); put(new THREE.TorusGeometry(.15, .05, 8, 16), mat(GOLD), .34, -.22, -.42).rotation.x = PI / 2;
      const cloth = sashMat(accent, shirt), b = band(.67, .2, .3, cloth); b.rotation.z = .08; put(ball(.12, 12, 10), mat(accent), .66, .36, .06);
      [0, 1].forEach(i => { const e = put(new THREE.PlaneGeometry(.17, .55), cloth, .8 + i * .1, .1 + i * .06, .02 - i * .08); e.rotation.set(0, .5, .3 + i * .35); });
    },
    () => { // helm layar: kubah dengan sirip seperti ikan layar dan kerang di telinga
      put(ball(.73, 28, 18, 0, 7, 0, 1.36), mat(accent), 0, .04, -.02); put(ball(.735, 26, 12, PI * .92, PI * 1.16, 1.3, 1.05), mat(accent, { side: 2 }), 0, .04, -.02);
      band(.74, .13, .2, sashMat(shirt, accent));
      const s = new THREE.Shape(); s.moveTo(.42, .5); s.quadraticCurveTo(.3, 1.02, -.02, 1.3); s.quadraticCurveTo(-.06, 1.12, -.24, 1.2); s.quadraticCurveTo(-.28, 1.0, -.48, 1.02); s.quadraticCurveTo(-.5, .82, -.74, .74); s.quadraticCurveTo(-.7, .4, -.62, .2); s.closePath();
      put(new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false }), mat(shirt), -.035, 0, 0).rotation.y = -PI / 2;
      both(q => [-1, 0, 1].forEach(i => { const e = put(new THREE.ConeGeometry(.13, .52, 8), mat(i ? shirt : accent), q * .82, .06 + i * .17, -.12); e.rotation.set(0, 0, -q * (PI / 2 - i * .5)); e.scale.z = .5; }));
    },
    () => { // rambut api sasando: helai lebar berlapis yang membuka seperti kipas daun lontar
      put(ball(.67, 22, 16, 0, 7, 0, 1.38), mat(0x8f1d1a), 0, .04, -.05); const m = flatMat(0xffffff, { vertexColors: true, side: 2 });
      // [jumlah, sudut kiri, sudut kanan, panjang, lebar, z]; semua melengkung ke arah yang sama, jadi seperti api tertiup angin laut
      [[8, -1.5, 1.9, .98, .33, -.34], [7, -1.25, 1.6, .74, .3, -.16], [5, -.95, 1.15, .5, .27, .04]].forEach(([n, from, to, len, w, z]) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1); const o = put(leaf(len * (i % 2 ? .86 : 1), w, .3), m, Math.sin(a) * .42, .1 + Math.cos(a) * .44, z - (i % 2) * .04); o.rotation.set(-.15, 0, -a); } });
      [[-.3, .5], [-.02, .56], [.27, .46]].forEach(([x, len], i) => put(leaf(len, .2, -.16), m, x, .66 - Math.abs(x) * .25, .24).rotation.set(2.5, 0, -.25 - i * .12)); // poni
    }
  ][headgear]();

  // wajah
  const eyes = m => both(s => put(ball(headgear === 12 ? .15 : .075, 12, 10), m, s * .21, .06, headgear === 12 ? .5 : .56));
  const smile = () => { put(new THREE.TorusGeometry(.17, .028, 6, 14, 2.3), dark, 0, -.14, .54).rotation.z = PI + .42; };
  const strip = (m, from, h, r = .625) => { const o = put(ball(r, 26, 8, PI * .5 - 1.15, 2.3, from, h), m); o.scale.set(.97, 1.07, .97); return o; }; // potongan bola menempel di depan wajah
  [
    () => { eyes(dark); smile(); },
    () => { smile(); both(s => { const l = put(new THREE.CylinderGeometry(.17, .17, .06, 18), dark, s * .21, .07, .57); l.rotation.set(PI / 2, 0, -s * .2); }); put(new THREE.BoxGeometry(.16, .04, .05), dark, 0, .1, .6); both(s => { const b = put(new THREE.BoxGeometry(.03, .04, .5), dark, s * .5, .1, .32); b.rotation.y = s * .35; }); },
    () => { strip(mat(accent, { side: 2 }), 1.22, .46, .64); both(s => { const e = put(ball(.1, 12, 8), flatMat(0xffffff), s * .21, .06, .57); e.scale.set(1.25, .75, .5); e.rotation.z = s * .25; }); smile(); },
    () => { eyes(dark); strip(mat(shirt, { side: 2 }), 1.6, 1.1, .65); },
    () => { strip(mat(0x2b2830, { side: 2 }), 1.2, .5, .645); strip(flatMat(0x7fe3f0, { side: 2 }), 1.36, .17, .66); if (headgear !== 5) smile(); else strip(mat(accent, { side: 2 }), 1.75, .8, .64); },
    () => { eyes(dark); const w = mat(headgear === 0 ? HAIR : 0xe8e3d8), b = put(ball(.42, 16, 12), w, 0, -.42, .3); b.scale.set(1, headgear === 7 ? 1.6 : .95, .75); both(s => { const m = put(new THREE.CapsuleGeometry(.065, .2, 4, 8), w, s * .13, -.13, .6); m.rotation.z = s * 1.15; }); },
    () => { put(ball(.075, 12, 10), dark, .21, .06, .56); const l = put(new THREE.CylinderGeometry(.17, .17, .05, 16), dark, -.21, .06, .57); l.rotation.set(PI / 2, 0, .2); const t = put(new THREE.TorusGeometry(.63, .025, 6, 36), dark, 0, .1, 0); t.rotation.set(PI / 2, .16, 0); smile(); },
    () => { eyes(dark); smile(); both(s => { const m = put(new THREE.CapsuleGeometry(.06, .22, 4, 8), mat(HAIR), s * .14, -.1, .6); m.rotation.z = s * 1.2; }); },
    () => { // topeng selam: pelat dengan dua kaca bundar dan celah napas
      strip(mat(accent, { side: 2 }), 1.12, 1.35, .65);
      both(s => { const x = s * .23, f = put(new THREE.TorusGeometry(.17, .05, 10, 24), mat(shirt), x, .08, .62), e = put(new THREE.CylinderGeometry(.16, .16, .05, 20), flatMat(0xfff0b8), x, .08, .6); f.rotation.y = s * .3; e.rotation.set(PI / 2, 0, -s * .3); });
      [-2, -1, 0, 1, 2].forEach(i => put(new THREE.CapsuleGeometry(.022, .16 - Math.abs(i) * .03, 3, 6), dark, i * .085, -.3, .62 - Math.abs(i) * .012));
    }
  ][face]();
  g.traverse(o => { if (o.isMesh) o.castShadow = !o.material.transparent; });
  return g;
}
export const disposePerson = g => g.traverse(o => o.geometry?.dispose()); // bahan dipakai bersama, jadi hanya bentuknya yang dibuang
