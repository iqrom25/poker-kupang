// Isi dialog Pengaturan, ringkasannya, dan teks Cara main.
import { ARENAS, POIN, POIN_A } from './engine.js';
import { suitHtml, type Pilihan } from '@dudumain/bersama/ui/pilihan.ts';
import type { Cfg } from './types.ts';

export const OPTS: Pilihan<keyof Cfg>[] = [
  ['arena', 'Arena', ARENAS as [string, string][], ''],
  ['end', 'Permainan berakhir', [['rounds', 'Jumlah ronde'], ['points', 'Batas poin'], ['endless', 'Endless']], 'Poin tiap ronde dijumlah, dan total terkecil yang menang. Di Endless, juara ditentukan per ronde saja tanpa dijumlah.'],
  ['rounds', 'Jumlah ronde', [[1, '1'], [3, '3'], [5, '5'], [10, '10']], ''],
  ['target', 'Batas poin', [[100, '100'], [200, '200'], [300, '300'], [500, '500']], 'Permainan selesai begitu ada pemain yang totalnya mencapai batas ini.'],
  ['bot', 'Level bot', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'Easy: pemula, sering salah langkah. Medium: bermain wajar. Hard: menebak kartu lawan dari langkah mereka, tanpa mengintip kartumu.'],
  ['hint', 'Tombol Saran', null, 'Tombol yang memilihkan kartu untukmu saat giliranmu. Berlaku untuk semua pemain di meja.'],
  ['timer', 'Batas waktu giliran', [[15, '15 dtk'], [30, '30 dtk'], [60, '60 dtk'], [0, 'Tanpa batas']], 'Hanya berlaku kalau ada lebih dari satu pemain manusia. Lewat waktu, kartumu dimainkan otomatis.']
];

export const cfgText = (c: Cfg) => [ARENAS.find(a => a[0] === c.arena)?.[1], 'Bot ' + c.bot, c.end === 'rounds' ? c.rounds + ' ronde' : c.end === 'points' ? 'Sampai ' + c.target + ' poin' : 'Endless'].filter(Boolean).join(' · ');

export const ATURAN = suitHtml(`<h3>Tujuan</h3><p>Kumpulkan poin sesedikit mungkin. Poin datang dari kartu yang terpaksa kamu tutup.</p>
<h3>Jalannya permainan</h3><ul><li>52 kartu dibagi rata, 13 kartu tiap pemain, tanpa joker.</li><li>Pemegang 7♠ membuka dengan kartu itu. Giliran berjalan searah jarum jam.</li><li>Saat giliranmu, turunkan satu kartu yang menyambung susunan di meja, naik atau turun, dengan gambar yang sama. Sesudah 7♠ berarti 6♠ atau 8♠.</li><li>Kamu juga boleh membuka gambar lain dengan kartu 7.</li><li>Kalau tidak ada yang bisa turun, tutup satu kartu pilihanmu. Kartu itu dihitung di akhir ronde. Pemain lain hanya melihat jumlahnya. Selama masih ada kartu yang bisa turun, kamu tidak boleh menutup.</li></ul>
<h3>Kartu A</h3><p>A adalah kartu penutup. Ada dua cara: tutup bawah, sesudah 2, atau tutup atas, sesudah K. Cara yang dipakai A pertama harus diikuti A gambar lain sampai ronde selesai.</p><p>Begitu A turun, gambar itu selesai. Sisi seberangnya tidak bisa disambung lagi, jadi sisa kartunya di tangan pemain hanya bisa ditutup.</p>
<h3>Akhir ronde</h3><ul><li>Kalau ada pemain yang kartunya habis tanpa pernah menutup, ronde langsung berakhir. Kartu yang masih dipegang pemain lain mati dan ikut dihitung.</li><li>Kalau pernah menutup, permainan lanjut sampai semua kartu habis.</li><li>Juara diurutkan dari poin terkecil. Poin yang sama berarti juara yang sama.</li></ul>
<h3>Poin kartu</h3><ul><li>7 = ${POIN[7]}, 8 = ${POIN[8]}, 6 = ${POIN[6]}</li><li>K = ${POIN[13]}, Q = ${POIN[12]}, J = ${POIN[11]}</li><li>A = ${POIN_A.atas} kalau tutup atas, ${POIN_A.bawah} kalau tutup bawah. Kalau belum ada A yang turun, ${POIN_A.belum}.</li><li>Kartu lain sesuai angkanya.</li></ul>
<h3>Kendali</h3><p>Ketuk kartu untuk memilih, lalu tekan Turunkan atau Tutup kartu. Geser kartu untuk menyusunnya sesukamu. Di keyboard: panah untuk pindah, Shift + panah untuk menggeser kartu, spasi untuk memilih, Enter untuk main.</p>`);
