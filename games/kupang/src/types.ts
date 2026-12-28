// Bentuk data yang dikirim Room.view() ke tiap pemain.
import type { Pesan } from '@dudumain/bersama/ui/obrolan.svelte.ts';

export type Cfg = { arena: string; law3: boolean; joker: boolean; dead: number; clean: boolean; penalty: boolean; redeal: boolean; autoSkip: boolean; hint: boolean; bot: string; points: string; end: string; rounds: number; target: number; timer: number };
export type Play = { type: string; rank: number; len: number; suits: number; red?: boolean };
export type Seat = { name: string; av: number[]; bot: boolean; away?: boolean };
export type View = {
  v: number; seq: number; phase: string; me: number; host: number; code: string | null; cfg: Cfg; seats: Seat[];
  round: number; deals?: number; opening: boolean; turn: number; hand: number[]; counts: number[]; order: number[]; passed: boolean[]; pile: Play | null; trick: unknown[];
  scores: number[]; wins: number[]; threes: number[][]; gift: { from: number; to: number }; giftCard: number | null; left?: number[];
  ask?: boolean; shown?: { by: number; cards: number[] } | null; limit?: unknown; wait: number;
  chat?: Pesan[]; voice?: ({ id: string; mic: boolean } | null)[];
};
