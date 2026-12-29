// Pengaturan Poker Kupang: nilai bawaan dan pilihan yang sah.
import { ARENAS } from '@dudumain/shared/scene/arenas.js';
import { createConfigCleaner } from '@dudumain/shared/room/clean-config.js';

export const DEFAULT_CFG = {
  arena: 'pantai', // latar tempat main, tidak mengubah aturan
  law3: false, // hukum 3: selama masih memegang kartu 3, kartu terakhir yang keluar harus memuat 3
  joker: false, // pakai 2 joker (54 kartu, dua pemain acak mendapat 14)
  dead: 5, // joker mati tangan: juara 4 yang masih memegang joker dikurangi sekian poin per joker, 0 = tanpa hukuman
  clean: false, // bersih: 2 daun harus sewarna
  penalty: false, // juara 4 memberi kartu terbesar ke juara 1
  redeal: true, // pemain tanpa J, Q, K, dan joker boleh minta kocok ulang sesudah kartu dibagi
  autoSkip: false, // pemain yang tidak punya kartu untuk melawan langsung skip sendiri
  hint: false, // tombol Saran yang memilihkan kartu
  bot: 'medium', // kepintaran bot: easy, medium, hard
  points: 'rank', // 'win': juara 1 = 1 poin | 'rank': 5-3-1-0
  end: 'rounds', // 'rounds': sesudah sekian ronde | 'points': sampai target poin | 'endless' (tanpa hitung poin)
  rounds: 5,
  target: 20,
  timer: 30 // detik per giliran, hanya saat main bersama
};
const CHOICES = {
  arena: ARENAS.map((a) => a[0]),
  law3: [true, false],
  joker: [true, false],
  clean: [true, false],
  penalty: [true, false],
  redeal: [true, false],
  autoSkip: [true, false],
  hint: [true, false],
  bot: ['easy', 'medium', 'hard'],
  points: ['win', 'rank'],
  end: ['rounds', 'points', 'endless'],
  timer: [0, 15, 30, 60]
};
export const LIMITS = { rounds: [1, 100], target: [1, 500], dead: [0, 100] }; // angka bebas dalam rentang ini
export const cleanCfg = createConfigCleaner({
  defaults: DEFAULT_CFG,
  choices: CHOICES,
  limits: LIMITS
});
