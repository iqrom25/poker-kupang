// Cahaya tiap arena: matahari berbayang, cahaya pengisi dari arah pemain, pantulan sekeliling, dan udara yang memudarkan benda jauh.
import * as THREE from 'three';
import { shared } from '../gfx.js';

const RIM = 0.9; // kuat cahaya tepi tokoh dibanding matahari arena
const FILL_FROM = [2, 6, 12]; // arah cahaya pengisi kalau arena tidak mengaturnya sendiri

function createSun() {
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 50 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.035;
  return sun;
}

// Bola kecil berwarna yang dilihat semua bahan sebagai sekelilingnya. Jauh lebih murah daripada memotret arena.
function surroundings([top, side, ground], glow, from) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(top) },
      side: { value: new THREE.Color(side) },
      ground: { value: new THREE.Color(ground) },
      glow: { value: new THREE.Color(glow) },
      from: { value: new THREE.Vector3(...from).normalize() }
    },
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 top, side, ground, glow, from;
      void main() { vec3 d = normalize(vDir); vec3 c = d.y > 0.0 ? mix(side, top, smoothstep(0.0, .7, d.y)) : mix(side, ground, smoothstep(0.0, .25, -d.y));
        float m = max(dot(d, from), 0.0); gl_FragColor = vec4(c + glow * (pow(m, 5.0) * .7 + pow(m, 60.0) * 5.0), 1.0); }`
  });
  return new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), material);
}

export function createEnvironment(renderer, colors, glow, from) {
  const maker = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const ball = surroundings(colors, glow, from);
  scene.add(ball);
  const target = maker.fromScene(scene, 0, 0.1, 50);
  maker.dispose();
  ball.geometry.dispose();
  ball.material.dispose();
  return target;
}

export function createLighting({ renderer, scene }) {
  const sun = createSun();
  const fill = new THREE.DirectionalLight(0xffffff, 1);
  const saved = new Map(); // sekeliling tiap arena cukup dihitung sekali
  scene.add(sun);
  scene.add(fill);
  return {
    sun,
    apply(id, light) {
      const [color, power, from] = light.sun;
      sun.color.set(color);
      sun.intensity = power;
      sun.position.set(...from);
      fill.color.set(light.fill[0]);
      fill.intensity = light.fill[1];
      fill.position.set(...(light.fill[2] ?? FILL_FROM));
      // Cahaya tepi datang dari seberang matahari, di belakang tokoh.
      shared.gfxRim.value.set(light.rim ?? color).multiplyScalar(RIM);
      shared.gfxRimFrom.value.set(-from[0], 6, -Math.abs(from[2]) - 4).normalize();
      if (!saved.has(id)) {
        saved.set(id, createEnvironment(renderer, light.around, color, from));
      }
      scene.environment = saved.get(id).texture;
      scene.environmentIntensity = light.ambient;
      scene.fog = new THREE.FogExp2(light.haze[0], light.haze[1]);
      renderer.toneMappingExposure = light.exposure;
    }
  };
}
