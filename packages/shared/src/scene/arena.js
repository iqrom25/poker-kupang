// Arena: semua yang ada di sekeliling meja. Tiap arena mengisi satu Group dan mengembalikan cahaya serta animasinya.
// Lantai tempat duduk ada di y = -1,7. Kamera melihat ke arah -z; satu satuan kira-kira 33 cm.
import * as THREE from 'three';
import { kit } from './arena/kit.js';
import { mergeStill } from './arena/merge-still.js';
import { buildBeach } from './arena/beach.js';
import { buildSchool } from './arena/school.js';
import { buildGuardPost } from './arena/guard-post.js';
import { buildTerrace } from './arena/terrace.js';

const BUILD = {
  pantai: buildBeach,
  sekolah: buildSchool,
  ronda: buildGuardPost,
  teras: buildTerrace
};
export function buildArena(id) {
  const k = kit();
  const r = (BUILD[id] || buildBeach)(k);
  const move = r.update || (() => {});
  // di HP kamera lebih tinggi dari atap, jadi atapnya disembunyikan
  k.G.traverse((o) => {
    const m = [o.material].flat()[0];
    if (m && (m.transparent || m.side === THREE.BackSide || o.isPoints || o.isLine)) {
      o.layers.set(1);
    }
  });
  mergeStill(k.G, r.moving);
  return {
    group: k.G,
    light: r.light,
    mirror: r.mirror,
    update(t, eye) {
      move(t);
      if (r.roof) {
        r.roof.visible = eye.y < 8.5;
      }
    },
    dispose() {
      k.G.traverse((o) => {
        o.geometry?.dispose();
        if (o.isInstancedMesh) {
          o.dispose();
        }
        for (const m of [o.material].flat()) {
          if (m) {
            m.map?.dispose();
            m.normalMap?.dispose();
            m.alphaMap?.dispose();
          }
        } /* bahannya sengaja tidak di-dispose: program GPU-nya dipakai lagi oleh arena berikutnya */
      });
    }
  };
}
