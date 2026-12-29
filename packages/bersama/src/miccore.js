// Penyaring mic, bekerja per 10 ms pada 48 kHz: RNNoise membuang bising, lalu gerbang menutup mic saat tidak ada yang bicara.
// Suara teman dipakai sebagai acuan: selagi ia terdengar, mic hanya terbuka untuk suara yang jauh lebih keras dari gemanya.
export const FRAME = 480;
// dalam frame: tunda 40 ms supaya awal kata utuh, tahan 220 ms, gema dianggap masih ada 300 ms
const LOOK = 4;
const HOLD = 22;
const ECHO = 30;
// batas kekerasan (RMS): mutlak, terhadap suara pemain sendiri, dan terhadap gema yang terukur
const FLOOR = 0.0006;
const FAR = 0.12;
const NEAR = 0.3;
const MARGIN = 2.4;
// desis dan kipas kerasnya rata, suara orang naik turun: harus menonjol dari bagian tersenyap 3 detik terakhir
const RISE = 1.7;
const SPAN = 50;
const SPANS = 6;
// keyakinan bahwa itu suara orang; kekerasan yang dituju dan penguatan terbesar
const SURE = 0.6;
const SURE_NEAR = 0.85;
const TARGET = 0.09;
const BOOST = 16;
const rms = (a) => {
  let s = 0;
  for (const x of a) {
    s += x * x;
  }
  return Math.sqrt(s / a.length);
};

export function loadDenoiser(module) {
  // module: WebAssembly.Module dari vendor/rnnoise.wasm
  // eslint-disable-next-line prefer-const -- dipakai oleh fungsi impor di bawah sebelum modulnya jadi
  let mem;
  const { exports: x } = new WebAssembly.Instance(module, {
    a: {
      a: () => 0,
      b: (d, s, n) => {
        new Uint8Array(mem.buffer).copyWithin(d, s, s + n);
      }
    }
  });
  mem = x.c;
  x.d();
  const st = x.f(0);
  const p = x.g(FRAME * 4); // nama ekspor hasil kompilasinya: d mulai, f rnnoise_create, g malloc, j rnnoise_process_frame
  return (f, up = 1) => {
    // up: mic pelan dikuatkan dulu supaya pendeteksi suaranya bekerja
    const h = new Float32Array(mem.buffer, p, FRAME);
    for (let i = 0; i < FRAME; i++) {
      h[i] = f[i] * 32768 * up;
    }
    const v = x.j(st, p, p);
    for (let i = 0; i < FRAME; i++) {
      f[i] = h[i] / 32768 / up;
    }
    return v;
  };
}
export function createGate(denoise) {
  const line = Array.from({ length: LOOK }, () => new Float32Array(FRAME));
  let at = 0;
  let gain = 0;
  let hold = 0;
  let run = 0;
  const far = [];
  let open = false;
  const low = [Infinity];
  let n = 0; // lantai bising: kerasnya bagian tersenyap tiap setengah detik
  // kekerasan suara pemain ini, dipelajari selama ia bicara; boost bekerja sesudah gerbang supaya gema dan bising tidak ikut dikuatkan
  let own = 0.02;
  let boost = 2;
  let leak = Math.log(0.24); // seberapa besar suara teman masuk lagi ke mic (log rasio, persentil 90). Dengan headset hampir nol, dengan speaker HP besar
  return {
    force: false, // true selama tombol mic ditahan: gerbang selalu terbuka
    get open() {
      return open;
    },
    frame(mic, ref) {
      // mic diganti hasilnya; ref = suara teman yang sedang diputar
      far.push(rms(ref));
      if (far.length > ECHO) {
        far.shift();
      }
      const raw = rms(mic);
      const floor = Math.min(...low, raw);
      const v = denoise(mic, Math.min(8, Math.max(1, 0.05 / own)));
      const level = rms(mic);
      const echo = Math.max(...far);
      const busy = echo > 0.003;
      low[0] = Math.min(low[0], raw);
      if (++n % SPAN === 0) {
        low.unshift(Infinity);
        low.length = Math.min(low.length, SPANS);
      }
      const est = echo * Math.exp(leak);
      const ease = open ? 0.7 : 1; // sekali terbuka, suku kata yang lebih pelan ikut lolos
      const talk =
        raw > floor * (open ? 1.2 : RISE) &&
        (busy
          ? v > SURE_NEAR * (open ? 0.7 : 1) &&
            level > Math.max(FLOOR, own * NEAR, est * MARGIN) * ease
          : v > SURE && level > Math.max(FLOOR, own * FAR));
      run = talk ? run + 1 : 0;
      if (run >= (busy ? 4 : 2) || (open && talk)) {
        hold = busy ? 12 : HOLD;
      } else if (hold) {
        hold--;
      }
      open = hold > 0 || this.force;
      if (busy && far.at(-1) > echo * 0.3) {
        leak = Math.min(
          Math.log(0.35),
          Math.max(
            Math.log(0.01),
            leak + (level > est ? (open ? 0.002 : 0.012) : level < est * 0.25 ? -0.008 : -0.0012)
          )
        );
      }
      // pemain menjauh dari mic
      if (open && talk && !busy) {
        own += (level - own) * (level > own ? 0.05 : 0.02);
      } else if (open && talk && level > own) {
        own += (level - own) * 0.02;
      } else if (!busy && v > SURE && raw > floor * RISE) {
        own = Math.max(0.001, own * 0.9985);
      }
      boost += (Math.min(BOOST, Math.max(1, TARGET / own)) - boost) * 0.03;
      const out = line[at];
      const goal = open ? 1 : 0;
      const step = goal > gain ? 1 / 240 : 1 / 1920;
      line[at] = mic.slice();
      at = (at + 1) % LOOK;
      for (let i = 0; i < FRAME; i++) {
        gain = goal > gain ? Math.min(goal, gain + step) : Math.max(goal, gain - step);
        const x = out[i] * gain * boost;
        mic[i] =
          Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.3 * Math.tanh((Math.abs(x) - 0.7) / 0.3));
      }
    }
  };
}
