// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { ViewDasar } from '@dudumain/bersama/ui/permainan.svelte.ts';

export type Sisi = 'atas' | 'bawah';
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
export type Meja = {
  baris: ({ lo: number; hi: number; as: Sisi | null } | null)[];
  arah: Sisi | null;
};
export type View = ViewDasar<Cfg> & {
  meja: Meja;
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
