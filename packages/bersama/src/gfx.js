// Efek grafis: noise prosedural, normal map, ambient occlusion, bayangan lembut, dan pantulan bidang datar.
// Mutu: 2 = laptop (semua efek), 1 = HP (tanpa SSAO, pantulan kecil), 0 = darurat (tanpa pantulan). Turun sendiri kalau tersendat.
import * as THREE from 'three';

const N = 256;
let noise = null;
// Tekstur noise yang bisa disambung: RG = kemiringan, B = tinggi (fBm), A = bintik halus. Disimpan di memori biasa, jadi aman kalau memori GPU dibuang.
export function noiseTexture() {
  if (noise) {
    return noise;
  }
  const h = new Float32Array(N * N);
  const at = (x, y, f, o) => {
    const s = Math.sin((x % f) * 127.1 + (y % f) * 311.7 + o * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const fade = (t) => t * t * (3 - 2 * t);
  let lo = 9;
  let hi = -9;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (let o = 0, f = 4, a = 0.5; o < 5; o++, f *= 2, a *= 0.5) {
        const u = (x / N) * f;
        const w = (y / N) * f;
        const i = Math.floor(u);
        const j = Math.floor(w);
        const p = fade(u - i);
        const q = fade(w - j);
        v +=
          a *
          ((at(i, j, f, o) * (1 - p) + at(i + 1, j, f, o) * p) * (1 - q) +
            (at(i, j + 1, f, o) * (1 - p) + at(i + 1, j + 1, f, o) * p) * q);
      }
      h[y * N + x] = v;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  const d = new Uint8Array(N * N * 4);
  const H = (x, y) => (h[(y & (N - 1)) * N + (x & (N - 1))] - lo) / (hi - lo);
  const b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      d[i] = b(0.5 + (H(x + 1, y) - H(x - 1, y)) * 3);
      d[i + 1] = b(0.5 + (H(x, y + 1) - H(x, y - 1)) * 3);
      d[i + 2] = b(H(x, y));
      d[i + 3] = b(at(x, y, N, 9));
    }
  }
  noise = new THREE.DataTexture(d, N, N);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;
  return noise;
}

// Nilai bersama untuk semua bahan.
export const shared = {
  gfxNoise: {
    get value() {
      return noiseTexture();
    }
  },
  gfxTime: { value: 0 },
  gfxMirror: { value: null },
  gfxMirrorMat: { value: new THREE.Matrix4() },
  gfxMirrorOn: { value: 0 }
};

// Menambah noise dan pantulan ke bahan yang sudah ada tanpa mengganti gayanya.
// scale = kerapatan tiap sumbu, bump = kuat tonjolan, tint = variasi warna, own = pola ikut benda (untuk tokoh), mirror = kuat pantulan, clouds = [warna, kuat].
export function surface(
  m,
  {
    scale = [0.35, 0.35, 0.35],
    bump = 0.2,
    tint = 0.08,
    own = false,
    mirror = 0,
    blur = 2,
    clouds = null
  } = {}
) {
  // Angkanya dikirim sebagai uniform, jadi semua bahan memakai program GPU yang sama. Merakit program baru itu lambat sekali di HP.
  const key = ['gfx', own, !!mirror, !!clouds].join();
  const mine = {
    gfxScale: { value: new THREE.Vector3(...scale) },
    gfxFx: { value: new THREE.Vector4(bump * 2, tint * 2, mirror, blur) },
    gfxCloud: {
      value: new THREE.Vector4(
        ...(clouds ? new THREE.Color(clouds[0]).toArray() : [0, 0, 0]),
        clouds?.[1] ?? 0
      )
    }
  };
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, mine);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vGfxP; varying vec3 vGfxN; varying vec4 vGfxM; uniform mat4 gfxMirrorMat;'
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 gfxW = modelMatrix * vec4(transformed, 1.0); vGfxM = gfxMirrorMat * gfxW;
        ${own ? 'vGfxP = position; vGfxN = normal;' : 'vGfxP = gfxW.xyz; vGfxN = mat3(modelMatrix) * normal;'}`
      );
    let fs = s.fragmentShader.replace(
      '#include <common>',
      `#include <common>
      varying vec3 vGfxP; varying vec3 vGfxN; varying vec4 vGfxM; uniform sampler2D gfxNoise; uniform sampler2D gfxMirror; uniform float gfxTime; uniform float gfxMirrorOn; uniform vec3 gfxScale; uniform vec4 gfxFx, gfxCloud; // gfxFx = tonjolan, variasi warna, pantulan, kabur
      ${own ? 'uniform mat3 normalMatrix;' : ''}
      vec3 gfxSlope; float gfxH;
      void gfxSample() {
        vec3 p = vGfxP * gfxScale, a = abs(vGfxN);
        ${
          own
            ? `a = a * a; a /= a.x + a.y + a.z; vec4 X = texture2D(gfxNoise, p.zy), Y = texture2D(gfxNoise, p.xz), Z = texture2D(gfxNoise, p.xy);
          gfxH = X.b * a.x + Y.b * a.y + Z.b * a.z; gfxSlope = vec3(0.0, X.g - .5, X.r - .5) * a.x + vec3(Y.r - .5, 0.0, Y.g - .5) * a.y + vec3(Z.r - .5, Z.g - .5, 0.0) * a.z;`
            : `int k = a.y > a.x && a.y > a.z ? 1 : a.x > a.z ? 0 : 2; vec2 q = k == 1 ? p.xz : k == 0 ? p.zy : p.xy;
          vec4 t = texture2D(gfxNoise, q), u = texture2D(gfxNoise, q * 3.7 + .31); vec2 g = t.rg + u.rg * .6 - .8; gfxH = t.b * .65 + u.b * .35;
          gfxSlope = k == 1 ? vec3(g.x, 0.0, g.y) : k == 0 ? vec3(0.0, g.y, g.x) : vec3(g, 0.0);`
        }
      }`
    );
    if (clouds) {
      fs = fs.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 dir = normalize(vGfxP); vec2 cu = dir.xz / (max(dir.y, 0.0) + .22) * .11; float ch = texture2D(gfxNoise, cu + gfxTime * .0012).b * .62 + texture2D(gfxNoise, cu * 2.9 - gfxTime * .002).b * .38;
      diffuseColor.rgb = mix(diffuseColor.rgb, gfxCloud.rgb, smoothstep(.5, .74, ch) * smoothstep(.01, .16, dir.y) * gfxCloud.a);`
      );
    } else {
      fs = fs
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\ngfxSample(); diffuseColor.rgb *= 1.0 + (gfxH - .5) * gfxFx.y;`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>\nnormal = normalize(normal - ${own ? 'normalMatrix' : 'mat3(viewMatrix)'} * gfxSlope * gfxFx.x${own ? ' * faceDirection' : ''});`
        );
    }
    if (mirror) {
      fs = fs.replace(
        '#include <opaque_fragment>',
        `if (gfxMirrorOn > .5) {
        vec2 mu = vGfxM.xy / vGfxM.w + gfxSlope.xz * .009; float fr = 1.0 - clamp(dot(normalize(vViewPosition), nonPerturbedNormal), 0.0, 1.0);
        outgoingLight = mix(outgoingLight, texture2D(gfxMirror, mu, gfxFx.w).rgb, gfxFx.z * (.3 + .7 * fr * fr) * (.85 + .3 * gfxH));
      }\n#include <opaque_fragment>`
      );
    }
    s.fragmentShader = fs;
  };
  return m;
}

// Normal map dari gambar kanvas: bagian gelap (sela papan, nat ubin) jadi cekung.
export function relief(m, strength = 1, size = 256) {
  const src = m.map.image;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = Math.max(32, Math.round((size * src.height) / src.width));
  const w = c.width;
  const h = c.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data;
  const d = new Uint8Array(w * h * 4);
  const L = (i, j) => {
    const k = (((j + h) % h) * w + ((i + w) % w)) * 4;
    return (p[k] * 0.3 + p[k + 1] * 0.59 + p[k + 2] * 0.11) / 255;
  };
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      // baris dibalik: kanvas mulai dari atas, tekstur dari bawah
      const gx = (L(i + 1, j) - L(i - 1, j)) * strength * 2;
      const gy = (L(i, j - 1) - L(i, j + 1)) * strength * 2;
      const l = Math.hypot(gx, gy, 1);
      const k = ((h - 1 - j) * w + i) * 4;
      d[k] = ((-gx / l) * 0.5 + 0.5) * 255;
      d[k + 1] = ((-gy / l) * 0.5 + 0.5) * 255;
      d[k + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      d[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, w, h);
  t.wrapS = m.map.wrapS;
  t.wrapT = m.map.wrapT;
  t.repeat.copy(m.map.repeat);
  t.center.copy(m.map.center);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 2;
  t.needsUpdate = true;
  m.normalMap = t;
  return m;
}

// Laut: dua lapis gelombang noise, pantulan, dan kilau matahari.
export function water({
  deep = 0x0a6f80,
  shallow = 0x2fb0ae,
  sky = 0xffb070,
  sun = [14, 8, -135],
  shore = -19
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      deep: { value: new THREE.Color(deep) },
      shallow: { value: new THREE.Color(shallow) },
      sky: { value: new THREE.Color(sky) },
      sun: { value: new THREE.Vector3(...sun).normalize() },
      shore: { value: shore }
    },
    vertexShader: `varying vec3 vP; varying vec4 vM; uniform mat4 gfxMirrorMat; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vM = gfxMirrorMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP; varying vec4 vM; uniform sampler2D gfxNoise, gfxMirror; uniform float gfxTime, gfxMirrorOn, shore; uniform vec3 deep, shallow, sky, sun;
      void main() {
        vec2 p = vP.xz; vec4 a = texture2D(gfxNoise, p * vec2(.035, .06) + vec2(.006, .011) * gfxTime), b = texture2D(gfxNoise, p * vec2(.09, .17) + vec2(-.012, .017) * gfxTime);
        vec2 s = a.rg + b.rg * .7 - .85; float dist = length(vP - cameraPosition), calm = 1.0 / (1.0 + dist * .012);
        vec3 V = normalize(cameraPosition - vP), n = normalize(vec3(-s.x * .9 * calm, 1.0, -s.y * .9 * calm)); float fr = pow(1.0 - max(dot(n, V), 0.0), 2.5);
        vec3 base = mix(deep, shallow, smoothstep(-70.0, 0.0, p.y - shore) * .75 + (a.b - .5) * .7);
        vec3 r = gfxMirrorOn > .5 ? texture2D(gfxMirror, vM.xy / vM.w + s * vec2(.035, .09) * calm, .5).rgb : sky;
        vec3 c = mix(base, r, clamp(.06 + fr * .8, 0.0, .8) * mix(.28, 1.0, smoothstep(.44, .6, a.b * .5 + b.b * .5))); // pantulan mengisi punggung ombak, lembahnya tetap toska
        c += vec3(1.0, .72, .38) * pow(max(dot(reflect(-V, n), sun), 0.0), 90.0) * 1.1;
        c = mix(c, vec3(1.0, .86, .62), smoothstep(.64, .7, a.b * .45 + b.b * .55) * .22);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  });
}

// Bayangan lembut: makin jauh penghalang dari bidang, makin kabur tepinya (contact hardening). Radius > 1.5 menandai mutu tinggi.
{
  const k = 'shadowmap_pars_fragment';
  const s = THREE.ShaderChunk[k];
  const a = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  const b = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a);
  if (a > 0 && b > a) {
    THREE.ShaderChunk[k] =
      s.slice(0, a) +
      `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      if (shadowRadius < .9) shadow = texture2DCompare(shadowMap, shadowCoord.xy, shadowCoord.z); // untuk gambar pantulan
      else {
      bool fine = shadowRadius > 1.5; int taps = fine ? 11 : 8; float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), texel = 1.0 / shadowMapSize.x, wide = 1.6 * texel;
      float gap = 0.0, hits = 0.0;
      const int probes = 5;
      for (int i = 0; i < probes; i++) { float r = sqrt((float(i) + .5) / float(probes)) * .022, t = float(i) * 2.39996 + turn; float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + r * vec2(cos(t), sin(t)))); if (z < shadowCoord.z) { gap += shadowCoord.z - z; hits += 1.0; } }
      if (hits > float(probes) - .5 && gap / hits < .02) shadow = 0.0; // sepenuhnya gelap atau terang: tidak perlu dihaluskan
      else if (hits > 0.0) {
      wide = clamp(gap / hits * .34, wide, .02); shadow = 0.0;
      for (int i = 0; i < 11; i++) { if (i >= taps) break; float r = sqrt((float(i) + .5) / float(taps)) * wide, t = float(i) * 2.39996 + turn; shadow += texture2DCompare(shadowMap, shadowCoord.xy + r * vec2(cos(t), sin(t)), shadowCoord.z); }
      shadow /= float(taps); } }
    ` +
      s.slice(b);
  }
}

// Noda gelap lembut di titik sentuh benda dengan lantai: ambient occlusion yang murah, dipakai di semua mutu.
let blobTex = null;
export function contact(size, dark = 0.5) {
  if (!blobTex) {
    const d = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 4096; i++) {
      const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 31.5;
      const k = Math.max(0, 1 - r);
      d[i * 4 + 3] = 255 * k * k * (3 - 2 * k);
    }
    blobTex = new THREE.DataTexture(d, 64, 64);
    blobTex.magFilter = blobTex.minFilter = THREE.LinearFilter;
    blobTex.needsUpdate = true;
  }
  const o = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: blobTex,
      color: 0x2a1210,
      transparent: true,
      opacity: dark,
      depthWrite: false
    })
  );
  o.rotation.x = -Math.PI / 2;
  o.layers.set(1);
  return o;
}

// Pantulan dan SSAO per frame. Lapisan 1 = benda tembus pandang dan langit, tidak ikut dihitung SSAO.
export function createEffects(R) {
  const mirror = new THREE.WebGLRenderTarget(4, 4, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    colorSpace: THREE.SRGBColorSpace
  });
  const mcam = new THREE.PerspectiveCamera();
  mcam.layers.enable(1);
  const depth = new THREE.WebGLRenderTarget(4, 4, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
  });
  const [ao, soft] = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(4, 4, {
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter
      })
  );
  shared.gfxMirror.value = mirror.texture;
  const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  const stage = new THREE.Scene();
  const flat = new THREE.Camera();
  quad.frustumCulled = false;
  stage.add(quad);
  const vert =
    'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const opts = { depthTest: false, depthWrite: false };
  const calc = new THREE.ShaderMaterial({
    ...opts,
    vertexShader: vert,
    uniforms: {
      D: { value: depth.depthTexture },
      P: { value: new THREE.Matrix4() },
      I: { value: new THREE.Matrix4() },
      px: { value: new THREE.Vector2() }
    },
    fragmentShader: `varying vec2 vUv; uniform sampler2D D; uniform mat4 P, I; uniform vec2 px;
    vec3 at(vec2 u) { vec4 v = I * vec4(vec3(u, texture2D(D, u).r) * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
    void main() {
      vec3 c = at(vUv); if (c.z < -70.0) { gl_FragColor = vec4(1.0); return; }
      vec3 l = c - at(vUv - vec2(px.x, 0.0)), r = at(vUv + vec2(px.x, 0.0)) - c, d = c - at(vUv - vec2(0.0, px.y)), u = at(vUv + vec2(0.0, px.y)) - c;
      vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u)); float turn = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))), sum = 0.0;
      const float RAD = 1.1; float spread = min(RAD * P[1][1] * .5 / -c.z, .12);
      for (int i = 0; i < 10; i++) { float k = (float(i) + .5) / 10.0, t = float(i) * 2.39996 + turn; vec3 v = at(vUv + vec2(cos(t) * px.x / px.y, sin(t)) * k * spread) - c; float e = length(v); sum += max(0.0, dot(v, n) / (e + .02) - .12) * smoothstep(RAD * 1.4, RAD * .2, e); }
      gl_FragColor = vec4(vec3(clamp(1.0 - sum / 10.0 * 2.3, 0.0, 1.0)), 1.0);
    }`
  });
  const edge = `varying vec2 vUv; uniform sampler2D D, A; uniform vec2 px, nf; float z(vec2 u) { return nf.x * nf.y / (nf.y - texture2D(D, u).r * (nf.y - nf.x)); }`;
  const nf = { value: new THREE.Vector2() };
  // haluskan di resolusi kecil (disimpan), lalu tempel ke layar dengan 4 contoh saja; keduanya tidak melewati tepi benda
  const blur = new THREE.ShaderMaterial({
    ...opts,
    vertexShader: vert,
    uniforms: { D: calc.uniforms.D, A: { value: ao.texture }, px: calc.uniforms.px, nf },
    fragmentShader: `${edge}
    void main() { float c = z(vUv), s = 0.0, w = 0.0; for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 u = vUv + vec2(i, j) * px; float k = exp(-abs(z(u) - c) * 6.0) + .0001; s += texture2D(A, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`
  });
  const blend = new THREE.ShaderMaterial({
    ...opts,
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    vertexShader: vert,
    uniforms: { D: calc.uniforms.D, A: { value: soft.texture }, px: calc.uniforms.px, nf },
    fragmentShader: `${edge}
    void main() { float c = z(vUv), s = 0.0, w = 0.0; vec2 g = floor(vUv / px - .5), f = vUv / px - .5 - g; for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec2 o = vec2(i, j), u = (g + o + .5) * px, b = mix(1.0 - f, f, o); float k = b.x * b.y * exp(-abs(z(u) - c) * 6.0) + .0001; s += texture2D(A, u).r * k; w += k; } gl_FragColor = vec4(mix(vec3(.3, .2, .22), vec3(1.0), s / w), 1.0); }`
  });
  const pass = (m, to) => {
    quad.material = m;
    R.setRenderTarget(to);
    R.render(stage, flat);
  };
  const mirrored = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const up = new THREE.Vector3(0, 1, 0);
  const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return {
    size(w, h, ratio, level) {
      const s = level > 1 ? Math.min(1, 760 / w) : Math.min(0.75, 360 / Math.max(w, h));
      mirror.setSize(Math.max(4, (w * s) | 0), Math.max(4, (h * s) | 0));
      const k = level > 1 ? 0.62 : 0;
      const a = Math.max(4, (w * k) | 0);
      const b = Math.max(4, (h * k) | 0);
      depth.setSize(a, b);
      ao.setSize(a, b);
      soft.setSize(a, b);
      calc.uniforms.px.value.set(1 / a, 1 / b);
    },
    reflect(S, cam, y, hide) {
      // S dilihat dari kamera yang dicerminkan pada bidang datar setinggi y
      if (cam.position.y <= y) {
        return;
      }
      cam.updateMatrixWorld();
      mcam.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z);
      aim.set(0, 0, -1).applyQuaternion(cam.quaternion).add(cam.position);
      aim.y = 2 * y - aim.y;
      mcam.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
      mcam.up.y *= -1;
      mcam.lookAt(aim);
      mcam.updateMatrixWorld();
      mcam.projectionMatrix.copy(cam.projectionMatrix);
      shared.gfxMirrorMat.value
        .copy(BIAS)
        .multiply(mcam.projectionMatrix)
        .multiply(mcam.matrixWorldInverse);
      plane
        .setFromNormalAndCoplanarPoint(up, mirrored.set(0, y, 0))
        .applyMatrix4(mcam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); // potong semua yang di bawah bidang
      const e = mcam.projectionMatrix.elements;
      q.set(
        (Math.sign(clip.x) + e[8]) / e[0],
        (Math.sign(clip.y) + e[9]) / e[5],
        -1,
        (1 + e[10]) / e[14]
      );
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x;
      e[6] = clip.y;
      e[10] = clip.z + 1 - 0.003;
      e[14] = clip.w;
      mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
      const was = hide.visible;
      const on = shared.gfxMirrorOn.value;
      hide.visible = false;
      shared.gfxMirrorOn.value = 0;
      shared.gfxMirror.value = null; // tidak boleh membaca gambar yang sedang ditulis
      R.setRenderTarget(mirror);
      R.clear();
      R.render(S, mcam);
      R.setRenderTarget(null);
      hide.visible = was;
      shared.gfxMirrorOn.value = on;
      shared.gfxMirror.value = mirror.texture;
    },
    occlude(S, cam, fresh) {
      // fresh = false: pakai lagi hitungan sebelumnya
      if (!fresh) {
        pass(blend, null);
        return;
      }
      const mask = cam.layers.mask;
      const auto = R.shadowMap.autoUpdate;
      cam.layers.set(0);
      S.overrideMaterial = plain;
      R.shadowMap.autoUpdate = false;
      R.setRenderTarget(depth);
      R.clear();
      R.render(S, cam);
      S.overrideMaterial = null;
      cam.layers.mask = mask;
      R.shadowMap.autoUpdate = auto;
      calc.uniforms.P.value.copy(cam.projectionMatrix);
      calc.uniforms.I.value.copy(cam.projectionMatrixInverse);
      nf.value.set(cam.near, cam.far);
      pass(calc, ao);
      pass(blur, soft);
      pass(blend, null);
    }
  };
}
