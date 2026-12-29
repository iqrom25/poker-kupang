import * as THREE from 'three';

// Menyatukan semua benda diam yang bahannya sama menjadi satu bentuk, supaya HP tidak perlu menggambar ratusan benda satu per satu.
export function mergeStill(G, moving) {
  const bins = new Map();
  const skip = new Set(moving);
  G.updateMatrixWorld(true);
  (function walk(o) {
    if (skip.has(o)) {
      return;
    }
    if (
      o.isMesh &&
      !o.isInstancedMesh &&
      !Array.isArray(o.material) &&
      !o.material.transparent &&
      o.geometry.attributes.uv &&
      !o.geometry.attributes.color
    ) {
      const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.layers.mask].join();
      if (!bins.has(k)) {
        bins.set(k, []);
      }
      bins.get(k).push(o);
    }
    o.children.forEach(walk);
  })(G);
  for (const list of bins.values()) {
    if (list.length < 2) {
      continue;
    }
    let v = 0;
    let n = 0;
    for (const { geometry: g } of list) {
      v += g.attributes.position.count;
      n += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(v * 3);
    const nor = new Float32Array(v * 3);
    const uv = new Float32Array(v * 2);
    const idx = new Uint32Array(n);
    let a = 0;
    let b = 0;
    for (const o of list) {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, a * 3);
      nor.set(g.attributes.normal.array, a * 3);
      uv.set(g.attributes.uv.array, a * 2);
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) {
          idx[b++] = g.index.getX(i) + a;
        }
      } else {
        for (let i = 0; i < c; i++) {
          idx[b++] = a + i;
        }
      }
      a += c;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(geo, list[0].material);
    m.castShadow = list[0].castShadow;
    m.receiveShadow = list[0].receiveShadow;
    m.layers.mask = list[0].layers.mask;
    for (const o of list) {
      o.geometry.dispose();
      if (o.children.length) {
        o.geometry = new THREE.BufferGeometry();
      } else {
        o.removeFromParent();
      }
    }
    G.add(m);
  }
  // matriksnya tidak akan berubah lagi
  G.traverse((o) => {
    if (
      ![...skip].some((s) => {
        for (let p = o; p; p = p.parent) {
          if (p === s) {
            return true;
          }
        }
        return false;
      })
    ) {
      o.matrixAutoUpdate = false;
    }
  });
}
