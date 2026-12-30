// Sepuluh metode yang bisa dinyalakan dan dimatikan satu per satu, untuk melihat pengaruhnya di tokoh.
import * as THREE from 'three';

export const METHODS = [
  ['wire', 'Wireframe overlay', 'Jaring segitiga di atas model', false],
  ['skin', 'Linear blend skinning', 'Siku dan bahu menekuk halus. Mati: patah di sendi', true],
  ['ik', 'Two-bone IK', 'Tangan mengikuti kartu yang bergerak', true],
  ['uv', 'UV checker', 'Kotak papan catur untuk memeriksa peta tekstur', false],
  ['normal', 'Tangent-space normals', 'Lipatan kain dan pori kulit', true],
  ['ggx', 'GGX roughness', 'Kilap kulit, kain, dan mata dibedakan', true],
  ['face', 'Facial blendshapes', 'Kedip, senyum, dan gerak alis', true],
  ['light', 'Three-point lighting', 'Cahaya utama, pengisi, dan tepi', true],
  ['pcf', 'PCF shadow mapping', 'Tepi bayangan lembut. Mati: tepinya bergerigi', true],
  ['dof', 'Depth of field', 'Latar jauh buram, tokohnya tajam', true]
];

function checkerTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#f3e6cc';
  pen.fillRect(0, 0, size, size);
  pen.fillStyle = '#0f7c86';
  pen.fillRect(0, 0, size / 2, size / 2);
  pen.fillStyle = '#b3202c';
  pen.fillRect(size / 2, size / 2, size / 2, size / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(16, 16);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Bobot tulang yang tidak dicampur: tiap titik hanya ikut tulang terkuatnya.
function rigidWeights(geometry) {
  const { array, count } = geometry.attributes.skinWeight;
  const hard = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++) {
      best = array[i * 4 + k] > array[i * 4 + best] ? k : best;
    }
    hard[i * 4 + best] = 1;
  }
  return new THREE.BufferAttribute(hard, 4);
}

export function createInspector(person) {
  const checker = new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.8 });
  const wire = new THREE.MeshBasicMaterial({
    color: 0x7ff0ff,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const solid = [];
  person.traverse((o) => {
    if (o.isMesh) {
      solid.push({ mesh: o, material: o.material });
    }
  });
  const soft = new Map();
  const lines = solid
    .filter(({ material }) => !material.transparent)
    .map(({ mesh }) => {
      const line = mesh.clone(false);
      line.material = wire;
      line.castShadow = line.receiveShadow = false;
      line.morphTargetInfluences = mesh.morphTargetInfluences;
      mesh.parent.add(line);
      return line;
    });

  function setSkinning(on) {
    for (const { mesh } of solid) {
      const { geometry } = mesh;
      if (!mesh.isSkinnedMesh) {
        continue;
      }
      if (!soft.has(geometry)) {
        soft.set(geometry, [geometry.attributes.skinWeight, rigidWeights(geometry)]);
      }
      geometry.setAttribute('skinWeight', soft.get(geometry)[on ? 0 : 1]);
    }
  }
  // Nilai asli bahan disimpan di bahannya, karena bahan dipakai bersama oleh tokoh berikutnya.
  function setMaterials({ normal, ggx, uv }) {
    for (const { mesh, material } of solid) {
      mesh.material =
        uv && !material.transparent && material.isMeshStandardMaterial ? checker : material;
      if (!material.isMeshStandardMaterial) {
        continue;
      }
      material.userData.origin ??= {
        roughness: material.roughness,
        normalScale: material.normalScale.clone()
      };
      const { roughness, normalScale } = material.userData.origin;
      material.normalScale.copy(normalScale).multiplyScalar(normal ? 1 : 0);
      material.roughness = ggx ? roughness : 0.35;
    }
  }
  return {
    apply(state) {
      lines.forEach((line) => {
        line.visible = state.wire;
      });
      setSkinning(state.skin);
      setMaterials(state);
    },
    clearFace() {
      solid.forEach(({ mesh }) => mesh.morphTargetInfluences?.fill(0));
    },
    dispose() {
      setSkinning(true);
      setMaterials({ normal: true, ggx: true, uv: false });
    }
  };
}
