// Sentuhan akhir seperti kamera film: gambar HDR, pendar di bagian terang, latar jauh sedikit buram, warna senja, dan butiran halus.
import * as THREE from 'three';

const VERTEX =
  'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 5; // berapa kali gambar diperkecil untuk pendar

// Mengecilkan gambar setengah ukuran. Nilai yang sangat terang dibatasi supaya kilau kecil tidak berkedip.
const SHRINK = `varying vec2 vUv; uniform sampler2D image; uniform vec2 px;
  vec3 at(vec2 o) { return min(texture2D(image, vUv + o * px).rgb, vec3(24.0)); }
  void main() { gl_FragColor = vec4(at(vec2(0.0)) * .25 + (at(vec2(-1.0)) + at(vec2(1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, -1.0))) * .1875, 1.0); }`;
const SPREAD = `varying vec2 vUv; uniform sampler2D image; uniform vec2 px;
  void main() { vec3 s = vec3(0.0); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { float k = (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); s += texture2D(image, vUv + vec2(i, j) * px).rgb * k; } gl_FragColor = vec4(s / 16.0, .5); }`;
const FINISH = `varying vec2 vUv; uniform sampler2D image, soft, glow, depth; uniform vec2 nf; uniform float focus, time;
  void main() {
    vec3 c = texture2D(image, vUv).rgb;
    if (focus > 0.0) { float z = nf.x * nf.y / (nf.y - texture2D(depth, vUv).r * (nf.y - nf.x)); c = mix(c, texture2D(soft, vUv).rgb, smoothstep(focus, focus * 3.2, z) * .85); }
    c = mix(c, texture2D(glow, vUv).rgb, .085);
    vec2 q = vUv - .5; c *= 1.0 - dot(q, q) * .5;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    float l = dot(gl_FragColor.rgb, vec3(.3, .59, .11));
    gl_FragColor.rgb = mix(vec3(l), gl_FragColor.rgb, .94) * mix(vec3(.93, .99, 1.1), vec3(1.03, 1.0, .95), smoothstep(.0, .45, l));
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .006 * (1.0 - l);
    #include <colorspace_fragment>
  }`;

const pass = (fragmentShader, uniforms, extra) =>
  new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra
  });
const halfFloat = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });

export function createGrade(renderer, depthTexture) {
  const targets = {}; // satu gambar HDR untuk tiap jumlah contoh MSAA
  const chain = Array.from({ length: LEVELS }, () => halfFloat({ depthBuffer: false }));
  const image = { value: null };
  const px = { value: new THREE.Vector2() };
  const shrink = pass(SHRINK, { image, px });
  const spread = pass(
    SPREAD,
    { image, px },
    { transparent: true, blending: THREE.NormalBlending, toneMapped: false }
  );
  const finish = pass(FINISH, {
    image: { value: null },
    soft: { value: chain[1].texture },
    glow: { value: chain[0].texture },
    depth: { value: depthTexture },
    nf: { value: new THREE.Vector2() },
    focus: { value: 0 },
    time: { value: 0 }
  });
  // Salinan buram untuk latar jauh, diambil sebelum pendarnya dijumlahkan.
  const soft = halfFloat({ depthBuffer: false });
  finish.uniforms.soft.value = soft.texture;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const flat = new THREE.Scene();
  const camera = new THREE.Camera();
  quad.frustumCulled = false;
  flat.add(quad);
  let target = null;

  function run(material, from, to) {
    quad.material = material;
    if (from) {
      image.value = from.texture;
      px.value.set(1 / from.width, 1 / from.height);
    }
    renderer.setRenderTarget(to);
    renderer.render(flat, camera);
  }
  return {
    target: () => target,
    size(width, height, ratio, samples) {
      const w = Math.max(4, Math.floor(width * ratio));
      const h = Math.max(4, Math.floor(height * ratio));
      if (!targets[samples]) {
        Object.values(targets).forEach((t) => t.dispose());
        targets[samples] = halfFloat({ samples });
      }
      target = targets[samples];
      target.setSize(w, h);
      chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      soft.setSize(chain[1].width, chain[1].height);
    },
    // Menggabungkan gambar HDR ke layar. focus = jarak mulai buram, 0 berarti semuanya tajam.
    finish(lens, focus) {
      let from = target;
      for (const to of chain) {
        run(shrink, from, to);
        from = to;
      }
      if (focus) {
        run(shrink, chain[1], soft);
      }
      for (let i = LEVELS - 1; i > 0; i--) {
        run(spread, chain[i], chain[i - 1]);
      }
      const u = finish.uniforms;
      u.image.value = target.texture;
      u.nf.value.set(lens.near, lens.far);
      u.focus.value = focus;
      u.time.value = (u.time.value + 1.7) % 61;
      run(finish, null, null);
    }
  };
}
