// Efek yang dihitung tiap gambar: pantulan bidang datar dan ambient occlusion.
// Mutu: 2 = laptop (semua efek), 1 = HP (tanpa SSAO, pantulan kecil), 0 = darurat (tanpa pantulan). Turun sendiri kalau tersendat.
import * as THREE from 'three';
import { shared } from './gfx.js';

// Pantulan dan SSAO per frame. Lapisan 1 = benda tembus pandang dan langit, tidak ikut dihitung SSAO.
// hdr = pantulan menyimpan cahaya yang lebih terang dari putih.
export function createEffects(R, hdr) {
  const mirror = new THREE.WebGLRenderTarget(4, 4, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    ...(hdr ? { type: THREE.HalfFloatType } : { colorSpace: THREE.SRGBColorSpace })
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
    depthTexture: depth.depthTexture,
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
    occlude(S, cam, fresh, to) {
      // fresh = false: pakai lagi hitungan sebelumnya. to = gambar yang digelapkan, null berarti layar.
      if (!fresh) {
        pass(blend, to);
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
      pass(blend, to);
    }
  };
}
