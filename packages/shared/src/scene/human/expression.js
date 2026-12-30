// Ekspresi wajah dari campuran blendshape (bentuk mulut, alis, dan kelopak mata), ditambah kedipan.
import { human } from './human-data.js';

const MOODS = {
  calm: { smile: 0.6, browUp: 0.3 },
  happy: { smile: 1.5, squint: 0.45, browUp: 0.6, open: 0.18 },
  think: { browDown: 1.1, squint: 0.5, pucker: 0.7 },
  worry: { browSad: 1.6, frown: 0.9, wide: 0.3 },
  surprise: { browUp: 1.8, wide: 1, open: 0.42, smile: 0.4 }
};
const BLINK = 0.16; // lama satu kedipan, dalam detik

export function createExpression(meshes) {
  const names = human().morphs;
  const now = names.map((name) => MOODS.calm[name] ?? 0);
  let mood = MOODS.calm;

  function apply(blink) {
    for (const mesh of meshes) {
      names.forEach((name, i) => {
        mesh.morphTargetInfluences[i] = name === 'blink' ? blink : now[i];
      });
    }
  }
  apply(0);
  return {
    set(name) {
      mood = MOODS[name] ?? MOODS.calm;
    },
    // t dan dt dalam detik. seed membuat tiap tokoh berkedip di waktu yang berbeda.
    step(t, dt, seed) {
      const ease = 1 - Math.exp(-dt * 7);
      names.forEach((name, i) => {
        now[i] += ((mood[name] ?? 0) - now[i]) * ease;
      });
      const phase = (t + seed * 1.7) % (3.1 + seed * 0.4);
      apply(phase < BLINK ? Math.sin((phase / BLINK) * Math.PI) : 0);
    }
  };
}
export const MOOD_NAMES = Object.keys(MOODS);
