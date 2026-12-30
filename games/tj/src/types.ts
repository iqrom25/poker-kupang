// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { BaseView } from '@dudumain/shared/ui/game-types.ts';

export type Source = 'stock' | 'discard';
export type Cfg = {
  arena: string;
  discardJoker: boolean;
  hideJoker: boolean;
  hint: boolean;
  bot: string;
  points: string;
  end: string;
  rounds: number;
  target: number;
  timer: number;
};
export type View = BaseView<Cfg> & {
  step: 'draw' | 'discard';
  open: number | null; // null selama jokernya ditutup
  discards: number[][];
  stockCount: number;
  drawn: { c: number; from: Source } | null;
  last: { by: number; a: 'draw' | 'discard'; from?: Source; c?: number } | null;
  result: {
    reason: 'complete' | 'dealt' | 'stock';
    penalties: number[];
    places: number[];
    earned: number[];
    hands: number[][];
  } | null;
};
