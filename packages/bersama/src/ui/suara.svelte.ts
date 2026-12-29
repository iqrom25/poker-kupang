// Keadaan tombol audio dan mic. Sambungan suaranya sendiri ada di voice.js.
import { createVoice } from '../voice.js';

type Alat = { id: string; name: string; now: boolean };
type Pakai = {
  send: (m: object) => Promise<boolean> | boolean;
  servers: () => Promise<unknown>;
  toast: (t: string, ms?: number) => void;
  nama: (kursi: number) => string | undefined;
};

export class Suara {
  on = $state(false);
  mic = $state(false);
  linking = $state(false);
  talking = $state(false);
  level = $state(0);
  loud = $state([false, false, false, false]); // siapa yang sedang bicara
  catatan = $state<{ teks: string; pilih: boolean } | null>(null); // kotak pesan di atas tombol mic
  alat = $state.raw<Alat[]>([]);
  readonly supported: boolean;
  #v;
  #p: Pakai;
  #holding = false;
  #held = false;
  #holdT: ReturnType<typeof setTimeout> | undefined;

  constructor(p: Pakai) {
    this.#p = p;
    this.#v = createVoice({
      send: p.send,
      servers: p.servers,
      onChange: () => this.baca(),
      onNote: (s: number) => {
        const n = p.nama(s);
        if (n) {
          p.toast(`Suara dengan ${n} tidak bisa tersambung. Coba salah satu ganti jaringan.`, 5000);
        }
      },
      onQuiet: () => this.#sepi(),
      onBlocked: () => this.#terblokir()
    });
    this.supported = this.#v.supported;
    setInterval(() => this.#dengar(), 100);
    addEventListener('keydown', (e) => {
      if (this.#tombolV(e) && !e.repeat) {
        this.#tahan();
      }
    });
    addEventListener('keyup', (e) => {
      if (e.key.toLowerCase() === 'v') {
        this.lepas();
        this.#held = false;
      }
    });
    addEventListener('blur', () => this.lepas());
  }
  get voice() {
    return this.#v;
  }
  aktif = false; // tombolnya sedang tampil

  baca() {
    this.on = this.#v.on;
    this.mic = this.#v.mic;
    this.linking = this.#v.linking;
    if (!this.on || (!this.mic && !this.#v.blocked)) {
      this.catatan = null;
    }
    if (!this.mic) {
      this.talking = false;
    }
  }
  take(state: object) {
    this.#v.take(state);
    this.baca();
  }
  close() {
    this.#v.close();
    this.baca();
  }
  get #bicara() {
    return this.#v.talking && !this.#v.blocked;
  }
  #dengar() {
    if (!this.on) {
      return;
    }
    this.talking = this.#bicara;
    if (this.catatan) {
      this.level = Math.min(1, Math.max(0, 1 + Math.log10(this.#v.level + 1e-6) / 3));
      if (this.#bicara) {
        this.catatan = null;
      }
    }
    for (let i = 0; i < 4; i++) {
      this.loud[i] = !!this.#v.info(i).loud;
    }
  }
  #terblokir() {
    this.catatan = {
      pilih: false,
      teks: navigator.brave
        ? 'Brave memblokir sambungan suara. Buka brave://settings/privacy, ubah "WebRTC IP handling policy" ke "Default", lalu muat ulang halaman ini. Atau buka game ini di Edge atau Chrome.'
        : 'Browser ini memblokir sambungan suara, jadi kamu dan temanmu tidak saling terdengar. Matikan VPN atau pemblokir WebRTC, atau buka game ini di browser lain.'
    };
  }
  async #sepi() {
    if (this.#v.blocked) {
      return;
    }
    this.alat = await this.#v.devices().catch(() => []);
    this.catatan = {
      pilih: true,
      teks: 'Suaramu belum tertangkap. Kalau kamu sudah bicara tapi garis ini diam, pilih mic lain.'
    };
  }
  async gantiMic(id: string) {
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
  async #nyala(tip: string, force = false) {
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
  async #tahan() {
    if (this.#v.mic || this.#holding) {
      return;
    }
    this.#holding = this.#held = true;
    await this.#nyala('Bicaralah, lepas kalau sudah.', true);
    if (!this.#holding && this.#v.mic) {
      this.#v.setMic(false, true);
      this.#p.toast('Mic siap. Tahan lagi untuk bicara.', 2200);
    }
  }
  tekan(e: PointerEvent) {
    if (e.button) {
      return;
    }
    this.#held = false;
    if (!this.#v.mic) {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      this.#holdT = setTimeout(() => this.#tahan(), 280);
    }
  }
  lepas() {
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
  ketuk() {
    if (this.#held) {
      this.#held = false;
      return;
    }
    if (this.#v.mic) {
      this.#v.setMic(false);
      this.#p.toast('Mic mati.', 1500);
    } else {
      this.#nyala('Mic menyala. Tombolnya berpendar kuning saat suaramu terkirim.');
    }
  }
  #tombolV(e: KeyboardEvent) {
    return (
      e.key.toLowerCase() === 'v' &&
      !e.ctrlKey &&
      !e.metaKey &&
      (e.target as Element).tagName !== 'INPUT' &&
      this.supported &&
      this.aktif
    );
  }
}
