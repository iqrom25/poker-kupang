// Panggung pemeriksa: satu tokoh di arena pantai, dengan cahaya, bayangan, dan depth of field yang sama seperti di game.
import * as THREE from 'three';
import { buildArena } from '@dudumain/shared/scene/arena.js';
import { makeCards } from '@dudumain/shared/scene/cards.js';
import { buildChair } from '@dudumain/shared/scene/chairs.js';
import { shared } from '@dudumain/shared/scene/gfx.js';
import { createGrade } from '@dudumain/shared/scene/grade.js';
import { loadHuman } from '@dudumain/shared/scene/human/human-data.js';
import { loadHumanTextures } from '@dudumain/shared/scene/human/human-materials.js';
import { buildPerson, disposePerson } from '@dudumain/shared/scene/person.js';
import { createLighting } from '@dudumain/shared/scene/stage/lighting.js';

const ARENA = 'teras';
const CARDS = 9;
const PERSON_Y = -0.9;
export const SHOTS = {
  Wajah: { height: 1.05, distance: 3.6 },
  Badan: { height: 0.9, distance: 9.5 },
  Penuh: { height: 0.1, distance: 14 }
};

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function createFan(cards) {
  const fan = new THREE.Group();
  for (let k = 0; k < CARDS; k++) {
    const card = cards.table(-1);
    const a = k - (CARDS - 1) / 2;
    card.position.set(a * 0.15, -(Math.abs(a) ** 1.7) * 0.012, k * 0.012);
    card.rotation.set(-0.25, 0, -a * 0.055);
    card.scale.setScalar(0.92);
    fan.add(card);
  }
  return fan;
}

export async function createStudio(canvas) {
  const renderer = createRenderer(canvas);
  const [cards] = await Promise.all([makeCards(8), loadHuman(), loadHumanTextures(8)]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
  camera.layers.enable(1);
  const lighting = createLighting({ renderer, scene });
  const { sun } = lighting;
  sun.shadow.mapSize.set(2048, 2048);
  const arena = buildArena(ARENA);
  scene.add(arena.group);
  lighting.apply(ARENA, arena.light);
  const seat = { style: 'chair', floor: arena.floor - PERSON_Y };
  const chair = buildChair(ARENA, seat.floor);
  const fan = createFan(cards);
  chair.position.y = PERSON_Y;
  scene.add(chair, fan);
  const grade = renderer.extensions.has('EXT_color_buffer_float') ? createGrade(renderer) : null;
  const rim = shared.gfxRim.value.clone();
  const orbit = { yaw: 0.5, pitch: 0.12, ...SHOTS.Badan };
  let person = null;

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    const ratio = Math.min(2, devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    grade?.size(width, height, ratio, 4);
  }
  function setAvatar(avatar) {
    if (person) {
      scene.remove(person);
      disposePerson(person);
    }
    person = buildPerson(avatar, seat);
    person.position.y = PERSON_Y;
    scene.add(person);
    return person;
  }
  // Tiga lampu: matahari, pengisi, dan tepi. Kalau dimatikan, tinggal mataharinya.
  function setThreePoint(on) {
    scene.environmentIntensity = on ? arena.light.ambient : 0.25;
    scene.traverse((o) => {
      if (o.isDirectionalLight && o !== sun) {
        o.visible = on;
      }
    });
    shared.gfxRim.value.copy(rim).multiplyScalar(on ? 1 : 0);
  }
  function draw(blur) {
    const aim = new THREE.Vector3(0, orbit.height, 0.35);
    const far = orbit.distance * Math.max(1, 0.8 / camera.aspect);
    camera.position
      .set(
        Math.sin(orbit.yaw) * Math.cos(orbit.pitch),
        Math.sin(orbit.pitch),
        Math.cos(orbit.yaw) * Math.cos(orbit.pitch)
      )
      .multiplyScalar(far)
      .add(aim);
    camera.lookAt(aim);
    renderer.setRenderTarget(grade ? grade.target() : null);
    renderer.clear();
    renderer.render(scene, camera);
    grade?.finish(camera, blur ? far + 1.6 : 0);
  }
  addEventListener('resize', resize);
  resize();
  return {
    canvas,
    sun,
    fan,
    orbit,
    arena,
    camera,
    personY: PERSON_Y,
    setAvatar,
    setThreePoint,
    draw
  };
}
