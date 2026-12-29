// Kamera: melihat arena di menu, dan duduk di meja saat bermain.
import { V, calm } from './common.js';

function menuPose(aspect) {
  const tall = aspect < 1;
  return {
    p: V(tall ? 1.5 : 3.6, 2.9, tall ? 17 : 13),
    l: V(tall ? 0 : -1.6, tall ? -3 : 1.5, -3),
    f: tall ? 58 : 44,
    o: 0
  };
}
// Ruang di layar yang harus dibiarkan kosong: header di atas, tangan dan tombol di bawah.
function safeArea({ height, handHeight, narrow, topInset }) {
  if (narrow) {
    return { top: 150 + topInset, bottom: height - handHeight - 158 };
  }
  const short = height < 520;
  return { top: short ? 66 : 100, bottom: height - handHeight - (short ? 44 : 96) };
}
// Sudut pandang duduk di meja: rendah, tapi kepala lawan sampai tepi meja harus muat di antara header dan tombol.
// Di layar tegak ruang sisanya diberikan ke arena di atas kepala lawan, jadi meja merapat ke bawah.
function tablePose(stage) {
  const { width: W, height: H, narrow, layout: L, boardView } = stage;
  const pitches = boardView ? { wide: 0.64, tall: 0.8 } : { wide: 0.42, tall: 0.37 };
  const pitch = narrow ? pitches.tall : pitches.wide;
  const f = narrow ? 50 : 46;
  const { top, bottom } = safeArea(stage);
  const k = H / 2 / Math.tan((f * Math.PI) / 360);
  const sn = Math.sin(pitch);
  const cs = Math.cos(pitch);
  // titik (y, z) di layar
  const at = (d, y, z) => {
    const depth = d - y * sn - z * cs;
    return { y: H / 2 - ((y * cs - z * sn) / depth) * k, depth };
  };
  const fits = (d) =>
    narrow
      ? (5.9 / at(d, 1, L.dir[1][1] * L.seat).depth) * k <= W / 2 &&
        (4.3 / at(d, 0, 0).depth) * k <= W / 2
      : (7.8 / at(d, 1, 0).depth) * k <= W / 2;
  let d = 8;
  let hi;
  let lo;
  for (; d < 60; d += 0.2) {
    hi = at(d, 2.5, -L.seat).y;
    lo = at(d, 0, 5.3 * L.table).y;
    if (lo - hi <= bottom - top && fits(d)) {
      break;
    }
  }
  return {
    p: V(0, sn * d, cs * d),
    l: V(0, 0, 0),
    f,
    o: narrow ? lo - bottom : (hi + lo) / 2 - (top + bottom) / 2
  };
}

export function createCameraRig(stage) {
  const cam = stage.camera;
  const look = V(0, 0, 0);
  const from = {};
  const goal = {};
  let progress = 1; // 0..1, perjalanan dari from ke goal
  let offY = 0;

  function set(e) {
    const { width, height } = stage;
    cam.position.lerpVectors(from.p, goal.p, e);
    look.lerpVectors(from.l, goal.l, e);
    cam.fov = from.f + (goal.f - from.f) * e;
    offY = from.o + (goal.o - from.o) * e;
    cam.setViewOffset(width, height, 0, offY, width, height);
    cam.lookAt(look);
  }
  // snap = langsung di tempat, tanpa perjalanan
  function go(menu, snap) {
    stage.menu = menu;
    Object.assign(from, { p: cam.position.clone(), l: look.clone(), f: cam.fov, o: offY });
    Object.assign(goal, menu ? menuPose(stage.width / stage.height) : tablePose(stage));
    progress = snap || calm.matches ? 1 : 0;
    if (progress) {
      set(1);
    }
  }
  function step(dt, t) {
    if (progress < 1) {
      progress = Math.min(1, progress + dt / 1.5);
      set(progress * progress * (3 - 2 * progress));
    } else if (stage.menu && !calm.matches) {
      cam.position.x = goal.p.x + Math.sin(t * 0.13) * 1.4;
      cam.lookAt(look);
    }
  }
  return { go, step, moving: () => progress < 1 };
}
