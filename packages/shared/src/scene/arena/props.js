// Benda yang dipakai di beberapa arena: langit, sudut tembok, bukit, pohon, pot, dan rangkaian lampu.
// Yang pertama selalu alat bantu dari kit.js.
import * as THREE from 'three';
import { surface } from '../gfx.js';
import { FLOOR, PI, V } from './materials.js';

export function sky({ tex, add }, stops, clouds) {
  const m = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    map: tex(16, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h * 0.52);
      stops.forEach(([a, c]) => g.addColorStop(a, c));
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    })
  });
  add(new THREE.SphereGeometry(150, 32, 16), clouds ? surface(m, { clouds }) : m);
}

// Ambient occlusion di sudut tembok dan lantai: satu jalur gelap di lantai, satu di tembok.
export function corner(k, w, x, z, ry = 0, y = FLOOR, dark = 0.3) {
  const { tex, add, group } = k;
  k.fade ??= new THREE.MeshBasicMaterial({
    color: 0x2a1210,
    transparent: true,
    opacity: dark,
    depthWrite: false,
    alphaMap: tex(4, 64, (c, a, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#000');
      g.addColorStop(0.6, '#3a3a3a');
      g.addColorStop(1, '#fff');
      c.fillStyle = g;
      c.fillRect(0, 0, a, h);
    })
  });
  const { fade } = k;
  const g = group(x, y, z, ry);
  add(new THREE.PlaneGeometry(w, 2.2), fade, 0, 1.1, 0.02, g);
  const down = add(new THREE.PlaneGeometry(w, 2.6), fade, 0, 0.035, 1.3, g);
  down.rotation.set(-PI / 2, 0, PI);
  down.scale.x = -1;
  down.material = fade.clone();
  down.material.side = THREE.DoubleSide;
}

export function hills({ glow, add }, list) {
  for (const [x, w, h, c] of list) {
    add(new THREE.SphereGeometry(1, 24, 12), glow(c), x, -3, -125).scale.set(w, h, 3);
  }
}

export function palms({ G, mat, add, group }, list, base, tone = 1) {
  // pohon lontar
  const leaf = new THREE.InstancedMesh(
    new THREE.CircleGeometry(1.9, 7, -0.75, 1.5),
    new THREE.MeshLambertMaterial({ color: 0x4d7a35, side: 2 }),
    list.length * 18
  );
  const D = new THREE.Object3D();
  let li = 0;
  for (const [x, z, h, t] of list) {
    const g = group(x, base, z);
    g.rotation.z = t;
    add(new THREE.CylinderGeometry(0.24, 0.42, h, 9), mat(0x74513c), 0, h / 2, 0, g);
    g.updateMatrixWorld();
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4;
      const e = 1.25 - i * 0.115;
      D.position.set(
        Math.cos(a) * Math.cos(e) * 0.5,
        h + Math.sin(e) * 0.5,
        Math.sin(a) * Math.cos(e) * 0.5
      );
      D.rotation.set(0, -a, 0);
      D.rotateZ(e);
      D.rotateX(0.5);
      D.updateMatrix();
      leaf.setMatrixAt(li++, D.matrix.premultiply(g.matrixWorld));
      leaf.setColorAt(
        li - 1,
        new THREE.Color().setHSL(0.26 - i * 0.004, 0.45, (0.4 - i * 0.011) * tone)
      );
    }
  }
  G.add(leaf);
}

export function banana({ mat, add, group }, x, z, base, s = 1, c = 0x4f8f3a) {
  // pohon pisang
  const g = group(x, base, z, x);
  g.scale.setScalar(s);
  add(new THREE.CylinderGeometry(0.22, 0.34, 4, 9), mat(0x7f9a55), 0, 2, 0, g);
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.1);
  sh.quadraticCurveTo(1.6, -0.75, 3.6, 0);
  sh.quadraticCurveTo(1.6, 0.75, 0, 0.1);
  const geo = new THREE.ShapeGeometry(sh, 6);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, -((p.getX(i) / 3.6) ** 2) * 1.5);
  }
  geo.rotateX(-PI / 2);
  geo.computeVertexNormals();
  for (let i = 0; i < 7; i++) {
    const l = add(geo, mat(c, { side: 2 }), 0, 3.9, 0, g);
    l.rotation.set(0, i * 0.9, 0.75 - (i % 3) * 0.3, 'YXZ');
  }
}

export function pot({ mat, add, pole, group }, x, z, color, plant, s = 1) {
  // tanaman pot
  const g = group(x, FLOOR, z);
  g.scale.setScalar(s);
  add(new THREE.CylinderGeometry(0.75, 0.5, 1.1, 16), mat(color), 0, 0.55, 0, g);
  pole(0.8, 0.16, color, 0, 1.12, 0, g);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const l = add(
      new THREE.ConeGeometry(0.2, 1.9 + (i % 3) * 0.4, 5),
      mat(plant),
      Math.cos(a) * 0.35,
      2,
      Math.sin(a) * 0.35,
      g
    );
    l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    l.scale.z = 0.35;
  }
  return g;
}

export function lamps({ G, glow, add }, pts, color = 0xffe9a8) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = V(...pts[i]);
    const b = V(...pts[i + 1]);
    const line = Array.from({ length: 15 }, (_, k) =>
      a
        .clone()
        .lerp(b, k / 14)
        .setY(a.y + ((b.y - a.y) * k) / 14 - Math.sin((k / 14) * PI) * 1.5)
    );
    G.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(line),
        new THREE.LineBasicMaterial({ color: 0x4a2c1c })
      )
    );
    line.forEach(
      (p, k) =>
        k % 2 && add(new THREE.SphereGeometry(0.15, 10, 8), glow(color), p.x, p.y - 0.16, p.z)
    );
  }
}
