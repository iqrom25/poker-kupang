// Lingkaran bercahaya di meja, di depan pemain yang sedang giliran.
import * as THREE from 'three';
import { mesh } from './common.js';

export function createTurnGlow(stage) {
  let rel = -1; // letak pemain yang sedang giliran, -1 = tidak ada
  const ring = mesh(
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
    stage.scene
  );
  ring.layers.set(1);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;

  function setTurn(r) {
    rel = r;
    ring.visible = r >= 0;
    if (r >= 0) {
      const { dir, glow } = stage.layout;
      ring.position.set(dir[r][0] * glow, 0.012, dir[r][1] * glow);
    }
  }
  return {
    setTurn,
    turn: () => rel,
    relayout() {
      ring.scale.setScalar(stage.layout.glowSize);
      setTurn(rel);
    },
    animate(t) {
      ring.material.opacity = 0.55 + Math.sin(t * 4) * 0.3;
    }
  };
}
