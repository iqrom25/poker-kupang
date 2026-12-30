// Bahan tokoh dari gambar: kulit, kain, rambut, alis, dan mata. Semua gambar abu-abu diwarnai lewat warna bahannya.
import * as THREE from 'three';
import { surface } from '../gfx.js';
import { human } from './human-data.js';
import { metal } from '../person/materials.js';

const URLS = import.meta.glob('../../../assets/human/*.webp', {
  eager: true,
  query: '?url',
  import: 'default'
});
const COLORED = ['skin-man', 'skin-woman', 'eyes'];
const SKIN = { scale: [3, 3, 3], bump: 0.03, tint: 0.06, own: true, skin: true };
const FABRIC = { scale: [1.6, 1.6, 1.6], bump: 0.14, tint: 0.1, own: true };
const PLAIN = { scale: [0.9, 0.5, 0.9], bump: 0.4, tint: 0.1, own: true }; // kaus polos: lipatannya dari noise
const STRANDS = { scale: [4, 0.6, 4], bump: 0.12, tint: 0.25, own: true };
const ROBOT_SKIN = 0x9aa6ae;
const textures = {};
const materials = new Map();

export async function loadHumanTextures(anisotropy) {
  const loader = new THREE.TextureLoader();
  await Promise.all(
    Object.entries(URLS).map(async ([path, url]) => {
      const name = path.split('/').pop().replace('.webp', '');
      if (textures[name]) {
        return;
      }
      const texture = await loader.loadAsync(url);
      const data = name.endsWith('-normal') || name.endsWith('-rough');
      texture.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.anisotropy = COLORED.includes(name) ? anisotropy : 2;
      textures[name] = texture;
    })
  );
}

function once(key, make) {
  if (!materials.has(key)) {
    materials.set(key, make());
  }
  return materials.get(key);
}

export function skinMaterial(color, sex) {
  return once('skin' + color + sex, () => {
    const robot = color === ROBOT_SKIN;
    const m = new THREE.MeshStandardMaterial({
      map: textures[`skin-${sex}`],
      normalMap: textures['skin-normal'],
      roughnessMap: textures['skin-rough'],
      roughness: robot ? 0.75 : 1,
      metalness: robot ? 0.85 : 0
    });
    m.normalScale.setScalar(sex === 'man' ? 0.9 : 0.5);
    m.color.set(color);
    // Kulit gelap perlu lebih banyak cahaya supaya wajahnya terbaca di bawah topi.
    const lift = THREE.MathUtils.lerp(1.5, 1.02, Math.min(1, m.color.g / 0.6));
    m.color.multiplyScalar(lift / human().white);
    return surface(m, { ...SKIN, skin: !robot });
  });
}

// part = baju atau celana di human.bin
export function fabricMaterial(part, color, isMetal = false) {
  if (isMetal) {
    return metal(color);
  }
  return once('fabric' + part + color, () => {
    const m = new THREE.MeshStandardMaterial({
      map: textures[part],
      normalMap: textures[`${part}-normal`] ?? null,
      roughness: 0.88,
      side: THREE.DoubleSide
    });
    m.normalScale.setScalar(1.3);
    m.color.set(color).multiplyScalar(1.15);
    return surface(m, part === 'crew' ? PLAIN : FABRIC);
  });
}

export function strandMaterial(part, color) {
  return once('strand' + part + color, () => {
    const m = new THREE.MeshStandardMaterial({
      map: textures[part],
      color,
      roughness: 0.5,
      alphaTest: 0.35,
      side: THREE.DoubleSide
    });
    return surface(m, STRANDS);
  });
}

export function browMaterial(sex, color) {
  return once('brow' + sex + color, () => {
    return new THREE.MeshStandardMaterial({
      map: textures[`brows-${sex}`],
      color,
      roughness: 0.8,
      transparent: true,
      alphaTest: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  });
}

export function eyeMaterial() {
  return once('eye', () => {
    return new THREE.MeshStandardMaterial({
      map: textures.eyes,
      roughness: 0.06,
      envMapIntensity: 1.3
    });
  });
}
