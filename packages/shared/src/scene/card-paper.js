// Bahan kartu di meja: kertas putih bertepi gelap, dan bayangan lembut di bawahnya.
import * as THREE from 'three';
import { W, H } from './card-art.js';

export const CARD_W = 1;
export const CARD_H = H / W;
export const CORNER = 0.075; // lengkung sudut kartu
const BORDER = 0.02; // lebar garis tepi
const BLUR = 0.14; // lebar bayangan di luar tepi kartu
const SHADOW_MARGIN = 0.6;

// Jarak ke tepi kartu yang sudutnya melengkung: negatif di dalam, positif di luar.
const EDGE = `float edgeOf(vec2 p) {
  vec2 q = abs(p) - vec2(${CARD_W / 2}, ${(CARD_H / 2).toFixed(4)}) + ${CORNER};
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${CORNER};
}`;

// Kartu di meja tetap putih di arena mana pun: dari cahaya hanya diambil terang gelapnya, bukan warnanya.
// PAPER menetralkan krem gambar kartu dan warna hangat dari grade.js. Kartu sedikit menyala sendiri supaya terbaca di
// tempat teduh, dan terangnya dibatasi supaya tidak silau. pow() menjaga tinta dan gambarnya tetap pekat.
export function paperMaterial(map) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCard;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCard = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vCard;\n${EDGE}`)
      .replace(
        '#include <opaque_fragment>',
        `const vec3 PAPER = vec3(.96, 1.0, 1.11), INK = vec3(.023, .01, .009), EYE = vec3(.3, .59, .11);
        float shade = dot(outgoingLight, EYE) / max(dot(diffuseColor.rgb, EYE), .02) + .42;
        float lit = 1.0 - exp(-shade * 1.3), edge = edgeOf(vCard), soft = fwidth(edge);
        outgoingLight = pow(diffuseColor.rgb, vec3(1.35)) * PAPER * 2.0 * lit;
        outgoingLight = mix(outgoingLight, INK * 1.3 * lit, smoothstep(-${BORDER} - soft, -${BORDER} + soft * .3, edge));
        #include <opaque_fragment>`
      );
  };
  return material;
}

// Bayangan lembut, sedikit turun ke arah pemain, supaya kartu yang bertumpuk terlihat terpisah.
export function createCardShadow() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader:
      'varying vec2 vCard; void main() { vCard = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vCard;
      ${EDGE}
      void main() {
        float a = 1.0 - smoothstep(-${BLUR} * .35, ${BLUR}, edgeOf(vCard - vec2(.012, -.03)));
        gl_FragColor = vec4(.05, .015, .01, a * a * .5);
      }`
  });
  const sheet = new THREE.PlaneGeometry(CARD_W + SHADOW_MARGIN, CARD_H + SHADOW_MARGIN);
  return () => new THREE.Mesh(sheet, material);
}
