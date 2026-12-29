// Pesan singkat di atas meja: pemberitahuan (toast) dan peringatan di baris status.
import type { Timer } from './game-types.ts';

const WARNING_MS = 2200;

export class Notices {
  text = $state('');
  visible = $state(false);
  warning = $state('');
  #toastTimer?: Timer;
  #warningTimer?: Timer;

  toast(text: string, ms = 2600) {
    this.text = text;
    this.visible = true;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => (this.visible = false), ms);
  }
  warn(text: string) {
    this.warning = text;
    clearTimeout(this.#warningTimer);
    this.#warningTimer = setTimeout(() => (this.warning = ''), WARNING_MS);
  }
}
