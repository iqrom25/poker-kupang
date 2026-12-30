// Isi dialog Pengaturan, ringkasannya, dan teks Cara main.
import { ARENAS } from './engine.js';
import { endText, suitHtml, type SettingOption } from '@dudumain/shared/ui/setting-options.ts';
import type { Cfg } from './types.ts';

export const OPTS: SettingOption<keyof Cfg>[] = [
  ['arena', 'Arena', ARENAS as [string, string][], ''],
  [
    'law3',
    'Hukum 3',
    null,
    'Pemegang kartu 3 harus menutup dengan kartu 3, sendiri atau dalam kombinasi. Kalau punya beberapa, sebagian boleh turun lebih dulu.'
  ],
  [
    'joker',
    'Pakai 2 joker',
    null,
    'Joker merah melawan ♦ dan ♥, joker hitam melawan ♣ dan ♠, hanya untuk satuan. Joker hanya kalah oleh 4 daun. 54 kartu dibagi habis: dua pemain acak mendapat 14.'
  ],
  [
    'dead',
    'Joker mati tangan',
    [
      [5, '−5'],
      [10, '−10'],
      [0, 'Tanpa minus']
    ],
    'Juara 4 yang masih memegang joker saat ronde selesai dikurangi poinnya. Kalau memegang dua joker, minusnya dua kali.'
  ],
  [
    'clean',
    'Mode 2 daun',
    [
      [false, 'Kotor'],
      [true, 'Bersih']
    ],
    'Bersih: 2 daun harus sewarna. Kotor: 2 daun boleh beda warna.'
  ],
  [
    'penalty',
    'Hukuman juara 4',
    null,
    'Juara 4 memberi kartu terbesarnya ke juara 1 di awal ronde berikutnya. Jumlah kartu tetap seimbang.'
  ],
  [
    'redeal',
    'Kocok ulang',
    null,
    'Pemain yang tidak mendapat J, Q, K, atau joker boleh minta kocok ulang sebelum ronde dimulai. Kartunya ditunjukkan ke semua pemain dulu.'
  ],
  [
    'autoSkip',
    'Auto skip',
    null,
    'Langsung skip kalau tidak ada kartu yang bisa melawan. Lawan jadi lebih mudah menebak bahwa kamu tidak punya kartunya.'
  ],
  [
    'hint',
    'Tombol Saran',
    null,
    'Tombol yang memilihkan kartu untukmu saat giliranmu. Berlaku untuk semua pemain di meja.'
  ],
  [
    'bot',
    'Level bot',
    [
      ['easy', 'Easy'],
      ['medium', 'Medium'],
      ['hard', 'Hard']
    ],
    'Easy: pemula, sering salah langkah. Medium: bermain wajar. Hard: menghitung kartu yang sudah keluar, tanpa mengintip kartumu.'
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
    ''
  ],
  [
    'points',
    'Hitung poin',
    [
      ['rank', '5 · 3 · 1 · 0'],
      ['win', 'Juara 1 saja, 1 poin']
    ],
    ''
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
    'Hanya berlaku kalau ada lebih dari satu pemain manusia. Lewat waktu, giliran otomatis skip. Kalau sedang membuka, kartu terkecil yang turun.'
  ]
];

export const cfgText = (c: Cfg) =>
  [
    ARENAS.find((a) => a[0] === c.arena)?.[1],
    c.law3 && 'Hukum 3',
    c.joker && (c.dead && c.end !== 'endless' ? `Joker (mati −${c.dead})` : 'Joker'),
    c.clean ? 'Bersih' : 'Kotor',
    c.penalty && 'Hukuman',
    c.redeal && 'Kocok ulang',
    'Bot ' + c.bot,
    c.end !== 'endless' && (c.points === 'win' ? 'Poin juara 1' : 'Poin 5-3-1-0'),
    endText(c)
  ]
    .filter(Boolean)
    .join(' · ');

export const RULES_HTML =
  suitHtml(`<h3>Tujuan</h3><p>Empat pemain berlomba menghabiskan kartu untuk menjadi juara 1 sampai 4.</p>
<h3>Jalannya permainan</h3><ul><li>Di ronde pertama semua kartu 3 dibuang, lalu pemegang 4♣ membuka. 4♣ boleh keluar sendiri atau dalam kombinasi, misalnya 44 atau 456.</li><li>Kalau setelah kartu dibagi kamu tidak punya J, Q, K, atau joker, kamu boleh minta kocok ulang dalam 10 detik. Kartumu ditunjukkan ke semua pemain, lalu semua kartu dikocok dan dibagi lagi. Bisa dimatikan di Pengaturan.</li><li>Giliran berjalan searah jarum jam. Lawan kartu di meja dengan kartu yang lebih besar dan bergambar sama, atau skip.</li><li>Kalau tidak punya kartu yang bisa melawan, tekan Skip. Bisa dibuat otomatis lewat Auto skip di Pengaturan.</li><li>Pemain yang skip menunggu sampai meja bersih.</li><li>Kalau tidak ada yang melawan, pemilik kartu terakhir bebas membuka lagi. Kalau kartunya sudah habis, pemain di sebelahnya yang membuka.</li><li>Ronde selanjutnya dibuka juara 1 dengan kartu apa saja.</li></ul>
<h3>Urutan kartu</h3><p>3 sampai K, lalu A, 2, dan Joker. Joker merah melawan ♦ dan ♥, joker hitam melawan ♣ dan ♠. Joker boleh membuka, kecuali di putaran pertama ronde. Kalau main pakai poin, juara 4 yang masih memegang joker saat ronde selesai kena minus. Besarnya bisa diatur, awalnya 5 poin per joker. Joker hanya bisa dilawan dengan 4 daun, dan 4 daun itu hanya bisa dilawan 4 daun yang lebih besar. Kalau Hukum 3 nyala, 4 daun 3 hanya bisa melawan joker saat kartumu tersisa empat kartu 3 itu.</p>
<h3>Kombinasi</h3><ul><li>2 daun: dua kartu senilai</li><li>3 daun: tiga kartu senilai</li><li>Seri: minimal tiga kartu berurutan segambar, paling tinggi K</li><li>4 daun: empat kartu senilai</li></ul><p>Kombinasi dilawan kombinasi sejenis yang lebih besar dan bergambar sama. Contoh: 5♣5♦ dilawan 8♣8♦. Seri dilawan seri dengan jumlah kartu yang sama.</p>
<h3>Siapkan langkah</h3><p>Sambil menunggu, pilih kartu lalu tekan Siapkan, atau tekan Skip. Langkah itu jalan sendiri begitu giliranmu tiba, dan pemain lain tidak tahu. Kamu bisa membatalkannya sebelum jalan. Kalau sudah tidak sah, langkahnya batal dan kamu memilih seperti biasa.</p>
<h3>Kendali</h3><p>Ketuk kartu untuk memilih. Geser kartu untuk menyusunnya sesukamu, lalu tekan tombol Urut kalau ingin rapi otomatis lagi. Di keyboard: panah untuk pindah, Shift + panah untuk menggeser kartu, spasi untuk memilih, Enter untuk main, S untuk skip.</p>`);
