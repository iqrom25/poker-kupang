// Main lawan bot: ruang yang sama seperti di server, dijalankan di browser ini.
import type { Move, RoomModule, RoomState, Timer } from './game-types.ts';

type SoloOptions = {
  Room: RoomModule;
  room: RoomState;
  save: (room: RoomState | null) => void; // null = permainan sudah selesai
  onView: (view: unknown) => void;
  onError: (text: string) => void;
};

export class SoloRoom {
  #options: SoloOptions;
  #timer?: Timer;
  #stopped = false;

  constructor(options: SoloOptions) {
    this.#options = options;
  }
  // Menampilkan keadaan terbaru, lalu menunggu langkah otomatis berikutnya.
  show() {
    const { Room, room, save, onView } = this.#options;
    const now = Date.now();
    clearTimeout(this.#timer);
    save(room.S.phase === 'over' ? null : room);
    onView(Room.view(room, 0, now));
    if (!this.#stopped && room.due) {
      this.#timer = setTimeout(() => this.#step(), Math.max(0, room.due - now));
    }
  }
  #step() {
    const { Room, room } = this.#options;
    if (!this.#stopped) {
      Room.tick(room, Date.now());
      this.show();
    }
  }
  act(move: Move) {
    const { Room, room, onError } = this.#options;
    const { err } = Room.act(room, 0, move, Date.now());
    if (err) {
      onError(err);
    } else {
      this.show();
    }
  }
  stop() {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }
}
