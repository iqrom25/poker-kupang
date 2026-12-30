// Isi dialog Pengaturan, ringkasannya, dan teks Cara main.
import { ARENAS, JOKER_PENALTY, canDiscardJoker } from './engine.js';
import { endText, suitHtml, type SettingOption } from '@dudumain/shared/ui/setting-options.ts';
import type { Cfg } from './types.ts';

export const OPTS: SettingOption<keyof Cfg>[] = [
  ['arena', 'Arena', ARENAS as [string, string][], ''],
  [
    'discardJoker',
    'Joker boleh dibuang',
    null,
    'Nyala: joker boleh dibuang, dan pemain berikutnya boleh mengambilnya. Mati: joker harus disimpan sampai ronde selesai.'
  ],
  [
    'hideJoker',
    'Hafalkan joker',
    null,
    'Joker hanya terlihat 5 detik di awal tiap ronde, lalu ditutup sampai ronde selesai. Tanda joker, nilai sisa, dan tombol Saran ikut hilang, dan joker selalu boleh dibuang.'
  ],
  [
    'end',
    'Permainan berakhir',
    [
      ['rounds', 'Jumlah ronde'],
      ['points', 'Target poin'],
      ['endless', 'Endless']
    ],
    ''
  ],
  [
    'rounds',
    'Jumlah ronde',
    [
      [3, '3'],
      [5, '5'],
      [10, '10'],
      [20, '20']
    ],
    ''
  ],
  [
    'target',
    'Target poin',
    [
      [5, '5'],
      [10, '10'],
      [20, '20'],
      [30, '30'],
      [50, '50']
    ],
    'Ronde berjalan terus sampai ada pemain yang mencapai target ini.'
  ],
  [
    'points',
    'Hitung poin',
    [
      ['rank', '5 · 3 · 1 · 0'],
      ['win', 'Juara 1 saja, 1 poin']
    ],
    'Juara yang sama mendapat poin yang sama.'
  ],
  [
    'bot',
    'Level bot',
    [
      ['easy', 'Easy'],
      ['medium', 'Medium'],
      ['hard', 'Hard']
    ],
    'Easy: pemula, sering salah buang. Medium: bermain wajar. Hard: menghitung kartu yang belum keluar, tanpa mengintip kartumu.'
  ],
  [
    'hint',
    'Tombol Saran',
    null,
    'Tombol yang menyarankan langkah saat giliranmu. Berlaku untuk semua pemain di meja.'
  ],
  [
    'timer',
    'Batas waktu giliran',
    [
      [15, '15 dtk'],
      [30, '30 dtk'],
      [60, '60 dtk'],
      [0, 'Tanpa batas']
    ],
    'Untuk tiap langkah: mengambil, lalu membuang. Hanya berlaku kalau ada lebih dari satu pemain manusia. Lewat waktu, langkahmu dijalankan otomatis.'
  ]
];

export const cfgText = (c: Cfg) =>
  [
    ARENAS.find((a) => a[0] === c.arena)?.[1],
    'Bot ' + c.bot,
    c.hideJoker && 'Hafalkan joker',
    !canDiscardJoker(c) && 'Joker tidak bisa dibuang',
    c.end !== 'endless' && (c.points === 'win' ? 'Poin juara 1' : 'Poin 5-3-1-0'),
    endText(c)
  ]
    .filter(Boolean)
    .join(' · ');

export const RULES_HTML =
  suitHtml(`<h3>Tujuan</h3><p>Susun ketujuh kartumu menjadi pair atau seri. Yang lebih dulu berhasil menjadi juara 1.</p>
<h3>Jalannya permainan</h3><ul><li>Tiap pemain mendapat 7 kartu. Satu kartu dibuka di tengah meja sebagai penentu joker, dan 23 kartu sisanya menjadi tumpukan.</li><li>Pembuka ronde pertama diundi. Ronde berikutnya dibuka juara 1 ronde sebelumnya. Giliran berjalan searah jarum jam.</li><li>Saat giliranmu, ambil 1 kartu dari tumpukan atau dari buangan pemain tepat sebelum kamu, lalu buang 1 kartu. Jadi kartumu selalu kembali 7.</li><li>Buangan pemain lain tidak bisa diambil. Kartu yang baru kamu ambil dari buangan tidak bisa langsung dibuang lagi.</li></ul>
<h3>Joker</h3><p>Kalau kartu yang terbuka 5♥, maka 5♦, 5♣, dan 5♠ menjadi joker. Joker boleh menjadi kartu apa saja, dan satu kombinasi boleh memakai lebih dari satu joker. Kartu yang terbuka tetap di meja. Joker di tanganmu diberi bingkai emas.</p><p>Kalau Hafalkan joker dinyalakan di Pengaturan, joker hanya terlihat 5 detik di awal ronde, lalu ditutup. Kombinasi yang memakai joker tetap dihitung otomatis walau kamu lupa.</p>
<h3>Kombinasi</h3><ul><li><b>Pair:</b> 3 atau 4 kartu dengan angka sama, misalnya 9♠ 9♥ 9♦.</li><li><b>Seri:</b> 3 kartu atau lebih yang berurutan dan segambar, misalnya 4♥ 5♥ 6♥. A hanya bisa di bawah: A-2-3 boleh, Q-K-A dan K-A-2 tidak.</li></ul>
<h3>Akhir ronde</h3><ul><li>Begitu ketujuh kartu seorang pemain masuk kombinasi sesudah ia membuang, ronde selesai. Kalau 7 kartu awalnya sudah jadi, ia langsung menang.</li><li>Kalau tumpukan habis, pengambil kartu terakhir membuang 1 kartu, lalu ronde selesai.</li><li>Juara diurutkan dari jumlah nilai kartu yang tidak masuk kombinasi, dari yang terkecil. Susunan terbaik dicarikan otomatis. Nilai yang sama berarti juara yang sama.</li></ul>
<h3>Nilai kartu</h3><ul><li>A = 1</li><li>J, Q, K = 10</li><li>Joker yang tidak bisa masuk kombinasi = ${JOKER_PENALTY}</li><li>Kartu lain sesuai angkanya.</li></ul>
<h3>Poin juara</h3><p>Juara 1 sampai 4 mendapat 5, 3, 1, dan 0 poin. Pemain dengan poin terbanyak menang, sesudah sekian ronde atau begitu ada yang mencapai target. Di Endless poin tidak dihitung.</p>
<h3>Kendali</h3><p>Ketuk tumpukan atau buangan yang menyala di meja untuk mengambil, atau pakai tombolnya. Ketuk kartu di tangan untuk memilih, lalu tekan Buang. Geser kartu untuk menyusunnya sesukamu. Di keyboard: Enter untuk mengambil dari tumpukan atau membuang, B untuk mengambil buangan, panah untuk pindah, Shift + panah untuk menggeser kartu, spasi untuk memilih.</p>`);
