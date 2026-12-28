// Penyaring mic, bekerja per 10 ms pada 48 kHz: RNNoise membuang bising, lalu gerbang menutup mic saat tidak ada yang bicara.
// Suara teman dipakai sebagai acuan: selagi ia terdengar, mic hanya terbuka untuk suara yang jauh lebih keras dari gemanya.
export const FRAME = 480;
const LOOK = 4, HOLD = 22, ECHO = 30; // dalam frame: tunda 40 ms supaya awal kata utuh, tahan 220 ms, gema dianggap masih ada 300 ms
const FLOOR = .0006, FAR = .12, NEAR = .3, MARGIN = 2.4; // batas kekerasan (RMS): mutlak, terhadap suara pemain sendiri, dan terhadap gema yang terukur
const RISE = 1.7, SPAN = 50, SPANS = 6; // desis dan kipas kerasnya rata, suara orang naik turun: harus menonjol dari bagian tersenyap 3 detik terakhir
const SURE = .6, SURE_NEAR = .85, TARGET = .09, BOOST = 16; // keyakinan bahwa itu suara orang; kekerasan yang dituju dan penguatan terbesar
const rms = a => { let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };

export function loadDenoiser(module) { // module: WebAssembly.Module dari vendor/rnnoise.wasm
  let mem; const { exports: x } = new WebAssembly.Instance(module, { a: { a: () => 0, b: (d, s, n) => { new Uint8Array(mem.buffer).copyWithin(d, s, s + n); } } });
  mem = x.c; x.d(); const st = x.f(0), p = x.g(FRAME * 4); // nama ekspor hasil kompilasinya: d mulai, f rnnoise_create, g malloc, j rnnoise_process_frame
  return (f, up = 1) => { // up: mic pelan dikuatkan dulu supaya pendeteksi suaranya bekerja
    const h = new Float32Array(mem.buffer, p, FRAME); for (let i = 0; i < FRAME; i++) h[i] = f[i] * 32768 * up; const v = x.j(st, p, p); for (let i = 0; i < FRAME; i++) f[i] = h[i] / 32768 / up; return v; };
}
export function createGate(denoise) {
  const line = Array.from({ length: LOOK }, () => new Float32Array(FRAME)); let at = 0, gain = 0, hold = 0, run = 0, far = [], open = false;
  const low = [Infinity]; let n = 0; // lantai bising: kerasnya bagian tersenyap tiap setengah detik
  let own = .02, boost = 2; // kekerasan suara pemain ini, dipelajari selama ia bicara; boost bekerja sesudah gerbang supaya gema dan bising tidak ikut dikuatkan
  let leak = Math.log(.24); // seberapa besar suara teman masuk lagi ke mic (log rasio, persentil 90). Dengan headset hampir nol, dengan speaker HP besar
  return {
    force: false, // true selama tombol mic ditahan: gerbang selalu terbuka
    get open() { return open; },
    frame(mic, ref) { // mic diganti hasilnya; ref = suara teman yang sedang diputar
      far.push(rms(ref)); if (far.length > ECHO) far.shift();
      const raw = rms(mic), floor = Math.min(...low, raw), v = denoise(mic, Math.min(8, Math.max(1, .05 / own))), level = rms(mic), echo = Math.max(...far), busy = echo > .003;
      low[0] = Math.min(low[0], raw); if (++n % SPAN === 0) { low.unshift(Infinity); low.length = Math.min(low.length, SPANS); }
      const est = echo * Math.exp(leak), ease = open ? .7 : 1; // sekali terbuka, suku kata yang lebih pelan ikut lolos
      const talk = raw > floor * (open ? 1.2 : RISE) && (busy ? v > SURE_NEAR * (open ? .7 : 1) && level > Math.max(FLOOR, own * NEAR, est * MARGIN) * ease : v > SURE && level > Math.max(FLOOR, own * FAR));
      run = talk ? run + 1 : 0; if (run >= (busy ? 4 : 2) || open && talk) hold = busy ? 12 : HOLD; else if (hold) hold--;
      open = hold > 0 || this.force;
      if (busy && far.at(-1) > echo * .3) leak = Math.min(Math.log(.35), Math.max(Math.log(.01), leak + (level > est ? open ? .002 : .012 : level < est * .25 ? -.008 : -.0012)));
      if (open && talk && !busy) own += (level - own) * (level > own ? .05 : .02); else if (open && talk && level > own) own += (level - own) * .02; else if (!busy && v > SURE && raw > floor * RISE) own = Math.max(.001, own * .9985); // pemain menjauh dari mic
      boost += (Math.min(BOOST, Math.max(1, TARGET / own)) - boost) * .03;
      const out = line[at], goal = open ? 1 : 0, step = goal > gain ? 1 / 240 : 1 / 1920;
      line[at] = mic.slice(); at = (at + 1) % LOOK;
      for (let i = 0; i < FRAME; i++) { gain = goal > gain ? Math.min(goal, gain + step) : Math.max(goal, gain - step); const x = out[i] * gain * boost; mic[i] = Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .3 * Math.tanh((Math.abs(x) - .7) / .3)); }
    }
  };
}
