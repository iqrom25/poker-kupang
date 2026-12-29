// Muka kartu diambil dari assets/cards.webp (disusun oleh tools/cards.py). Kalau gambar itu gagal dimuat, kartu digambar sendiri di kanvas.
import * as THREE from 'three';
import atlas from '../../assets/cards.webp';
import { W, H, face, back } from './card-art.js';
import { pen } from './canvas.js';

const COLS = 8;
const ROWS = 7;
const BACK = 54;
export const CARD_W = 1;
export const CARD_H = H / W;

async function picture() {
  const i = new Image();
  i.src = atlas;
  await Promise.race([i.decode(), new Promise((_, no) => setTimeout(no, 15000))]);
  if (i.width !== W * COLS || i.height !== H * ROWS) {
    throw Error('ukuran atlas');
  }
  return new THREE.Texture(i);
}
function drawn() {
  const cv = document.createElement('canvas');
  cv.width = W * COLS;
  cv.height = H * ROWS;
  const x = pen(cv);
  for (let i = 0; i <= BACK; i++) {
    x.save();
    x.translate((i % COLS) * W, Math.floor(i / COLS) * H);
    x.beginPath();
    x.rect(0, 0, W, H);
    x.clip();
    if (i === BACK) {
      back(x);
    } else {
      face(x, i);
    }
    x.restore();
  }
  return new THREE.CanvasTexture(cv);
}

// Kartu di meja tetap putih di arena mana pun: dari cahaya hanya diambil terang gelapnya, bukan warnanya.
// PAPER menetralkan krem gambar kartu dan warna hangat dari grade.js. Kartu sedikit menyala sendiri supaya terbaca di
// tempat teduh, dan terangnya dibatasi supaya tidak silau. pow() menjaga tinta dan gambarnya tetap pekat.
function whitePaper(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `const vec3 PAPER = vec3(.96, 1.0, 1.11), EYE = vec3(.3, .59, .11);
      float shade = dot(outgoingLight, EYE) / max(dot(diffuseColor.rgb, EYE), .02) + .42;
      outgoingLight = pow(diffuseColor.rgb, vec3(1.35)) * PAPER * 2.0 * (1.0 - exp(-shade * 1.3));
      #include <opaque_fragment>`
    );
  };
  return material;
}

export async function makeCards(maxAniso) {
  const art = picture().catch(() => null);
  // dipakai juga oleh papan tulis dan papan nama di arena
  try {
    await Promise.race([
      document.fonts.load('900 68px "Lilita One"'),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch {
    /* pakai huruf cadangan */
  }
  const tex = (await art) || drawn();
  tex.needsUpdate = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const shape = new THREE.Shape();
  const w = 0.5;
  const h = CARD_H / 2;
  const r = 0.075;
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const base = new THREE.ShapeGeometry(shape, 5);
  const geos = Array.from({ length: BACK + 1 }, (_, i) => {
    const g = base.clone();
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    const cx = i % COLS;
    const cy = Math.floor(i / COLS);
    for (let k = 0; k < p.count; k++) {
      uv.setXY(k, (cx + p.getX(k) + 0.5) / COLS, 1 - (cy + 0.5 - p.getY(k) / CARD_H) / ROWS);
    }
    return g;
  });
  const lit = whitePaper(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  const hud = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const dim = new THREE.MeshBasicMaterial({ map: tex, color: 0xb0a8a2, toneMapped: false });
  return {
    hud,
    dim,
    geos,
    table(c) {
      // kartu dua sisi untuk di meja; c = -1 berarti tertutup saja
      const g = new THREE.Group();
      const f = new THREE.Mesh(geos[c < 0 ? BACK : c], lit);
      const b = new THREE.Mesh(geos[BACK], lit);
      f.position.z = 0.006;
      b.position.z = -0.006;
      b.rotation.y = Math.PI;
      f.castShadow = true;
      f.receiveShadow = true;
      g.add(f, b);
      return g;
    },
    hand(c) {
      const m = new THREE.Mesh(geos[c], hud);
      m.userData.card = c;
      return m;
    }
  };
}
