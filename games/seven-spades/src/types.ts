// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { BaseView } from '@dudumain/shared/ui/game-controller.svelte.ts';

export type AceSide = 'atas' | 'bawah';
export type Cfg = {
  arena: string;
  hint: boolean;
  bot: string;
  points: string;
  end: string;
  rounds: number;
  target: number;
  timer: number;
};
export type Board = {
  baris: ({ lo: number; hi: number; as: AceSide | null } | null)[];
  arah: AceSide | null;
};
export type View = BaseView<Cfg> & {
  meja: Board;
  pembuka: boolean;
  last: { by: number; c?: number; sisi?: string; tutup?: boolean } | null;
  tertutup: number[];
  tutupku: number[];
  scores: number[];
  wins: number[];
  akhir: {
    bersih: number | null;
    nilai: number[];
    juara: number[];
    dapat: number[];
    tutup: number[][];
    sisa: number[][];
  } | null;
};
