// Panggung 3D: arena, meja bertaplak tenun, tiga lawan, dan kartu. Bagian-bagiannya ada di folder stage.
import * as THREE from 'three';
import { makeCards } from './cards.js';
import { contact, shared } from './gfx.js';
import { loadHuman } from './human/human-data.js';
import { loadHumanTextures } from './human/human-materials.js';
import { V, calm } from './stage/common.js';
import { WIDE, TALL } from './stage/layout.js';
import { buildTable } from './stage/table.js';
import { createTweens } from './stage/tweens.js';
import { createWorld } from './stage/world.js';
import { createOpponents } from './stage/opponents.js';
import { createTurnGlow } from './stage/turn-glow.js';
import { createCameraRig } from './stage/camera.js';
import { createHand } from './stage/hand.js';
import { createTableCards } from './stage/table-cards.js';
import { createDrawTable } from './stage/draw-table.js';
import { createSnapshots } from './stage/snapshots.js';

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.autoClear = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}
// Keadaan yang dipakai bersama oleh semua bagian panggung.
async function createStage(canvas, { boardView, smallHand }) {
  const renderer = createRenderer(canvas);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
  camera.layers.enable(1);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const [cards] = await Promise.all([
    makeCards(anisotropy),
    loadHuman(),
    loadHumanTextures(anisotropy)
  ]);
  return {
    canvas,
    renderer,
    camera,
    scene: new THREE.Scene(),
    hud: new THREE.Scene(), // kartu tangan
    cards,
    tweens: createTweens(),
    boardView, // meja dilihat dari lebih atas
    smallHand, // kartu tangan selalu cukup satu baris, juga di HP
    layout: WIDE,
    width: 1,
    height: 1,
    handHeight: 0,
    topInset: 0, // ruang tambahan di bawah header, untuk tombol obrolan saat main bersama
    narrow: false,
    menu: true,
    arena: null,
    arenaId: '',
    stale: 3, // berapa gambar lagi yang bayangan, pantulan, dan AO-nya harus dihitung penuh
    busy: () => false
  };
}

// Tempat papan nama pemain di letak rel, dalam piksel layar.
function labelPos({ camera, layout, narrow, width, height }, rel) {
  const [dx, dz] = layout.dir[rel];
  const toScreen = (p) => {
    p.project(camera);
    return [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height];
  };
  // layar sempit: di atas kepala
  if (narrow) {
    const [x, y] = toScreen(V(dx * layout.seat, 3.05, dz * layout.seat));
    return [x, y - 46];
  }
  if (rel === 2) {
    const [x, y] = toScreen(V(1.15, 1.5, dz * 6.7));
    return [x + 58, y - 22];
  }
  const [x, y] = toScreen(V(dx * 6.6, rel === 1 ? 3.1 : 2.75, dz * 6.7));
  return [x, y - 48];
}

export async function createScene(
  canvas,
  { onTap, onTableTap, onReorder, arena = 'pantai', boardView = false, smallHand = false, quality }
) {
  const stage = await createStage(canvas, { boardView, smallHand });
  const { renderer, camera, scene, tweens } = stage;
  const hudCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -500, 500);
  const world = createWorld(stage, quality);
  world.setArena(arena);
  const table = buildTable();
  const tableShadow = contact(13, 0.62);
  scene.add(table);
  scene.add(tableShadow);
  const opponents = createOpponents(stage);
  const standOnFloor = () => {
    table.userData.standOn(stage.arena.floor);
    tableShadow.position.y = stage.arena.floor + 0.04;
  };
  standOnFloor();
  function setArena(id) {
    if (id !== stage.arenaId) {
      world.setArena(id);
      standOnFloor();
      opponents.furnish();
    }
  }
  const glow = createTurnGlow(stage);
  const rig = createCameraRig(stage);
  const hand = createHand(stage, { onTap, onReorder });
  const tableCards = createTableCards(stage, hand);
  const drawTable = createDrawTable(stage, hand, onTableTap);
  const snapshots = createSnapshots(stage, { frame: () => frame() });
  stage.busy = () => tweens.active() || rig.moving() || hand.dragging();

  function resize() {
    stage.width = canvas.clientWidth || innerWidth;
    stage.height = canvas.clientHeight || innerHeight;
    stage.narrow = stage.width / stage.height < 0.95;
    const layout = stage.narrow ? TALL : WIDE;
    if (layout !== stage.layout) {
      stage.layout = layout;
      table.scale.set(layout.table, 1, layout.table);
      tableShadow.scale.setScalar(layout.table);
      opponents.placeAll();
      glow.relayout();
    }
    world.resize();
    camera.aspect = stage.width / stage.height;
    Object.assign(hudCamera, { right: stage.width, top: stage.height });
    hudCamera.updateProjectionMatrix();
    hand.metrics();
    rig.go(stage.menu, true);
    hand.layout(true);
    stage.stale = 3;
  }

  let last = 0;
  let onFrame = null;
  function frame(now = performance.now()) {
    const dt = Math.min(0.05, (now - last) / 1000);
    const t = now / 1000;
    last = now;
    rig.step(dt, t);
    // Tanpa animasi, waktu arena berhenti, tapi atapnya tetap disembunyikan kalau kamera di atasnya.
    stage.arena.update(calm.matches ? 0 : t, camera.position);
    if (!calm.matches) {
      shared.gfxTime.value = t;
      opponents.animate(t, glow.turn());
      glow.animate(t);
    }
    tweens.step(now);
    hand.remember();
    world.draw(camera);
    if (!stage.menu) {
      renderer.clearDepth();
      renderer.render(stage.hud, hudCamera);
    }
    onFrame?.((rel) => labelPos(stage, rel), stage.narrow, stage.width);
  }

  world.setQuality(world.level());
  addEventListener('resize', resize);
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Saat meja tenang cukup 30 gambar per detik, supaya HP tidak panas dan baterai awet.
  let drawn = 0;
  const loop = (now) => {
    world.watch(now, resize);
    const smooth = stage.busy() || stage.stale > 0 || (stage.menu && world.level() > 1);
    if (smooth || now - drawn > 30) {
      drawn = now;
      frame(now);
    }
    requestAnimationFrame(loop);
  };
  return {
    setHand: hand.set,
    ...tableCards,
    ...drawTable,
    clearTable: () => {
      tableCards.clearTable();
      drawTable.clearDrawTable();
    },
    setCounts: opponents.setCounts,
    setPeople: opponents.setPeople,
    setTurn: glow.setTurn,
    setArena,
    portraits: snapshots.portraits,
    arenaShot: (id, width = 320) => snapshots.arenaShot(id, { setArena, draw: world.draw }, width),
    setMenu: (menu) => rig.go(menu),
    setTopInset: (px) => {
      if (px !== stage.topInset) {
        stage.topInset = px;
        rig.go(stage.menu);
      }
    },
    onFrame: (callback) => {
      onFrame = callback;
    },
    start: () => requestAnimationFrame(loop)
  };
}
