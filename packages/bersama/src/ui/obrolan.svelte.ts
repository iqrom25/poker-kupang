// Keadaan obrolan dan emot saat main bersama: daftar pesan, yang belum dibaca, dan balon di atas meja.
import { EMOTES } from '../emotes.js';

export type Pesan = { i: number; s: number; n: string; t?: string; e?: number };
export type Balon = { teks: string; emo: boolean; n: number };
const SHOW_MS = 5000;
const KEEP = 80;

export class Obrolan {
  tampil = $state(false); // hanya saat main bersama
  terbuka = $state(false);
  unread = $state(0);
  me = $state(0);
  log = $state.raw<Pesan[]>([]);
  balon = $state<Record<string, Balon | null>>({
    say0: null,
    say1: null,
    say2: null,
    say3: null,
    peek: null
  });
  #last = 0;
  #n = 0;
  #timers: Record<string, ReturnType<typeof setTimeout>> = {};

  // kirim(m) mengirim langkah ke server dan mengembalikan true bila diterima. diMeja: balon muncul di dekat pemainnya, selain itu di sebelah tombol chat.
  constructor(
    public kirim: (m: object) => Promise<boolean>,
    private diMeja: () => boolean,
    private onNew: () => void
  ) {}

  buka(on: boolean) {
    this.terbuka = on;
    if (on) {
      this.unread = 0;
    }
  }
  show(on: boolean) {
    this.tampil = on;
    if (on) {
      return;
    }
    this.buka(false);
    this.#last = this.unread = 0;
    this.log = [];
    for (const id in this.balon) {
      this.balon[id] = null;
    }
  }
  // list hanya berisi pesan yang belum pernah diterima
  take(list: Pesan[] | undefined, seat: number) {
    this.me = seat;
    const first = !this.#last;
    const fresh = (list || []).filter((m) => m.i > this.#last);
    if (!fresh.length) {
      return;
    }
    this.#last = fresh.at(-1)!.i;
    this.log = [...this.log, ...fresh].slice(-KEEP);
    // riwayat saat kembali ke ruang tidak dimunculkan sebagai balon
    if (first && fresh.length > 1) {
      return;
    }
    const others = fresh.filter((m) => m.s !== seat);
    fresh.forEach((m) => this.#munculkan(m));
    if (others.length) {
      this.onNew();
    }
    if (!this.terbuka) {
      this.unread += others.length;
    }
  }
  #munculkan(m: Pesan) {
    const meja = this.diMeja();
    const id = meja ? 'say' + ((m.s - this.me + 4) % 4) : 'peek';
    const emo = m.e !== undefined;
    this.balon[id] = {
      teks: emo ? (meja ? '' : m.n + ' ') + EMOTES[m.e!] : meja ? m.t! : `${m.n}: ${m.t}`,
      emo: emo && meja,
      n: ++this.#n
    };
    clearTimeout(this.#timers[id]);
    this.#timers[id] = setTimeout(() => (this.balon[id] = null), SHOW_MS);
  }
}
