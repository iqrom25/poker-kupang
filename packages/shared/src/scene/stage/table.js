// Meja bundar dengan taplak tenun.
import * as THREE from 'three';
import { ikatBand } from '../canvas.js';
import { surface, relief } from '../gfx.js';
import { mat, mesh, canvasTex } from './common.js';

function buildCloth() {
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
  return cloth;
}

export function buildTable() {
  const T = new THREE.Group();
  const cloth = buildCloth();
  const wood = surface(mat(0x5b3520), { scale: [1.2, 0.2, 1.2], tint: 0.25 });
  const lacquer = surface(new THREE.MeshStandardMaterial({ color: 0x6b3518, roughness: 0.24 }), {
    scale: [0.5, 2.5, 0.5],
    bump: 0.2,
    tint: 0.25
  });
  const table = mesh(
    new THREE.CylinderGeometry(5.1, 5.1, 0.1, 72),
    [
      mat(0x5e0f19),
      relief(
        surface(mat(0xffffff, { map: cloth, roughness: 0.95 }), {
          scale: [1.6, 1.6, 1.6],
          bump: 0.16,
          tint: 0.07
        }),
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
  const leg = new THREE.LatheGeometry(
    [
      [1.35, 0],
      [1.3, 0.05],
      [0.62, 0.16],
      [0.42, 0.34],
      [0.5, 0.52],
      [0.38, 0.72],
      [0.8, 1]
    ].map((p) => new THREE.Vector2(...p)),
    32
  );
  const pedestal = mesh(leg, wood, 0, 0, 0, T);
  pedestal.castShadow = true;
  // Panjang kaki meja mengikuti tinggi lantai arena.
  T.userData.standOn = (floor) => {
    pedestal.position.y = floor;
    pedestal.scale.y = -0.1 - floor;
  };
  return T;
}
