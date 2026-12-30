// Memuat model manusia (dibuat oleh tools/human.py) dan mengubahnya menjadi bentuk Three.js yang dipakai bersama semua tokoh.
import * as THREE from 'three';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import modelUrl from '../../../assets/human/human.bin?url';

const TYPES = { Uint8Array, Int8Array, Uint16Array, Int16Array };
let model = null;
const shapes = new Map();

// Larik ditulis per kolom sebagai selisih dari baris sebelumnya, dengan byte rendah dan tinggi terpisah.
function readArray(bytes, [type, offset, rows, cols]) {
  const out = new TYPES[type](rows * cols);
  const count = rows * cols;
  const wide = out.BYTES_PER_ELEMENT === 2;
  for (let c = 0; c < cols; c++) {
    let value = 0;
    for (let r = 0; r < rows; r++) {
      const i = offset + c * rows + r;
      value += bytes[i] + (wide ? bytes[i + count] << 8 : 0);
      out[r * cols + c] = value; // sisa di atas 16 bit terpotong sendiri
    }
  }
  return out;
}

export async function loadHuman() {
  if (model) {
    return;
  }
  const response = await fetch(modelUrl);
  if (!response.ok) {
    throw new Error(`Model tokoh gagal dimuat (${response.status})`);
  }
  const bytes = gunzipSync(new Uint8Array(await response.arrayBuffer()));
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + size)));
  const body = bytes.subarray(8 + size);
  model = { ...meta, read: (name) => meta.arrays[name] && readArray(body, meta.arrays[name]) };
}

export const human = () => model;

// Titik wajah lain hanya disimpan untuk bagian yang berbeda dari wajah dasar.
function overlay(base, other) {
  const out = new Float32Array(base);
  if (other) {
    out.set(other);
  }
  return out;
}

function addMorphs(geometry, part) {
  const count = geometry.attributes.position.count;
  if (!model.arrays[`${part}.${model.morphs[0]}.at`]) {
    return;
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = model.morphs.map((name) => {
    const at = model.read(`${part}.${name}.at`);
    const move = model.read(`${part}.${name}.move`);
    const out = new Float32Array(count * 3);
    at.forEach((v, i) => {
      for (let k = 0; k < 3; k++) {
        out[v * 3 + k] = move[i * 3 + k] * model.step;
      }
    });
    return new THREE.BufferAttribute(out, 3);
  });
}

// Bentuk satu bagian tokoh. Hasilnya disimpan dan dipakai bersama, jadi jangan dibuang bersama tokohnya.
export function humanShape(part, sex, face = 'base') {
  const key = [part, sex, face].join();
  if (shapes.has(key)) {
    return shapes.get(key);
  }
  const name = (kind, f) => `${part}.${sex}.${f}.${kind}`;
  const position = overlay(
    model.read(name('position', 'base')),
    model.read(name('position', face))
  );
  const normal = overlay(model.read(name('normal', 'base')), model.read(name('normal', face)));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(
      position.map((v) => v * model.step),
      3
    )
  );
  geometry.setAttribute(
    'normal',
    new THREE.BufferAttribute(
      normal.map((v) => v / 127),
      3
    )
  );
  geometry.setAttribute('uv', new THREE.BufferAttribute(model.read(`${part}.uv`), 2, true));
  geometry.setIndex(new THREE.BufferAttribute(model.read(`${part}.index`), 1));
  if (model.arrays[`${part}.bones`]) {
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(model.read(`${part}.bones`), 4));
    geometry.setAttribute(
      'skinWeight',
      new THREE.BufferAttribute(model.read(`${part}.weights`), 4, true)
    );
  }
  addMorphs(geometry, part);
  geometry.userData.shared = true;
  shapes.set(key, geometry);
  return geometry;
}
