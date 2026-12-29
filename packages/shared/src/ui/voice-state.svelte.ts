// Keadaan tombol audio dan mic. Sambungan suaranya sendiri ada di voice.js.
import { createVoice } from '../audio/voice.js';

type MicDevice = { id: string; name: string; now: boolean };
type VoiceDeps = {
  send: (m: object) => Promise<boolean> | boolean;
  servers: () => Promise<unknown>;
  toast: (t: string, ms?: number) => void;
  nameOf: (seat: number) => string | undefined;
};

export class VoiceState {
  on = $state(false);
  mic = $state(false);
  linking = $state(false);
  talking = $state(false);
  level = $state(0);
  loud = $state([false, false, false, false]); // siapa yang sedang bicara
  note = $state<{ text: string; pickMic: boolean } | null>(null); // kotak pesan di atas tombol mic
  devices = $state.raw<MicDevice[]>([]);
  readonly supported: boolean;
  #v;
  #p: VoiceDeps;
  #holding = false;
  #held = false;
  #holdT: ReturnType<typeof setTimeout> | undefined;

  constructor(p: VoiceDeps) {
    this.#p = p;
    this.#v = createVoice({
      send: p.send,
      servers: p.servers,
      onChange: () => this.sync(),
      onNote: (s: number) => {
        const n = p.nameOf(s);
        if (n) {
          p.toast(`Suara dengan ${n} tidak bisa tersambung. Coba salah satu ganti jaringan.`, 5000);
        }
      },
      onQuiet: () => this.#onSilent(),
      onBlocked: () => this.#onBlocked()
    });
    this.supported = this.#v.supported;
    setInterval(() => this.#listen(), 100);
    addEventListener('keydown', (e) => {
      if (this.#isTalkKey(e) && !e.repeat) {
        this.#hold();
      }
    });
    addEventListener('keyup', (e) => {
      if (e.key.toLowerCase() === 'v') {
        this.release();
        this.#held = false;
      }
    });
    addEventListener('blur', () => this.release());
  }
  get connection() {
    return this.#v;
  }
  active = false; // tombolnya sedang tampil

  sync() {
    this.on = this.#v.on;
    this.mic = this.#v.mic;
    this.linking = this.#v.linking;
    if (!this.on || (!this.mic && !this.#v.blocked)) {
      this.note = null;
    }
    if (!this.mic) {
      this.talking = false;
    }
  }
  take(state: object) {
    this.#v.take(state);
    this.sync();
  }
  close() {
    this.#v.close();
    this.sync();
  }
  get #speaking() {
    return this.#v.talking && !this.#v.blocked;
  }
  #listen() {
    if (!this.on) {
      return;
    }
    this.talking = this.#speaking;
    if (this.note) {
      this.level = Math.min(1, Math.max(0, 1 + Math.log10(this.#v.level + 1e-6) / 3));
      if (this.#speaking) {
        this.note = null;
      }
    }
    for (let i = 0; i < 4; i++) {
      this.loud[i] = !!this.#v.info(i).loud;
    }
  }
  #onBlocked() {
    this.note = {
      pickMic: false,
      text: navigator.brave
        ? 'Brave memblokir sambungan suara. Buka brave://settings/privacy, ubah "WebRTC IP handling policy" ke "Default", lalu muat ulang halaman ini. Atau buka game ini di Edge atau Chrome.'
        : 'Browser ini memblokir sambungan suara, jadi kamu dan temanmu tidak saling terdengar. Matikan VPN atau pemblokir WebRTC, atau buka game ini di browser lain.'
    };
  }
  async #onSilent() {
    if (this.#v.blocked) {
      return;
    }
    this.devices = await this.#v.devices().catch(() => []);
    this.note = {
      pickMic: true,
      text: 'Suaramu belum tertangkap. Kalau kamu sudah bicara tapi garis ini diam, pilih mic lain.'
    };
  }
  async changeMic(id: string) {
    try {
      await this.#v.setDevice(id);
    } catch {
      this.#p.toast('Mic itu tidak bisa dipakai. Pilih yang lain.', 3000);
    }
  }
  audio() {
    const x = !this.#v.on;
    this.#v.setAudio(x);
    this.#p.toast(x ? 'Audio menyala. Tekan mic untuk ikut bicara.' : 'Audio dan mic mati.', 2200);
  }

  // Ketuk mic: tetap menyala. Tahan mic (atau tombol V): menyala selama ditahan.
  async #turnOn(tip: string, force = false) {
    try {
      await this.#v.setMic(true, false, force);
      if (this.#v.mic) {
        this.#p.toast(tip, 2600);
      }
    } catch (e) {
      this.#p.toast(
        (e as Error).name === 'NotAllowedError'
          ? 'Izin mic ditolak. Buka izin mikrofon untuk situs ini di browser.'
          : 'Mic tidak ditemukan atau sedang dipakai aplikasi lain.',
        4500
      );
    }
  }
  async #hold() {
    if (this.#v.mic || this.#holding) {
      return;
    }
    this.#holding = this.#held = true;
    await this.#turnOn('Bicaralah, lepas kalau sudah.', true);
    if (!this.#holding && this.#v.mic) {
      this.#v.setMic(false, true);
      this.#p.toast('Mic siap. Tahan lagi untuk bicara.', 2200);
    }
  }
  press(e: PointerEvent) {
    if (e.button) {
      return;
    }
    this.#held = false;
    if (!this.#v.mic) {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      this.#holdT = setTimeout(() => this.#hold(), 280);
    }
  }
  release() {
    clearTimeout(this.#holdT);
    if (!this.#holding) {
      return;
    }
    this.#holding = false;
    if (this.#v.mic) {
      this.#v.setMic(false, true);
      this.#p.toast('Mic mati.', 1000);
    }
  }
  tap() {
    if (this.#held) {
      this.#held = false;
      return;
    }
    if (this.#v.mic) {
      this.#v.setMic(false);
      this.#p.toast('Mic mati.', 1500);
    } else {
      this.#turnOn('Mic menyala. Tombolnya berpendar kuning saat suaramu terkirim.');
    }
  }
  #isTalkKey(e: KeyboardEvent) {
    return (
      e.key.toLowerCase() === 'v' &&
      !e.ctrlKey &&
      !e.metaKey &&
      (e.target as Element).tagName !== 'INPUT' &&
      this.supported &&
      this.active
    );
  }
}
