// Data avatar, tanpa DOM dan tanpa Three.js, supaya bisa diperiksa juga di server.
// Avatar = [kulit, baju, aksen, kepala, wajah, pakaian], masing-masing nomor pilihan di bawah ini.
export const COLORS = [
  ['Gading', 0xf3e6cc],
  ['Kuning', 0xe2a72e],
  ['Toska', 0x0f7c86],
  ['Merah', 0xb3202c],
  ['Biru tua', 0x24345f],
  ['Hijau', 0x4d7a35],
  ['Ungu', 0x6a3d8f],
  ['Jingga', 0xe0662b],
  ['Hitam', 0x2b2830],
  ['Perak', 0xaeb9c2],
  ['Merah muda', 0xe58aa5],
  ['Biru langit', 0x5aa9d6],
  ['Perunggu', 0xa9682f]
];
export const SKINS = [
  ['Cokelat', 0x8a5434],
  ['Cokelat muda', 0x9c623f],
  ['Cokelat tua', 0x5f3823],
  ['Sawo matang', 0xb67a50],
  ['Kuning langsat', 0xd9a273],
  ['Terang', 0xf0c6a2],
  ['Hijau', 0x7fb35a],
  ['Biru', 0x6d9fd4],
  ['Logam', 0x9aa6ae]
];
export const PARTS = [
  ['Kulit', SKINS],
  ['Warna baju', COLORS],
  ['Warna aksen', COLORS],
  [
    'Kepala',
    [
      'Rambut pendek',
      'Rambut panjang',
      "Ti'i langga",
      'Bula molik',
      'Destar',
      'Helm zirah',
      'Helm tanduk',
      'Topi penyihir',
      'Topi bajak laut',
      'Tudung',
      'Mahkota',
      'Helm antariksa',
      'Antena',
      'Botak',
      'Ikat pendekar',
      'Helm layar',
      'Rambut api sasando'
    ]
  ],
  [
    'Wajah',
    [
      'Polos',
      'Kacamata hitam',
      'Topeng mata',
      'Masker ninja',
      'Visor',
      'Janggut',
      'Tutup mata',
      'Kumis',
      'Topeng selam'
    ]
  ],
  ['Pakaian', ['Selempang tenun', 'Jubah', 'Zirah', 'Jas', 'Polos', 'Baju silat', 'Zirah kerang']]
];
export const PRESETS = [
  ["Ti'i Langga", [0, 0, 3, 2, 0, 0]],
  ['Bula Molik', [1, 1, 4, 3, 0, 0]],
  ['Destar', [2, 2, 3, 4, 0, 0]],
  ['Mama Pasar', [3, 10, 2, 1, 0, 0]],
  ['Pendekar Lontar', [0, 8, 3, 14, 0, 5]],
  ['Ksatria Laut Sawu', [8, 2, 12, 15, 8, 6]],
  ['Zirah Baja', [4, 2, 9, 5, 4, 2]],
  ['Ksatria Petir', [5, 4, 11, 6, 5, 1]],
  ['Pahlawan Topeng', [3, 6, 1, 0, 2, 1]],
  ['Ninja Malam', [4, 8, 3, 9, 3, 4]],
  ['Penyihir Tua', [5, 6, 1, 7, 5, 1]],
  ['Bajak Laut', [1, 3, 8, 8, 6, 3]],
  ['Agen Rahasia', [2, 8, 3, 0, 1, 3]],
  ['Ratu Salju', [5, 11, 9, 10, 0, 1]],
  ['Pilot Antariksa', [3, 7, 9, 11, 0, 2]],
  ['Alien', [6, 4, 7, 12, 0, 4]],
  ['Ksatria Galaksi', [0, 0, 5, 9, 0, 1]],
  ['Robot', [8, 9, 7, 13, 4, 2]]
];
export const LOCAL = PRESETS.slice(0, 4).map((p) => p[1]);
export const isAvatar = (a) =>
  Array.isArray(a) &&
  a.length === PARTS.length &&
  a.every((n, i) => Number.isInteger(n) && n >= 0 && n < PARTS[i][1].length);
export const cleanAvatar = (a) => (isAvatar(a) ? [...a] : [...LOCAL[0]]);
export const randomAvatar = () => PARTS.map((p) => Math.floor(Math.random() * p[1].length));
export const avatarName = (a) =>
  PRESETS.find((p) => String(p[1]) === String(a))?.[0] || 'Buatan sendiri';
