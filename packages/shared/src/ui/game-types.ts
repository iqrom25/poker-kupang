// Tipe yang dipakai bersama oleh pengendali semua permainan.
import type { ChatMessage } from './chat-state.svelte.ts';

export type BaseCfg = {
  arena: string;
  timer: number;
  bot: string;
  end: string;
  rounds: number;
  target: number;
};
// Baris status giliran. cls: 'mine' = menunggu aku, 'warn' = peringatan.
export type Status = { text: string; cls: string };
export const say = (text: string, cls = ''): Status => ({ text, cls });
export type Seat = { name: string; av: number[]; bot: boolean; away?: boolean };
// Bagian dari Room.view() yang sama di semua permainan.
export type BaseView<C> = {
  v: number;
  seq: number;
  phase: string;
  me: number;
  host: number;
  code: string | null;
  cfg: C;
  seats: Seat[];
  round: number;
  deals?: number;
  turn: number;
  hand: number[];
  counts: number[];
  scores: number[];
  wins: number[];
  limit?: unknown;
  wait: number;
  chat?: ChatMessage[];
  voice?: ({ id: string; mic: boolean } | null)[];
};
export type Move = { a: string; [k: string]: unknown };
export type Scene = Awaited<ReturnType<(typeof import('../scene/scene.js'))['createScene']>>;
export type Info = {
  id: string;
  title: string;
  path: string; // id: nama permainan di server, path: alamat halamannya, misalnya 'poker-kupang'
  storagePrefix: string; // awalan simpanan di browser, supaya pengaturan dan permainan tersimpan tiap permainan tidak tertukar
  defaultSort?: 'rank' | 'suit'; // urutan kartu bawaan
  rankSortName?: string; // nama urutan 'rank' di tombol Urut, bawaannya 'nilai'
  boardView?: boolean; // meja dilihat dari lebih atas, untuk kartu yang disusun berjajar
  smallHand?: boolean; // kartu di tangan selalu sedikit, jadi cukup satu baris di HP
  Room: RoomModule;
  cleanCfg: (c: unknown) => unknown;
};
// Modul ruang sebuah permainan, hasil createRoomModule() di room/room.js.
export type RoomModule = {
  createRoom(options: object): unknown;
  upgrade(room: RoomState): RoomState;
  view(room: RoomState, seat: number, now: number): unknown;
  tick(room: RoomState, now: number): boolean;
  act(room: RoomState, seat: number, m: Move, now: number): { err?: string; ok?: boolean };
};
export type Timer = ReturnType<typeof setTimeout>;
export type Link = {
  code: string;
  token: string;
  fast: () => boolean;
  send(m: object): Promise<boolean>;
  ice(): Promise<unknown>;
  close(leave: boolean): void;
};
export type RoomState = { S: { phase: string }; due?: number | null };
