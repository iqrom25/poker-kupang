// Efek suara permainan, dibuat langsung di browser tanpa file audio.
const TONES = {
  turn: [587, 880],
  win: [523, 659, 784, 1047],
  skip: [240],
  chat: [988],
  tick: [1320]
};
export type SoundName = 'card' | keyof typeof TONES;
let ac: AudioContext | undefined;
export function sfx(kind: SoundName) {
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') {
      ac.resume();
    }
  } catch {
    return;
  }
  const t = ac.currentTime;
  if (kind === 'card') {
    const g = ac.createGain();
    const b = ac.createBuffer(1, 2600, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    const s = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1700;
    s.buffer = b;
    g.gain.value = 0.5;
    s.connect(f).connect(g).connect(ac.destination);
    s.start(t);
    return;
  }
  TONES[kind].forEach((f, i) => {
    const o = ac!.createOscillator();
    const h = ac!.createGain();
    const a = t + i * 0.11;
    o.type = 'triangle';
    o.frequency.value = f;
    h.gain.setValueAtTime(0, a);
    h.gain.linearRampToValueAtTime(0.13, a + 0.01);
    h.gain.exponentialRampToValueAtTime(0.001, a + 0.4);
    o.connect(h).connect(ac!.destination);
    o.start(a);
    o.stop(a + 0.42);
  });
}
