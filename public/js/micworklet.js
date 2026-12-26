// Menjalankan penyaring mic di jalur audio. Masukan 0 = mic, masukan 1 = suara teman yang sedang diputar.
import { FRAME, loadDenoiser, createGate } from './miccore.js';
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super(); this.gate = createGate(loadDenoiser(new WebAssembly.Module(processorOptions.wasm)));
    this.mic = new Float32Array(FRAME); this.far = new Float32Array(FRAME); this.out = new Float32Array(FRAME); this.at = 0; this.open = false;
    this.port.onmessage = () => { this.done = true; }; this.port.postMessage('siap');
  }
  process([mic, far], [out]) {
    const m = mic[0], f = far[0], o = out[0], n = o.length;
    for (let i = 0; i < n; i++) {
      o[i] = this.out[this.at]; this.mic[this.at] = m ? m[i] : 0; this.far[this.at] = f ? f[i] : 0;
      if (++this.at === FRAME) { this.gate.frame(this.mic, this.far); this.out.set(this.mic); this.at = 0; if (this.open !== this.gate.open) this.port.postMessage(this.open = this.gate.open); }
    }
    for (let c = 1; c < out.length; c++) out[c].set(o);
    return !this.done;
  }
});
