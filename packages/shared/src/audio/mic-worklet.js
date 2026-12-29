// Menjalankan penyaring mic di jalur audio. Masukan 0 = mic, masukan 1 = suara teman yang sedang diputar.
import { FRAME, loadDenoiser, createGate } from './mic-core.js';
registerProcessor(
  'mic',
  class extends AudioWorkletProcessor {
    constructor({ processorOptions }) {
      super();
      this.gate = createGate(loadDenoiser(new WebAssembly.Module(processorOptions.wasm)));
      this.mic = new Float32Array(FRAME);
      this.far = new Float32Array(FRAME);
      this.out = new Float32Array(FRAME);
      this.at = 0;
      this.peak = 0;
      this.n = 0;
      this.port.onmessage = (e) => {
        if (e.data === 'close') {
          this.done = true;
        } else {
          this.gate.force = e.data;
        }
      };
    }
    process([mic, far], [out]) {
      const m = mic[0];
      const f = far[0];
      const o = out[0];
      const n = o.length;
      for (let i = 0; i < n; i++) {
        o[i] = this.out[this.at];
        this.mic[this.at] = m ? m[i] : 0;
        if (m) {
          this.peak = Math.max(this.peak, Math.abs(m[i]));
        }
        this.far[this.at] = f ? f[i] : 0;
        if (++this.at === FRAME) {
          this.gate.frame(this.mic, this.far);
          this.out.set(this.mic);
          this.at = 0;
          if (++this.n === 10) {
            this.port.postMessage({ open: this.gate.open, peak: this.peak });
            this.n = this.peak = 0;
          }
        }
      }
      for (let c = 1; c < out.length; c++) {
        out[c].set(o);
      }
      return !this.done;
    }
  }
);
