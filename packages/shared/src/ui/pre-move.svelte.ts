// Pre-move: langkah yang disiapkan pemain sebelum gilirannya, lalu jalan sendiri begitu gilirannya tiba.
// Hanya hidup di browser pemain ini, jadi pemain lain dan server tidak tahu. Langkah yang tidak sah lagi batal, tidak pernah diganti langkah lain.
import type { BaseView, Timer } from './game-types.ts';

// Jeda sebelum jalan, mirip jeda bot, supaya permainan tetap enak diikuti.
const MIN_DELAY_MS = 900;
const EXTRA_DELAY_MS = 500;

type PreMoveOptions<M> = {
  isMyTurn: () => boolean;
  error: (move: M) => string | undefined; // alasan langkah ini tidak sah di giliranku sekarang
  play: (move: M) => void;
  onCancel: (reason: string) => void; // giliranku tiba, tapi langkahnya tidak sah lagi
};

// Masih ronde yang sama dan kartuku belum berubah sejak keadaan sebelumnya.
const isSameHand = (old: BaseView<unknown> | null, v: BaseView<unknown>) =>
  old?.phase === 'play' &&
  v.phase === 'play' &&
  old.round === v.round &&
  old.deals === v.deals &&
  old.hand.length === v.hand.length;

export class PreMove<M> {
  move = $state.raw<M | null>(null);
  #options: PreMoveOptions<M>;
  #timer?: Timer;

  constructor(options: PreMoveOptions<M>) {
    this.#options = options;
  }
  set(move: M) {
    this.clear();
    this.move = move;
  }
  clear() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.move = null;
  }
  // Dipanggil tiap kali keadaan ruang datang, juga saat yang berubah hanya obrolan.
  take(old: BaseView<unknown> | null, v: BaseView<unknown>) {
    if (!this.move) {
      return;
    }
    const waiting = !this.#options.isMyTurn();
    const turnPassed = waiting && this.#timer !== undefined;
    if (turnPassed || !isSameHand(old, v)) {
      this.clear();
      return;
    }
    if (waiting || this.#timer !== undefined) {
      return;
    }
    const reason = this.#options.error(this.move);
    if (reason) {
      this.clear();
      this.#options.onCancel(reason);
      return;
    }
    this.#timer = setTimeout(() => this.#run(), MIN_DELAY_MS + Math.random() * EXTRA_DELAY_MS);
  }
  #run() {
    const { move } = this;
    this.clear();
    if (move && this.#options.isMyTurn() && !this.#options.error(move)) {
      this.#options.play(move);
    }
  }
}
