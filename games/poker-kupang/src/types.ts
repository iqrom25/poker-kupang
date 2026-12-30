// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { BaseView } from '@dudumain/shared/ui/game-types.ts';

export type Cfg = {
  arena: string;
  law3: boolean;
  joker: boolean;
  dead: number;
  clean: boolean;
  penalty: boolean;
  redeal: boolean;
  autoSkip: boolean;
  hint: boolean;
  bot: string;
  points: string;
  end: string;
  rounds: number;
  target: number;
  timer: number;
};
export type Play = {
  type: string;
  rank: number;
  len: number;
  suits: number;
  red?: boolean;
  by?: number;
};
export type PreparedMove = { cards: number[]; skip?: false } | { skip: true };
export type View = BaseView<Cfg> & {
  opening: boolean;
  order: number[];
  passed: boolean[];
  pile: Play | null;
  trick: unknown[];
  threes: number[][];
  gift: { from: number; to: number };
  giftCard: number | null;
  left?: number[];
  ask?: boolean;
  shown?: { by: number; cards: number[] } | null;
};
