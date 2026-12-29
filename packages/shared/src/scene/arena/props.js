// Benda yang dipakai di beberapa arena: langit, sudut tembok, bukit, dan rangkaian lampu. Tanaman ada di plants.js.
// Yang pertama selalu alat bantu dari kit.js.
import * as THREE from 'three';
import { skyDome } from '../sky.js';
import { FLOOR, PI, V } from './materials.js';

export function sky({ G }, look) {
  G.add(skyDome(look));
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

// Bukit jauh dengan punggung yang tidak rata. Warnanya memudar oleh udara di antaranya.
export function hills({ glow, add }, list) {
  for (const [x, w, h, c] of list) {
    const geo = new THREE.SphereGeometry(1, 72, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 5 + x;
      const ridge =
        Math.sin(u * 1.3) * 0.13 + Math.sin(u * 3.1 + 1) * 0.07 + Math.sin(u * 7.7) * 0.03;
      p.setY(i, p.getY(i) * (0.86 + ridge));
    }
    add(geo, glow(c, { fog: false }), x, -3, -125).scale.set(w, h, 3);
  }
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
        k % 2 &&
        add(new THREE.SphereGeometry(0.15, 10, 8), glow(color, {}, 7), p.x, p.y - 0.16, p.z)
    );
  }
}
