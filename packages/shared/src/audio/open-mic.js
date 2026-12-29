// Membuka mic dan memasang penyaring bising.
import denoiser from '../../assets/rnnoise.wasm?url';
import worklet from './mic-worklet.js?worker&url'; // dibundel jadi satu file, karena AudioWorklet dimuat terpisah

// Mic yang sudah disaring: { track, hear(stream), close() }. hear memberi acuan suara teman supaya gemanya dikenali.
// penguat otomatis browser ikut mengeraskan gema, jadi diganti penguat di mic-core.js
const CAPTURE = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false, channelCount: 1 }
};
export async function openMic(onTalk, device) {
  let ctx = null;
  // dibuat selagi ada ketukan
  try {
    ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    ctx.resume().catch(() => {});
  } catch {
    /* tanpa penyaring */
  }
  let raw;
  try {
    raw = await navigator.mediaDevices.getUserMedia({
      audio: { ...CAPTURE.audio, ...(device && { deviceId: { ideal: device } }) }
    });
  } catch (e) {
    ctx?.close();
    throw e;
  }
  const plain = {
    track: raw.getAudioTracks()[0],
    raw,
    force() {},
    hear: () => () => {},
    close() {
      raw.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
    }
  };
  const unfiltered = async () => {
    await plain.track.applyConstraints({ ...CAPTURE.audio, autoGainControl: true }).catch(() => {});
    return plain;
  };
  if (!ctx?.audioWorklet) {
    return unfiltered();
  }
  try {
    const [wasm] = await Promise.all([
      fetch(denoiser).then((r) => {
        if (!r.ok) {
          throw Error('rnnoise ' + r.status);
        }
        return r.arrayBuffer();
      }),
      ctx.audioWorklet.addModule(worklet)
    ]);
    const node = new AudioWorkletNode(ctx, 'mic', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
      processorOptions: { wasm }
    });
    const low = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 90 });
    const dest = new MediaStreamAudioDestinationNode(ctx, { channelCount: 1 });
    ctx.createMediaStreamSource(raw).connect(low).connect(node, 0, 0);
    node.connect(dest);
    // kabar pertama berarti audionya benar-benar mengalir
    await new Promise((ok, no) => {
      node.port.onmessage = ok;
      node.onprocessorerror = no;
      setTimeout(no, 3000, Error('penyaring mic tidak berjalan'));
    });
    node.port.onmessage = (e) => onTalk(e.data);
    const wake = () =>
      ctx.state !== 'running' && ctx.state !== 'closed' && ctx.resume().catch(() => {});
    ctx.onstatechange = wake;
    addEventListener('pointerdown', wake); // misalnya sesudah ada telepon masuk
    return {
      track: dest.stream.getAudioTracks()[0],
      raw,
      filtered: true,
      force(x) {
        node.port.postMessage(x);
      },
      hear(stream) {
        const s = ctx.createMediaStreamSource(stream);
        s.connect(node, 0, 1);
        return () => s.disconnect();
      },
      close() {
        removeEventListener('pointerdown', wake);
        ctx.onstatechange = null;
        node.port.postMessage('close');
        plain.close();
      }
    };
  } catch (e) {
    console.warn('suara: tanpa penyaring', e);
    return unfiltered();
  }
}
