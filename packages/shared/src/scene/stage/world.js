// Arena di sekeliling meja, cahayanya, dan cara menggambarnya sesuai mutu grafis.
import { buildArena } from '../arena.js';
import { createEffects } from '../effects.js';
import { createGrade } from '../grade.js';
import { shared } from '../gfx.js';
import { createLighting } from './lighting.js';

const GRAPHICS = { high: 2, phone: 1 }; // 0 = darurat, tanpa pantulan. Lihat effects.js.
const BEHIND = 3.2; // latar mulai buram sejauh ini di belakang lawan yang paling jauh
const SLOW_MS = 38; // rata-rata waktu tiap gambar yang dianggap tersendat (di bawah 26 per detik)

// quality kosong = pilih sendiri: HP mulai dari versi ringan, laptop dari versi penuh.
export function createWorld(stage, quality) {
  const { renderer, scene, camera } = stage;
  const lighting = createLighting(stage);
  const { sun } = lighting;
  let level = quality ?? (matchMedia('(pointer: coarse)').matches ? GRAPHICS.phone : GRAPHICS.high);
  let tick = 0;
  // Beberapa HP lama tidak bisa menggambar ke tekstur HDR.
  const hdr = renderer.extensions.has('EXT_color_buffer_float');
  const effects = createEffects(renderer, hdr);
  const grade = createGrade(renderer);
  const film = () => hdr && level > 0; // mutu darurat digambar langsung ke layar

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
    lighting.apply(id, stage.arena.light);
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

  // Meja dan semua pemain selalu tajam, berapa pun jarak kameranya.
  const focusDistance = ({ position }) =>
    Math.hypot(position.x, position.y - 1, position.z + stage.layout.seat) + BEHIND;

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
    const target = film() ? grade.target() : null;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    if (level > 1) {
      effects.occlude(scene, cam, !main || stage.menu || due(3), target);
    }
    if (target) {
      grade.finish(cam, focusDistance(cam));
    }
  }
  function resize() {
    const { width, height } = stage;
    const ratio = Math.min([1.4, 1.75, 2][level], devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    effects.size(width, height, ratio, level);
    if (film()) {
      grade.size(width, height, ratio, level > 1 ? 4 : 2);
    }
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
