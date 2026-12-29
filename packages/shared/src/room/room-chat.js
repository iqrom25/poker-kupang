// Obrolan dan emot di dalam ruang.
import { EMOTES } from './emotes.js';

// Obrolan: pesan { i nomor, s kursi, n nama, t teks } atau { ..., e nomor emot }. Yang disimpan hanya yang terbaru.
const KEEP = 40;
const TEXT = 120;
const BURST = 5;
const BURST_MS = 6000;
export const withChat = (room) => {
  room.chat ??= [];
  room.cid ??= 0;
  room.said ??= [[], [], [], []];
  room.from ??= [0, 0, 0, 0];
  return room;
};
export function say(room, seat, m, now) {
  withChat(room);
  const e = Number.isInteger(m.e) && EMOTES[m.e] ? m.e : undefined;
  const t =
    e === undefined &&
    [
      ...String(m.t ?? '')
        .replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, ' ')
        .trim()
    ]
      .slice(0, TEXT)
      .join('');
  if (e === undefined && !t) {
    return { err: 'Pesannya kosong.' };
  }
  const recent = room.said[seat].filter((x) => now - x < BURST_MS);
  if (recent.length >= BURST) {
    return { err: 'Pelan-pelan, tunggu sebentar.' };
  }
  room.said[seat] = [...recent, now];
  room.chat = [
    ...room.chat,
    { i: ++room.cid, s: seat, n: room.S.seats[seat].name, ...(e === undefined ? { t } : { e }) }
  ].slice(-KEEP);
  room.v++;
  return { ok: true };
}
