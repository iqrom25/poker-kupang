// Isi dialog Pengaturan, ringkasannya, dan teks Cara main.
import { ARENAS, CARD_PENALTY, ACE_PENALTY } from './engine.js';
import { endText, suitHtml, type SettingOption } from '@dudumain/shared/ui/setting-options.ts';
import type { Cfg } from './types.ts';

export const OPTS: SettingOption<keyof Cfg>[] = [
  ['arena', 'Arena', ARENAS as [string, string][], ''],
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
    'Easy: pemula, sering salah langkah. Medium: bermain wajar. Hard: menebak kartu lawan dari langkah mereka, tanpa mengintip kartumu.'
  ],
  [
    'hint',
    'Tombol Saran',
    null,
    'Tombol yang memilihkan kartu untukmu saat giliranmu. Berlaku untuk semua pemain di meja.'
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
    'Hanya berlaku kalau ada lebih dari satu pemain manusia. Lewat waktu, kartumu dimainkan otomatis.'
  ]
];

export const cfgText = (c: Cfg) =>
  [
    ARENAS.find((a) => a[0] === c.arena)?.[1],
    'Bot ' + c.bot,
    c.end !== 'endless' && (c.points === 'win' ? 'Poin juara 1' : 'Poin 5-3-1-0'),
    endText(c)
  ]
    .filter(Boolean)
    .join(' · ');

export const RULES_HTML =
  suitHtml(`<h3>Tujuan</h3><p>Habiskan kartu tanpa menutup, atau tutup kartu yang nilainya sekecil mungkin. Yang nilainya terkecil menjadi juara 1.</p>
<h3>Jalannya permainan</h3><ul><li>52 kartu dibagi rata, 13 kartu tiap pemain, tanpa joker.</li><li>Pemegang 7♠ membuka dengan kartu itu. Giliran berjalan searah jarum jam.</li><li>Saat giliranmu, turunkan satu kartu yang menyambung susunan di meja, naik atau turun, dengan gambar yang sama. Sesudah 7♠ berarti 6♠ atau 8♠.</li><li>Kamu juga boleh membuka gambar lain dengan kartu 7.</li><li>Kalau tidak ada yang bisa turun, tutup satu kartu pilihanmu. Kartu itu dihitung di akhir ronde. Pemain lain hanya melihat jumlahnya. Selama masih ada kartu yang bisa turun, kamu tidak boleh menutup.</li></ul>
<h3>Kartu A</h3><p>A adalah kartu penutup. Ada dua cara: tutup bawah, sesudah 2, atau tutup atas, sesudah K. Cara yang dipakai A pertama harus diikuti A gambar lain sampai ronde selesai.</p><p>Begitu A turun, gambar itu selesai: kartunya dibalik dan hanya A yang terbuka. A diletakkan di ujung atas tumpukan kalau tutup atas, dan di ujung bawah kalau tutup bawah. Keterangan di atas tombol juga mengingatkan cara tutupnya sampai ronde selesai. Sisi seberangnya tidak bisa disambung lagi, jadi sisa kartunya di tangan pemain hanya bisa ditutup.</p>
<h3>Akhir ronde</h3><ul><li>Kalau ada pemain yang kartunya habis tanpa pernah menutup, ronde langsung berakhir. Kartu yang masih dipegang pemain lain mati dan ikut dihitung.</li><li>Kalau pernah menutup, permainan lanjut sampai semua kartu habis.</li><li>Juara diurutkan dari jumlah nilai kartu yang terkecil. Nilai yang sama berarti juara yang sama.</li></ul>
<h3>Poin juara</h3><p>Juara 1 sampai 4 mendapat 5, 3, 1, dan 0 poin. Pemain dengan poin terbanyak menang, sesudah sekian ronde atau begitu ada yang mencapai target. Kalau dua pemain sama-sama juara 1, keduanya mendapat 5 poin, dan berikutnya juara 3. Di Endless poin tidak dihitung.</p>
<h3>Nilai kartu</h3><ul><li>7 = ${CARD_PENALTY[7]}, 8 = ${CARD_PENALTY[8]}, 6 = ${CARD_PENALTY[6]}</li><li>K = ${CARD_PENALTY[13]}, Q = ${CARD_PENALTY[12]}, J = ${CARD_PENALTY[11]}</li><li>A = ${ACE_PENALTY.high} kalau tutup atas, ${ACE_PENALTY.low} kalau tutup bawah. Kalau belum ada A yang turun, ${ACE_PENALTY.none}.</li><li>Kartu lain sesuai angkanya.</li></ul>
<h3>Siapkan langkah</h3><p>Sambil menunggu, pilih kartu lalu tekan Siapkan. Kalau belum ada kartumu yang bisa turun, tombolnya menjadi Siapkan tutup. Langkah itu jalan sendiri begitu giliranmu tiba, dan pemain lain tidak tahu. Kamu bisa membatalkannya sebelum jalan. Kalau sudah tidak sah, langkahnya batal dan kamu memilih seperti biasa.</p>
<h3>Kendali</h3><p>Ketuk kartu untuk memilih, lalu tekan Turunkan atau Tutup kartu. Geser kartu untuk menyusunnya sesukamu. Di keyboard: panah untuk pindah, Shift + panah untuk menggeser kartu, spasi untuk memilih, Enter untuk main.</p>`);
