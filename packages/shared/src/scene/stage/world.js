// Arena di sekeliling meja, cahayanya, dan cara menggambarnya sesuai mutu grafis.
import * as THREE from 'three';
import { buildArena } from '../arena.js';
import { createEffects } from '../effects.js';
import { shared } from '../gfx.js';

const GRAPHICS = { high: 2, phone: 1 }; // 0 = darurat, tanpa pantulan. Lihat effects.js.
const SLOW_MS = 38; // rata-rata waktu tiap gambar yang dianggap tersendat (di bawah 26 per detik)

function createSun() {
  const sun = new THREE.DirectionalLight(0xffd9a0, 2.3);
  sun.position.set(-9, 15, -5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, far: 45 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  return sun;
}

// quality kosong = pilih sendiri: HP mulai dari versi ringan, laptop dari versi penuh.
export function createWorld(stage, quality) {
  const { renderer, scene, camera } = stage;
  const effects = createEffects(renderer);
  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x9a6a58, 2.1);
  const sun = createSun();
  let level = quality ?? (matchMedia('(pointer: coarse)').matches ? GRAPHICS.phone : GRAPHICS.high);
  let tick = 0;
  scene.add(hemi);
  scene.add(sun);

  function setArena(id) {
    if (id === stage.arenaId) {
      return;
    }
    stage.arenaId = id;
    stage.stale = 3;
    if (stage.arena) {
      scene.remove(stage.arena.group);
      stage.arena.dispose();
    }
    stage.arena = buildArena(id);
    scene.add(stage.arena.group);
    const [sky, ground, ambient, color, power, position] = stage.arena.light;
    hemi.color.set(sky);
    hemi.groundColor.set(ground);
    hemi.intensity = ambient;
    sun.color.set(color);
    sun.intensity = power;
    sun.position.set(...position);
  }
  function setQuality(q) {
    level = q;
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    const s = q > 1 ? 2048 : 1024;
    sun.shadow.mapSize.set(s, s);
    sun.shadow.radius = q > 1 ? 2 : 1;
    shared.gfxMirrorOn.value = q ? 1 : 0;
    stage.stale = 3;
  }

  // Pantulan lantai dihitung selang-seling di HP, dan jarang saat meja tenang.
  function mirrorDue(live) {
    if (live) {
      return level > 1 || tick % 2;
    }
    if (stage.menu) {
      return tick % 2;
    }
    return tick % (level > 1 ? 4 : 8) === 1;
  }
  // Satu gambar lengkap: pantulan dulu, lalu dunia, lalu ambient occlusion. Peta bayangan cukup dihitung sekali per frame.
  // Selama kartu atau kamera bergerak semuanya dihitung tiap gambar. Saat meja tenang, bayangan, pantulan, dan AO cukup dihitung sesekali.
  function draw(cam) {
    const { mirror } = stage.arena;
    const main = cam === camera;
    const live = !main || stage.busy() || stage.stale > 0;
    const due = (n) => live || tick % n === 0;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = due(level > 1 ? 3 : 5);
    tick++;
    if (stage.stale > 0) {
      stage.stale--;
    }
    if (mirror && level && (!main || stage.stale > 0 || mirrorDue(live))) {
      const r = sun.shadow.radius;
      sun.shadow.radius = 0.5;
      effects.reflect(scene, cam, mirror.y, mirror.mesh);
      sun.shadow.radius = r;
    }
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene, cam);
    if (level > 1 && main) {
      effects.occlude(scene, cam, stage.menu || due(3));
    }
  }
  function resize() {
    const { width, height } = stage;
    const ratio = Math.min([1.4, 1.75, 2][level], devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    effects.size(width, height, ratio, level);
  }

  // Kalau rata-rata gambar di bawah 26 per detik selama 2,5 detik, mutu turun satu tingkat. Jeda panjang (tab tersembunyi) tidak dihitung.
  let since = 0;
  let seen = 0;
  let prev = 0;
  function watch(now, onChange) {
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
    if (span / seen > SLOW_MS) {
      setQuality(level - 1);
      onChange();
      since = 0;
    } else {
      since = now;
      seen = 0;
    }
  }
  return { setArena, setQuality, draw, resize, watch, level: () => level };
}
