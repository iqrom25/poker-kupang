// Letak kartu di meja. Semua kartu rebah sejajar pada bidang yang sedikit ditegakkan (LEAN), dan yang dimainkan
// belakangan selalu selangkah lebih tinggi dari bidang itu. Jadi kartu yang harus dilawan selalu paling atas.
export const LEAN = .42;
const LIFT = .012, COS = Math.cos(LEAN), SIN = Math.sin(LEAN), TILT = [0, .1, -.05, -.1];

// plays: [{ rel, n }] dari yang paling lama; rel = 0 aku, 1 kiri, 2 seberang, 3 kanan. half = setengah tinggi kartu, step = jarak antar kartu.
export function pileSpots(plays, half, step) {
  let k = 0;
  return plays.map(({ rel, n }, i) => {
    const tilt = TILT[rel], x = [0, -.55, 0, .55][rel], up = [0, .16, .32, .16][rel] + (plays.length - 1 - i) * .4; // up: bergeser ke atas sepanjang bidang, supaya sudut kartu lama tetap terlihat
    return Array.from({ length: n }, (_, j) => {
      const u = (j - (n - 1) / 2) * step(n), y = up + Math.sin(tilt) * u, d = k++ * LIFT;
      return { tilt, x: x + Math.cos(tilt) * u, y: .06 + half * SIN + y * SIN + d * COS, z: .5 - y * COS + d * SIN };
    });
  });
}
export const depth = p => p.y * COS + p.z * SIN; // tinggi terhadap bidang kartu: yang lebih besar menutupi yang lain
