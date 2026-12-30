// Pengaturan TJ: nilai bawaan dan pilihan yang sah.
import { ARENAS } from '@dudumain/shared/scene/arenas.js';
import { createConfigCleaner } from '@dudumain/shared/room/clean-config.js';

export const DEFAULT_CFG = {
  arena: 'pantai', // latar tempat main, tidak mengubah aturan
  discardJoker: true, // joker boleh dibuang, dan pemain berikutnya boleh mengambilnya
  hideJoker: false, // joker hanya terlihat di awal ronde, lalu ditutup dan harus dihafal
  hint: false, // tombol Saran yang memilihkan langkah
  bot: 'medium', // kepintaran bot: easy, medium, hard
  points: 'rank', // 'win': juara 1 = 1 poin | 'rank': 5-3-1-0
  end: 'rounds', // 'rounds': sesudah sekian ronde | 'points': sampai target poin | 'endless' (tanpa hitung poin)
  rounds: 5,
  target: 20,
  timer: 30 // detik per langkah, hanya saat main bersama
};
const CHOICES = {
  arena: ARENAS.map((a) => a[0]),
  discardJoker: [true, false],
  hideJoker: [true, false],
  hint: [true, false],
  bot: ['easy', 'medium', 'hard'],
  points: ['win', 'rank'],
  end: ['rounds', 'points', 'endless'],
  timer: [0, 15, 30, 60]
};
export const LIMITS = { rounds: [1, 100], target: [1, 500] }; // angka bebas dalam rentang ini
export const cleanCfg = createConfigCleaner({
  defaults: DEFAULT_CFG,
  choices: CHOICES,
  limits: LIMITS
});
