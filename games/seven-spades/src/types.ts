// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { BaseView } from '@dudumain/shared/ui/game-types.ts';

export type AceSide = 'high' | 'low';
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
  rows: ({ lo: number; hi: number; ace: AceSide | null } | null)[];
  aceSide: AceSide | null;
};
export type PreparedMove = { c: number; side?: AceSide; closed?: true };
export type View = BaseView<Cfg> & {
  board: Board;
  opening: boolean;
  last: { by: number; c?: number; side?: AceSide; closed?: boolean } | null;
  closedCounts: number[];
  myClosed: number[];
  result: {
    cleanSeat: number | null;
    penalties: number[];
    places: number[];
    earned: number[];
    closed: number[][];
    left: number[][];
  } | null;
};
