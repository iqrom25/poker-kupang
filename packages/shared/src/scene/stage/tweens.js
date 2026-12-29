// Animasi pindah tempat untuk kartu: tiap benda paling banyak punya satu animasi.
import { calm } from './common.js';

const ease = (t) => 1 - (1 - t) ** 3;

export function createTweens() {
  const running = new Set();

  function cancel(o) {
    for (const t of running) {
      if (t.o === o) {
        running.delete(t);
      }
    }
  }
  // to = { p: posisi, q: putaran, s: ukuran }
  function start(o, to, dur, { delay = 0, arc = 0, done } = {}) {
    cancel(o);
    if (calm.matches) {
      dur = Math.min(dur, 80);
      delay = 0;
      arc = 0;
    }
    running.add({
      o,
      p: o.position.clone(),
      q: o.quaternion.clone(),
      s: o.scale.x,
      to,
      t0: performance.now() + delay,
      dur,
      arc,
      done
    });
  }
  function step(now) {
    for (const t of running) {
      const k = Math.min(1, (now - t.t0) / t.dur);
      if (k < 0) {
        continue;
      }
      const e = ease(k);
      t.o.position.lerpVectors(t.p, t.to.p, e);
      t.o.position.y += Math.sin(k * Math.PI) * t.arc;
      if (t.to.q) {
        t.o.quaternion.slerpQuaternions(t.q, t.to.q, e);
      }
      if (t.to.s) {
        t.o.scale.setScalar(t.s + (t.to.s - t.s) * e);
      }
      if (k >= 1) {
        running.delete(t);
        t.done?.();
      }
    }
  }
  return { start, step, cancel, active: () => running.size > 0 };
}
