// Pemeriksa karakter: memutar tokoh, mengganti avatar, dan menyalakan atau mematikan tiap metode.
import { PRESETS } from '@dudumain/shared/avatar/avatar.js';
import { createStudio, SHOTS } from './studio.js';
import { createInspector, METHODS } from './methods.js';

const MOODS = [
  ['calm', 'Tenang'],
  ['happy', 'Senang'],
  ['think', 'Berpikir'],
  ['worry', 'Cemas'],
  ['surprise', 'Kaget']
];
const FAN_SIZE = 0.62;
const FAN_HALF = 0.9 * FAN_SIZE;
const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const defaults = () => Object.fromEntries(METHODS.map(([id, , , on]) => [id, on]));
let state = defaults();
let mood = 'calm';
let person = null;
let inspector = null;

function buttons(box, list, current, choose) {
  const all = list.map(([id, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => press(id));
    box.append(button);
    return [id, button];
  });
  function press(id) {
    all.forEach(([other, button]) => button.setAttribute('aria-pressed', String(other === id)));
    choose(id);
  }
  press(current);
}

function showMethods(onChange) {
  $('methods').replaceChildren(
    ...METHODS.map(([id, name, about], i) => {
      const row = document.createElement('li');
      const label = document.createElement('label');
      const title = document.createElement('b');
      const text = document.createElement('small');
      const input = document.createElement('input');
      title.textContent = `${i + 1}. ${name}`;
      text.textContent = about;
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.checked = state[id];
      input.addEventListener('change', () => {
        state[id] = input.checked;
        onChange();
      });
      label.append(title, text, input);
      row.append(label);
      return row;
    })
  );
}

function turnWithPointer({ canvas, orbit }) {
  let last = null;
  canvas.addEventListener('pointerdown', (e) => {
    last = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) {
      return;
    }
    orbit.yaw -= (e.clientX - last[0]) * 0.008;
    orbit.pitch = Math.min(1.1, Math.max(-0.1, orbit.pitch + (e.clientY - last[1]) * 0.006));
    last = [e.clientX, e.clientY];
  });
  for (const end of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(end, () => {
      last = null;
    });
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      orbit.distance = Math.min(18, Math.max(3.5, orbit.distance * Math.exp(e.deltaY * 0.001)));
    },
    { passive: false }
  );
}

function run(studio) {
  let before = 0;
  // Kartunya bergerak pelan supaya terlihat tangan mengikutinya.
  function moveCards(t) {
    const sway = still.matches ? 0 : 1;
    const y = 1.28 + Math.sin(t * 0.9) * 0.16 * sway;
    const z = 1.95 + Math.sin(t * 0.6) * 0.22 * sway;
    studio.fan.scale.setScalar(FAN_SIZE);
    studio.fan.position.set(0, y + studio.personY, z);
    return { y, z, half: FAN_HALF };
  }
  function frame(now) {
    const t = now / 1000;
    const dt = Math.min(0.1, t - before);
    before = t;
    const { pose, expression } = person.userData.person;
    const cards = moveCards(t);
    // Tanpa IK tangan berhenti di tempat terakhir, sementara kartunya terus bergerak.
    if (state.ik) {
      pose.setCards(cards);
    }
    const watching = still.matches || Math.sin(t * 0.5) > -0.6;
    pose.look(watching ? studio.orbit.yaw : 0, watching ? 0 : 0.45);
    pose.step(t, dt);
    expression.set(mood);
    expression.step(t, dt, 1);
    if (!state.face) {
      inspector.clearFace();
    }
    studio.arena.update(still.matches ? 1 : t, studio.camera.position);
    studio.draw(state.dof);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function start() {
  const studio = await createStudio($('view'));
  const apply = () => {
    inspector.apply(state);
    studio.setThreePoint(state.light);
    studio.sun.shadow.radius = state.pcf ? 2 : 0.5;
  };
  const show = (index) => {
    inspector?.dispose();
    person = studio.setAvatar(PRESETS[index][1]);
    inspector = createInspector(person);
    apply();
  };
  PRESETS.forEach(([name], i) => $('preset').add(new Option(name, i)));
  $('preset').addEventListener('change', (e) => show(Number(e.target.value)));
  show(0);
  showMethods(apply);
  $('reset').addEventListener('click', () => {
    state = defaults();
    showMethods(apply);
    apply();
  });
  buttons(
    $('shots'),
    Object.keys(SHOTS).map((k) => [k, k]),
    'Badan',
    (k) => Object.assign(studio.orbit, SHOTS[k])
  );
  buttons($('moods'), MOODS, 'calm', (id) => {
    mood = id;
  });
  turnWithPointer(studio);
  $('status').textContent = '';
  run(studio);
}

start().catch((error) => {
  console.error(error);
  $('status').textContent = 'Karakter gagal dimuat. Browser ini mungkin belum mendukung WebGL 2.';
});
