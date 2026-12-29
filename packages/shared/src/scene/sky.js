// Kubah langit: gradasi udara, silau di sekitar matahari atau bulan, awan bercahaya di tepinya, dan bintang.
import * as THREE from 'three';
import { shared } from './gfx.js';

const FRAGMENT = `
  varying vec3 vDir; uniform sampler2D gfxNoise; uniform float gfxTime, cover, stars, discSize, discPower;
  uniform vec3 zenith, middle, horizon, halo, cloudLit, cloudDark, disc, sun;
  float billow(vec2 u) {
    float a = texture2D(gfxNoise, u + gfxTime * .0009).b, b = texture2D(gfxNoise, u * 2.7 - gfxTime * .0014 + .37).b;
    return a * .6 + b * .28 + texture2D(gfxNoise, u * 7.1 + .11).b * .12;
  }
  void main() {
    vec3 d = normalize(vDir); float up = max(d.y, 0.0), mu = max(dot(d, sun), 0.0);
    vec3 c = mix(horizon, middle, 1.0 - exp(-up * 7.0)); c = mix(c, zenith, smoothstep(.12, .85, up));
    c += halo * (pow(mu, 6.0) * .35 + pow(mu, 40.0) * .8 + pow(mu, 400.0) * 1.6);
    if (stars > 0.0) { vec2 g = d.xz / (up + .4) * 90.0, cell = floor(g); float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453); c += stars * step(.985, h) * smoothstep(.32, .0, length(fract(g) - .5)) * smoothstep(.04, .3, up) * (.4 + h); }
    float face = smoothstep(discSize, discSize + (1.0 - discSize) * .25, dot(d, sun));
    c = mix(c, disc * discPower, face);
    vec2 u = d.xz / (up + .2) * .1; float body = billow(u), toward = billow(u + normalize(sun.xz) * .022);
    float thick = smoothstep(cover, cover + .2, body) * smoothstep(.015, .16, d.y);
    float lit = clamp(.45 + (body - toward) * 5.0, 0.0, 1.0); // sisi awan yang menghadap matahari lebih terang
    vec3 cloud = mix(cloudDark, cloudLit, lit) + halo * pow(mu, 10.0) * (1.0 - thick) * 1.5;
    gl_FragColor = vec4(mix(c, cloud, thick * .92), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const color = (c, power = 1) => ({ value: new THREE.Color(c).multiplyScalar(power) });

// Warna ditulis sebagai [heksadesimal, terang]. cover = seberapa jarang awannya, discSize = kosinus sudut piringan matahari.
export function skyDome({
  zenith,
  middle,
  horizon,
  halo,
  cloudLit,
  cloudDark,
  disc = [0xfff0cf],
  sun,
  cover = 0.5,
  stars = 0,
  discSize = 0.9985,
  discPower = 24
}) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      gfxNoise: shared.gfxNoise,
      gfxTime: shared.gfxTime,
      zenith: color(...zenith),
      middle: color(...middle),
      horizon: color(...horizon),
      halo: color(...halo),
      cloudLit: color(...cloudLit),
      cloudDark: color(...cloudDark),
      disc: color(...disc),
      sun: { value: new THREE.Vector3(...sun).normalize() },
      cover: { value: cover },
      stars: { value: stars },
      discSize: { value: discSize },
      discPower: { value: discPower }
    },
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: FRAGMENT
  });
  return new THREE.Mesh(new THREE.SphereGeometry(150, 32, 24), material);
}
