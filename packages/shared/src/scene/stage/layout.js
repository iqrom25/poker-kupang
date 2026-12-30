// Letak pemain, kipas kartu, dan tumpukan di meja.

// Posisi relatif dari sudut pandangku: 0 aku (bawah), 1 kiri, 2 atas, 3 kanan = searah jarum jam.
// Di layar tegak meja lebih kecil dan pemain kiri-kanan duduk agak ke belakang, supaya ketiganya masuk layar.
export const WIDE = {
  pile: { z: 1.8, gap: 0.34 },
  dir: [
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 0]
  ],
  table: 1,
  seat: 6.7,
  fan: 4.35,
  fanSize: 1,
  glow: 3.75,
  glowSize: 1
};
export const TALL = {
  pile: { z: 2.45, gap: 0.26 },
  dir: [
    [0, 1],
    [-0.83, -0.56],
    [0, -1],
    [0.83, -0.56]
  ],
  table: 0.8,
  seat: 5.55,
  fan: 3.55,
  fanSize: 0.86,
  glow: 2.95,
  glowSize: 0.82
};

// Papan: empat tumpukan menurun, satu tiap gambar. Meja dilihat dari lebih atas. Kartu teratas dan terbawah tiap tumpukan terbaca jelas,
// karena hanya kedua ujung itu yang bisa disambung; kartu di antaranya dirapatkan. endGap, tightGap = jarak antar kartu, lift = selisih tinggi antar kartu,
// closedRadius = letak kartu yang ditutup.
export const BOARD = {
  size: 1.86,
  columnGap: 2,
  endGap: 0.62,
  tightGap: 0.15,
  z: 0.12,
  lean: 0.16,
  fan: 4.95,
  stackGap: 0.035,
  lift: 0.016,
  as: 0.5,
  closedRadius: 4.6,
  closedAngle: 0.62,
  closedSize: 0.74
};

// Meja ambil dan buang. spots = letak buangan tiap pemain, dihitung dari sudut pandangku seperti dir.
export const DRAW_TABLE = {
  size: 1.6,
  lean: 0.16,
  lift: 0.022,
  stockX: -0.95,
  openX: 0.95,
  spots: [
    [0, 2.75],
    [-3.1, 0],
    [0, -2.75],
    [3.1, 0]
  ],
  shownDiscards: 4, // kartu teratas yang digambar di tiap buangan
  cardsPerLayer: 2 // satu lembar di tumpukan mewakili dua kartu, supaya ringan di HP
};
