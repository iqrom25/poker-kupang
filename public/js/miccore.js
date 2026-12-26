// Penyaring mic, bekerja per 10 ms pada 48 kHz: RNNoise membuang bising, lalu gerbang menutup mic saat tidak ada yang bicara.
// Suara teman dipakai sebagai acuan: selagi ia terdengar, mic hanya terbuka untuk suara yang jauh lebih keras dari gemanya.
export const FRAME = 480;
const LOOK = 4, HOLD = 22, ECHO = 30; // dalam frame: tunda 40 ms supaya awal kata utuh, tahan 220 ms, gema dianggap masih ada 300 ms
const FLOOR = .005, FAR = .15, NEAR = .5, COUPLE = .4; // batas kekerasan (RMS): mutlak, terhadap suara pemain sendiri, dan terhadap suara teman
const SURE = .6, SURE_NEAR = .85, TARGET = .09, BOOST = 5; // keyakinan bahwa itu suara orang; kekerasan yang dituju dan penguatan terbesar
const rms = a => { let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };

export function loadDenoiser(module) { // module: WebAssembly.Module dari vendor/rnnoise.wasm
  let mem; const { exports: x } = new WebAssembly.Instance(module, { a: { a: () => 0, b: (d, s, n) => { new Uint8Array(mem.buffer).copyWithin(d, s, s + n); } } });
  mem = x.c; x.d(); const st = x.f(0), p = x.g(FRAME * 4); // nama ekspor hasil kompilasinya: d mulai, f rnnoise_create, g malloc, j rnnoise_process_frame
  return f => { const h = new Float32Array(mem.buffer, p, FRAME); for (let i = 0; i < FRAME; i++) h[i] = f[i] * 32768; const v = x.j(st, p, p); for (let i = 0; i < FRAME; i++) f[i] = h[i] / 32768; return v; };
}
export function createGate(denoise) {
  const line = Array.from({ length: LOOK }, () => new Float32Array(FRAME)); let at = 0, gain = 0, hold = 0, run = 0, far = [], open = false;
  let own = .05, boost = 1; // kekerasan suara pemain ini, dipelajari selama ia bicara; boost bekerja sesudah gerbang supaya gema dan bising tidak ikut dikuatkan
  return {
    get open() { return open; },
    frame(mic, ref) { // mic diganti hasilnya; ref = suara teman yang sedang diputar
      far.push(rms(ref)); if (far.length > ECHO) far.shift();
      const v = denoise(mic), level = rms(mic), echo = Math.max(...far), busy = echo > .003;
      const talk = busy ? v > SURE_NEAR && level > Math.max(FLOOR, own * NEAR, echo * COUPLE) : v > SURE && level > Math.max(FLOOR, own * FAR);
      run = talk ? run + 1 : 0; if (run >= (busy ? 4 : 2) || open && talk) hold = busy ? 12 : HOLD; else if (hold) hold--;
      open = hold > 0;
      if (open && talk && !busy) own += (level - own) * (level > own ? .05 : .01); else if (!busy && v > SURE) own = Math.max(.01, own * .9985); // pemain menjauh dari mic
      boost += (Math.min(BOOST, Math.max(1, TARGET / own)) - boost) * .02;
      const out = line[at], goal = open ? 1 : 0, step = goal > gain ? 1 / 240 : 1 / 1920;
      line[at] = mic.slice(); at = (at + 1) % LOOK;
      for (let i = 0; i < FRAME; i++) { gain = goal > gain ? Math.min(goal, gain + step) : Math.max(goal, gain - step); const x = out[i] * gain * boost; mic[i] = Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .3 * Math.tanh((Math.abs(x) - .7) / .3)); }
    }
  };
}
