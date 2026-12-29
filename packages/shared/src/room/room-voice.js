// Obrolan suara di dalam ruang: siapa yang menyala, dan pesan perkenalan untuk menyambungkan pemain langsung.
// Obrolan suara: voice[kursi] = { id, mic, bad }, bad = kursi yang tidak bisa ia sambungi langsung. sig = pesan perkenalan WebRTC antar dua pemain, dibuang sesudah SIG_MS.
export const SIG_MS = 20000;
const SIG_KEEP = 24;
const SIG_LEN = 11000;
const okId = (x) => typeof x === 'string' && /^[\w-]{4,40}$/.test(x);
export const dropOldSignals = (room, now) => {
  if (room.sig?.length) {
    room.sig = room.sig.filter((g) => now - g.at < SIG_MS).slice(-SIG_KEEP);
  }
};
export function updateVoice(room, seat, m, now) {
  room.voice ??= [null, null, null, null];
  room.sig ??= [];
  dropOldSignals(room, now);
  if (m.a === 'voice') {
    room.voice[seat] = okId(m.id)
      ? {
          id: m.id,
          mic: !!m.mic,
          bad: [0, 1, 2, 3].filter((i) => i !== seat && Array.isArray(m.bad) && m.bad.includes(i))
        }
      : null;
  } else {
    const { to, d } = m;
    // lawan bicara sudah pergi
    if (
      !room.voice[seat] ||
      room.voice[seat].id !== m.id ||
      !Number.isInteger(to) ||
      to === seat ||
      !room.voice[to] ||
      room.voice[to].id !== m.pid
    ) {
      return { ok: true };
    }
    if (
      !['offer', 'answer'].includes(d?.k) ||
      !Number.isInteger(d.n) ||
      typeof d.sdp !== 'string' ||
      d.sdp.length > SIG_LEN
    ) {
      return { err: 'Sambungan suara tidak valid.' };
    }
    room.sid = (room.sid || 0) + 1;
    room.sig = [
      ...room.sig.filter((g) => g.from !== seat || g.to !== to),
      {
        i: room.sid,
        at: now,
        from: seat,
        to,
        id: m.id,
        pid: m.pid,
        d: { k: d.k, n: d.n, sdp: d.sdp }
      }
    ];
  }
  room.v++;
  return { ok: true };
}
