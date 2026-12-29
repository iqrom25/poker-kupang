// Letak kartu di meja. Semua kartu rebah sejajar pada bidang yang sedikit ditegakkan (LEAN), dan yang dimainkan
// belakangan selalu selangkah lebih tinggi dari bidang itu. Jadi kartu yang harus dilawan selalu paling atas.
export const LEAN = 0.42;
const LIFT = 0.012;
const COS = Math.cos(LEAN);
const SIN = Math.sin(LEAN);
const TILT = [0, 0.1, -0.05, -0.1];

// plays: [{ rel, n }] dari yang paling lama; rel = 0 aku, 1 kiri, 2 seberang, 3 kanan. half = setengah tinggi kartu, step = jarak antar kartu.
// z = letak tumpukan (makin besar makin dekat ke aku), gap = jarak ke belakang untuk tiap kartu yang lebih lama.
export function pileSpots(plays, half, step, { z = 1.8, gap = 0.34 } = {}) {
  let k = 0;
  return plays.map(({ rel, n }, i) => {
    const tilt = TILT[rel];
    const x = [0, -0.55, 0, 0.55][rel];
    const up = [0, 0.4, 0.8, 0.4][rel] * gap + (plays.length - 1 - i) * gap; // up: bergeser ke atas sepanjang bidang, supaya sudut kartu lama tetap terlihat
    return Array.from({ length: n }, (_, j) => {
      const u = (j - (n - 1) / 2) * step(n);
      const y = up + Math.sin(tilt) * u;
      const d = k++ * LIFT;
      return {
        tilt,
        x: x + Math.cos(tilt) * u,
        y: 0.06 + half * SIN + y * SIN + d * COS,
        z: z - y * COS + d * SIN
      };
    });
  });
}
// Letak kartu yang dibuang ke depan pemain di letak rel, berjajar dan menghadap ke aku. dir = arah pemain itu dari tengah meja.
export function discardSpots(n, rel, [dx, dz], size, half, table) {
  const step = size * 0.46;
  const tilt = TILT[rel];
  return Array.from({ length: n }, (_, j) => {
    const u = (j - (n - 1) / 2) * step;
    const y = Math.sin(tilt) * u;
    const d = j * LIFT;
    return {
      tilt,
      x: dx * 2.7 * table + Math.cos(tilt) * u,
      y: 0.06 + half * SIN + Math.abs(y) * SIN + d * COS,
      z: (dz * 2.15 + 0.4) * table - y * COS + d * SIN
    };
  });
}
export const depth = (p) => p.y * COS + p.z * SIN; // tinggi terhadap bidang kartu: yang lebih besar menutupi yang lain
