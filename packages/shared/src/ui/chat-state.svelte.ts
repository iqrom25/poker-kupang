// Keadaan obrolan dan emot saat main bersama: daftar pesan, yang belum dibaca, dan balon di atas meja.
import { EMOTES } from '../room/emotes.js';

export type ChatMessage = { i: number; s: number; n: string; t?: string; e?: number };
export type Bubble = { text: string; emo: boolean; n: number };
const SHOW_MS = 5000;
const KEEP = 80;

export class ChatState {
  visible = $state(false); // hanya saat main bersama
  open = $state(false);
  unread = $state(0);
  me = $state(0);
  draft = $state(''); // pesan yang sedang ditulis
  emotesOpen = $state(false);
  log = $state.raw<ChatMessage[]>([]);
  bubbles = $state<Record<string, Bubble | null>>({
    say0: null,
    say1: null,
    say2: null,
    say3: null,
    peek: null
  });
  #last = 0;
  #n = 0;
  #timers: Record<string, ReturnType<typeof setTimeout>> = {};

  // send(m) mengirim langkah ke server dan mengembalikan true bila diterima. atTable: balon muncul di dekat pemainnya, selain itu di sebelah tombol chat.
  constructor(
    public send: (m: object) => Promise<boolean>,
    private atTable: () => boolean,
    private onNew: () => void
  ) {}

  setOpen(on: boolean) {
    this.open = on;
    if (on) {
      this.unread = 0;
    }
  }
  show(on: boolean) {
    this.visible = on;
    if (on) {
      return;
    }
    this.setOpen(false);
    this.draft = '';
    this.emotesOpen = false;
    this.#last = this.unread = 0;
    this.log = [];
    for (const id in this.bubbles) {
      this.bubbles[id] = null;
    }
  }
  // list hanya berisi pesan yang belum pernah diterima
  take(list: ChatMessage[] | undefined, seat: number) {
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
    fresh.forEach((m) => this.#popBubble(m));
    if (others.length) {
      this.onNew();
    }
    if (!this.open) {
      this.unread += others.length;
    }
  }
  #popBubble(m: ChatMessage) {
    const near = this.atTable();
    const id = near ? 'say' + ((m.s - this.me + 4) % 4) : 'peek';
    const emo = m.e !== undefined;
    const text = emo ? EMOTES[m.e!] : m.t!;
    const author = emo ? `${m.n} ` : `${m.n}: `;
    this.bubbles[id] = {
      text: near ? text : author + text,
      emo: emo && near,
      n: ++this.#n
    };
    clearTimeout(this.#timers[id]);
    this.#timers[id] = setTimeout(() => (this.bubbles[id] = null), SHOW_MS);
  }
}
