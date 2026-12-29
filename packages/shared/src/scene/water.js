// Laut: tiga lapis gelombang noise, pantulan langit, dan kilau matahari yang pecah di atas ombak.
import * as THREE from 'three';
import { shared } from './gfx.js';

const FRAGMENT = `
  varying vec3 vP; varying vec4 vM; uniform sampler2D gfxNoise, gfxMirror; uniform float gfxTime, gfxMirrorOn, shore; uniform vec3 deep, shallow, sky, haze, sun, glint;
  void main() {
    vec2 p = vP.xz; vec4 a = texture2D(gfxNoise, p * vec2(.018, .04) + vec2(.004, .009) * gfxTime), b = texture2D(gfxNoise, p * vec2(.06, .12) + vec2(-.011, .015) * gfxTime), f = texture2D(gfxNoise, p * vec2(.21, .37) + vec2(.02, -.03) * gfxTime);
    float dist = length(vP - cameraPosition), calm = 1.0 / (1.0 + dist * .02);
    vec2 s = (a.rg - .5) * .9 + (b.rg - .5) * .8 + (f.rg - .5) * .7 * calm;
    vec3 V = normalize(cameraPosition - vP), n = normalize(vec3(-s.x * .55, 1.0, -s.y * .75));
    float fr = .03 + .97 * pow(1.0 - max(dot(n, V), 0.0), 4.0);
    vec3 base = mix(deep, shallow, smoothstep(-34.0, 0.0, p.y - shore) * .85 + (a.b - .5) * .35);
    vec3 r = gfxMirrorOn > .5 ? texture2D(gfxMirror, vM.xy / vM.w + s * vec2(.03, .1) * (.35 + calm), 1.0).rgb : sky;
    vec3 c = mix(base, r, clamp(fr, 0.0, .92));
    float spec = max(dot(reflect(-V, n), sun), 0.0);
    c += glint * (pow(spec, 70.0) * .5 + pow(spec, 600.0) * 7.0);
    float lap = smoothstep(-5.5, -.4, p.y - shore) * smoothstep(.5, .68, b.b * .6 + f.b * .4 + smoothstep(-2.5, 0.0, p.y - shore) * .16);
    c = mix(c, vec3(1.0, .88, .74) * .8, lap * .75);
    gl_FragColor = vec4(mix(c, haze, smoothstep(40.0, 135.0, dist) * .55), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function water({
  deep = 0x06323f,
  shallow = 0x2a8f8c,
  sky = 0xd98a55,
  haze = 0xe09a6a,
  glint = 0xffb060,
  sun = [14, 8, -135],
  shore = -19
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      deep: { value: new THREE.Color(deep) },
      shallow: { value: new THREE.Color(shallow) },
      sky: { value: new THREE.Color(sky) },
      haze: { value: new THREE.Color(haze) },
      glint: { value: new THREE.Color(glint) },
      sun: { value: new THREE.Vector3(...sun).normalize() },
      shore: { value: shore }
    },
    vertexShader: `varying vec3 vP; varying vec4 vM; uniform mat4 gfxMirrorMat; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vM = gfxMirrorMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: FRAGMENT
  });
}
