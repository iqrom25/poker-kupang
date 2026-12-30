// Foto kecil untuk menu, dirender di kanvas utama lalu langsung disalin.
import * as THREE from 'three';
import { pen } from '../canvas.js';
import { shared } from '../gfx.js';
import { createEnvironment } from './lighting.js';
import { buildPerson, disposePerson } from '../person.js';

const FRAMING = { full: [29, 2.3], head: [19.5, 2.98], face: [12.5, 2.4], body: [18.5, 1.25] }; // [bukaan lensa, tinggi titik tengah]
const PORTRAIT_PX = 200;
const MAX_SAVED = 400;

const smallCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// frame = menggambar ulang adegan, karena kanvasnya baru dipakai untuk memotret.
export function createSnapshots(stage, { frame }) {
  const { renderer, canvas } = stage;

  // Menjalankan draw di sudut kiri bawah kanvas seluas w x h.
  function inCorner(w, h, draw) {
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    draw();
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, stage.width, stage.height);
  }

  const studio = new THREE.Scene();
  const lens = new THREE.PerspectiveCamera(29, 1, 0.1, 50);
  const shots = new Map();
  lens.position.set(0, 2.75, 9.2);
  studio.background = new THREE.Color(0xd9925a);
  const key = new THREE.DirectionalLight(0xffc690, 4);
  key.position.set(-5, 5, 6);
  studio.add(key);
  const rim = new THREE.DirectionalLight(0xff9a50, 4);
  rim.position.set(6, 5, -5);
  studio.add(rim);
  studio.environment = createEnvironment(
    renderer,
    [0x8a9cc8, 0xe8b088, 0x6b4a36],
    0xffb070,
    [6, 5, -5]
  ).texture;

  function shoot(avatar, size) {
    const px = size * renderer.getPixelRatio();
    const c = smallCanvas(PORTRAIT_PX, PORTRAIT_PX);
    const g = buildPerson(avatar);
    g.rotation.y = -0.28;
    studio.add(g);
    const rimLight = shared.gfxRim.value.clone();
    shared.gfxRim.value.set(0, 0, 0); // studio ini sudah punya lampu tepi sendiri
    renderer.clear();
    renderer.render(studio, lens);
    shared.gfxRim.value.copy(rimLight);
    pen(c).drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, PORTRAIT_PX, PORTRAIT_PX);
    studio.remove(g);
    disposePerson(g);
    return c.toDataURL('image/jpeg', 0.9);
  }
  // Daftar avatar -> daftar data URL
  function portraits(list, view = 'full') {
    const need = [...new Map(list.map((a) => [view + a, a]))].filter(([k]) => !shots.has(k));
    if (need.length) {
      const size = Math.min(160, stage.width, stage.height);
      const [fov, center] = FRAMING[view];
      lens.fov = fov;
      lens.updateProjectionMatrix();
      lens.lookAt(0, center, 0);
      inCorner(size, size, () => {
        for (const [k, a] of need) {
          const url = shoot(a, size);
          if (shots.size > MAX_SAVED) {
            shots.clear();
          }
          shots.set(k, url);
        }
      });
      frame();
    }
    return list.map((a) => shots.get(view + a));
  }

  // Gambar arena untuk Pengaturan dan halaman depan. Hanya dipakai saat membuat ulang file arena-*.webp dan place-*.webp, karena terlalu berat untuk HP.
  const wide = new THREE.PerspectiveCamera(50, 1.6, 0.1, 300);
  wide.layers.enable(1);
  wide.position.set(2.4, 3.6, 13.5);
  wide.lookAt(-0.4, 1.9, -3);
  function arenaShot(id, { setArena, draw }, width) {
    const w = Math.min(width, stage.width);
    const h = w / 1.6;
    const q = renderer.getPixelRatio();
    const was = stage.arenaId;
    const c = smallCanvas(w * q, h * q);
    setArena(id);
    stage.arena.update(1, wide.position);
    inCorner(w, h, () => {
      draw(wide);
      pen(c).drawImage(canvas, 0, canvas.height - h * q, w * q, h * q, 0, 0, c.width, c.height);
    });
    setArena(was);
    frame();
    return c.toDataURL('image/png');
  }
  return { portraits, arenaShot };
}
