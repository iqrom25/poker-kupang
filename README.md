# Dudumaen

Situs untuk beberapa permainan kartu. Halaman depannya memuat pilihan permainan: Poker Kupang (`/poker-kupang`), 7 Sekop (`/7-sekop`), dan TJ (`/tj`).

## Poker Kupang

Game kartu 3D untuk 4 pemain dengan Three.js. Bisa melawan bot, atau bersama teman lewat kode undangan tanpa akun.

## 7 Sekop

Permainan menyambung kartu dari angka 7 untuk 4 pemain, dengan meja, bot, dan main bersama yang sama. Juara 1 adalah yang nilai kartu tertutupnya terkecil.

## TJ

Permainan ambil dan buang kartu untuk 4 pemain, dengan meja, bot, dan main bersama yang sama. Yang lebih dulu menyusun 7 kartunya menjadi pair dan seri menjadi juara 1.

## Hosting di Vercel

1. Di Vercel, pilih **Add New > Project**, lalu import repo ini. Pengaturan build sudah ada di `vercel.json`, tidak perlu diubah.
2. Buka **Storage** di proyek itu, tambahkan **Upstash for Redis** dari Marketplace, dan hubungkan ke proyek. Variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` terisi otomatis.
3. **Deploy ulang** supaya variabelnya terbaca.

Tanpa langkah 2, mode lawan bot tetap jalan, tapi main bersama belum aktif.

## Obrolan suara

Suara tersambung langsung antar pemain lewat WebRTC, jadi tidak lewat Vercel. Kalau dua pemain tidak bisa tersambung langsung, pemain ketiga yang tersambung ke keduanya otomatis meneruskan suara mereka.

Kalau hanya berdua, atau tidak ada pemain yang bisa meneruskan, dibutuhkan server perantara (TURN). Isi salah satu di Vercel, **Settings > Environment Variables**, lalu **deploy ulang**:

- Penyedia mana pun, misalnya ExpressTURN atau Metered: `TURN_URLS` (boleh beberapa, pisahkan dengan koma), `TURN_USERNAME`, `TURN_CREDENTIAL`.
- Cloudflare (**Realtime > TURN Server**): `TURN_KEY_ID` dan `TURN_KEY_API_TOKEN`.

Brave bisa memblokir sambungan langsung. Tanpa TURN, ubah **WebRTC IP handling policy** ke **Default** di `brave://settings/privacy`, atau pakai browser lain.

## Menjalankan di komputer sendiri

Butuh [Bun](https://bun.sh) 1.4 dan Node.js 22.17 atau lebih baru.

    bun install
    bun run dev      # http://localhost:3000, ruang main bersama disimpan di memori
    bun run test     # aturan, simulasi bot, kocokan, penyaring mic, dan API main bersama
    bun run check    # pemeriksaan tipe TypeScript dan Svelte
    bun run format   # merapikan format semua file dengan Prettier
    bun run lint     # memeriksa aturan kode dengan ESLint
    bun run verify   # format, lint, dan tipe sekaligus, dijalankan juga oleh Vercel sebelum build
    bun run build    # hasilnya di apps/web/build

## Susunan kode

Satu repo untuk semua permainan (monorepo dengan Bun workspaces). Tampilannya Svelte dan SvelteKit, adegan 3D-nya Three.js langsung.

| Folder | Isi |
| --- | --- |
| `apps/web` | Situs Dudumaen: halaman depan (`src/routes/+page.svelte`) dan satu halaman untuk tiap permainan |
| `games/poker-kupang` | Poker Kupang: pengaturan (`config.js`), kombinasi kartu (`combos.js`), jalannya ronde (`engine.js`), bot (`bot.js`, `playout.js`), ruang (`room.js`), pengendali (`game.svelte.ts`), dan tampilannya |
| `games/seven-spades` | 7 Sekop, dengan susunan file yang sama |
| `games/tj` | TJ, dengan susunan file yang sama. Kombinasi kartunya di `combos.js` |
| `apps/character-lab` | Halaman pemeriksa tokoh 3D (wireframe, UV, tulang, ekspresi, cahaya). Tidak ikut situs. Jalankan dengan `bun run --cwd apps/character-lab dev` |
| `packages/shared` | Yang dipakai semua permainan, lihat tabel di bawah |
| `packages/server` | Layanan ruang main bersama, tanpa ketergantungan pada Vercel |
| `api/room.js` | Fungsi Vercel yang menghubungkan layanan itu dengan Redis |

| Isi `packages/shared/src` | Kegunaan |
| --- | --- |
| `cards`, `avatar` | Dek dan kocokan kartu, pilihan avatar |
| `room` | Kursi, kepemilikan, batas waktu, obrolan, poin ronde, dan penyaring pengaturan |
| `client`, `audio` | Sambungan ke server dan simpanan browser, bunyi dan obrolan suara |
| `scene` | Adegan 3D: `scene.js` menyusun bagian di `stage` (meja, kartu, kamera, lawan), `arena` (tempat main), `person` (topi, wajah, dan pakaian tokoh), dan `human` (badan, tulang, sikap, dan ekspresinya) |
| `ui` | Kerangka halaman (`GamePage.svelte`), pengendalinya (`game-controller.svelte.ts`), dan komponen bersama |

Aturan menulis kode di repo ini ada di [CLAUDE.md](CLAUDE.md).

Menambah permainan: buat `games/<nama>`, tambahkan halamannya di `apps/web/src/routes/<nama>`, daftarkan di `api/room.js` dan `packages/shared/src/client/pages.js`, lalu tambahkan satu `<article>` di halaman depan.

Pindah antara halaman depan dan permainan selalu memuat ulang halaman (`data-sveltekit-reload`), karena gaya tampilan keduanya terpisah dan adegan 3D perlu dibersihkan.

## Aturan Poker Kupang

- Ronde 1: semua kartu 3 dibuang, pemegang 4♣ membuka (4♣, 44, atau 456). Ronde berikutnya dibuka juara 1.
- Urutan: 3 sampai K, A, 2, Joker. Satuan, 2 daun, 3 daun, dan seri hanya dilawan bentuk yang sama, lebih besar, dan bergambar sama. Pengecualian: joker dikalahkan 4 daun apa pun. Kalau Hukum 3 nyala, 4 daun 3 hanya bisa melawan joker sebagai empat kartu terakhir.
- Seri minimal 3 kartu, satu gambar, tanpa A dan 2, dilawan seri yang sama panjang.
- Yang skip menunggu sampai meja bersih. Kalau pemilik kartu terakhir sudah habis, pemain di sebelahnya yang membuka.
- Joker merah melawan ♦♥, joker hitam melawan ♣♠. Boleh membuka, kecuali di putaran pertama tiap ronde. 54 kartu dibagi habis, dua pemain acak mendapat 14.
- Joker mati tangan: juara 4 yang masih memegang joker dikurangi 5 poin per joker (bisa diatur 0 sampai 100). Tidak berlaku di endless. Poin bisa menjadi minus.
- Hukum 3: kartu terakhir pemegang 3 harus memuat 3. Kalau punya beberapa, sebagian boleh turun lebih dulu.
- Tidak punya kartu yang bisa melawan: tekan Skip, atau nyalakan Auto skip di pengaturan.
- Batas waktu: lewat waktu otomatis skip. Pembuka tidak bisa skip, jadi kartu satuan terkecilnya yang turun.
- Kocok ulang: sesudah kartu dibagi, pemain tanpa J, Q, K, dan joker punya 10 detik untuk meminta kocok ulang. Kartunya ditunjukkan ke semua pemain 5 detik, lalu dibagi lagi untuk ronde yang sama, tanpa batas berapa kali. Dicek sebelum kartu 3 dibuang dan sebelum hukuman. Bisa dimatikan.
- Level bot: easy, medium, atau hard. Hard menebak kartu lawan dari kartu yang belum keluar lalu mensimulasikan sisa ronde, tanpa mengintip. Pemain yang terputus dimainkan bot medium.
- Pemilik ruang bisa mereset ruang ke lobby. Kalau ia keluar, kepemilikan pindah ke pemain berikutnya. Kalau tidak ada manusia lagi, ruang langsung dihapus.
- Hukuman: juara 1 dibagi 1 kartu lebih sedikit dan juara 4 lebih banyak 1, lalu juara 4 memberi kartu terbesarnya.

## Aturan 7 Sekop

- 52 kartu tanpa joker, 13 tiap pemain. Pemegang 7♠ membuka dengan kartu itu, lalu giliran searah jarum jam.
- Tiap giliran satu kartu: menyambung susunan naik atau turun, atau membuka gambar lain dengan 7. Menutup kartu hanya boleh kalau tidak ada yang bisa turun. Isi kartu yang ditutup rahasia, jumlahnya terlihat.
- A menutup di bawah 2 atau di atas K. Letak A pertama wajib diikuti A lain di ronde itu. Begitu A turun, gambar itu selesai: sisi seberangnya tidak bisa disambung lagi.
- Habis tanpa pernah menutup: ronde langsung berakhir, dan kartu di tangan pemain lain ikut dihitung. Kalau pernah menutup, ronde lanjut sampai semua kartu habis.
- Nilai kartu: 7 = 100, 8 = 80, 6 = 60, K 13, Q 12, J 11, A 15 (tutup atas) atau 1 (tutup bawah, atau belum ada A yang turun), lainnya sesuai angka. Semuanya ada di `CARD_PENALTY` dan `ACE_PENALTY` di `games/seven-spades/src/engine.js`.
- Juara ronde diurutkan dari nilai kartu tertutup yang terkecil, lalu mendapat 5, 3, 1, 0 poin (atau 1 poin untuk juara 1 saja), sama seperti Poker Kupang. Nilai yang sama berarti juara dan poin yang sama, dan urutan berikutnya dilewati.
- Permainan berakhir sesudah sekian ronde, saat ada yang mencapai target poin, atau endless (tanpa poin). Poin terbanyak menang.
- Lewat batas waktu: satu kartu dimainkan otomatis.

## Pre-move

Di Poker Kupang dan 7 Sekop, pemain bisa menyiapkan langkah sebelum gilirannya. Langkah itu hanya disimpan di browsernya (`packages/shared/src/ui/pre-move.svelte.ts`), lalu dikirim sebagai langkah biasa sekitar 1 detik sesudah gilirannya tiba. Aturan sahnya ada di `pre-move.js` tiap permainan. Langkah yang tidak sah lagi batal, tidak pernah diganti langkah lain.

## Aturan TJ

- 7 kartu tiap pemain, 1 kartu dibuka di tengah, dan 23 kartu menjadi tumpukan. Tiga kartu lain yang seangka dengan kartu terbuka menjadi joker. Kartu terbuka tidak bisa diambil.
- Tiap giliran: ambil 1 kartu dari tumpukan atau dari buangan pemain tepat sebelumnya, lalu buang 1. Kartu yang baru diambil dari buangan tidak bisa langsung dibuang lagi.
- Pair: 3 atau 4 kartu berangka sama. Seri: minimal 3 kartu berurutan dan segambar. A hanya di bawah (A-2-3). Joker menjadi kartu apa saja, boleh lebih dari satu dalam satu kombinasi.
- Ronde selesai begitu ketujuh kartu seorang pemain masuk kombinasi sesudah ia membuang, atau langsung kalau 7 kartu awalnya sudah jadi. Kalau tumpukan habis, pengambil terakhir membuang 1 kartu, lalu ronde selesai.
- Nilai kartu yang tidak masuk kombinasi: A = 1, J/Q/K = 10, joker = 15, lainnya sesuai angka. Susunan terbaik dicari otomatis. Juara diurutkan dari jumlah terkecil, dan nilai yang sama berarti juara yang sama.
- Pembuka ronde pertama diundi, sesudah itu juara 1 ronde sebelumnya. Kalau juara 1 lebih dari satu, diundi di antara mereka.
- Pengaturan "Joker boleh dibuang": kalau mati, joker harus disimpan sampai ronde selesai.
- Pengaturan "Hafalkan joker" (bawaannya mati): joker terlihat 5 detik di awal ronde sebelum ada yang jalan (fase `peek`, dengan hitungan besar di tengah layar), lalu ditutup sampai ronde selesai. Selama itu server tidak mengirim kartunya, dan joker selalu boleh dibuang supaya penolakan tidak membocorkannya. Bot selalu ingat jokernya.
- Poin dan akhir permainan sama seperti 7 Sekop. Lewat batas waktu, langkah itu dijalankan otomatis.

## Gambar kartu

`packages/shared/assets/cards.webp` berisi 52 kartu, 2 joker, dan punggungnya dalam satu gambar. Untuk menggantinya, siapkan gambar tiap kelompok lalu jalankan `tools/cards.py` (petunjuk ada di dalamnya).

## Tokoh 3D

`packages/shared/assets/human` berisi model manusia dan teksturnya, dibuat dari data MakeHuman (CC0) dengan `tools/human.py` (petunjuk ada di dalamnya). Satu badan pria dan satu badan wanita dipakai untuk semua avatar.

Gambar tokoh di halaman depan (`apps/web/src/images/person-*.webp` dan `people-at-table.webp`) dipotret di `apps/character-lab/home-images.html`. Gambar tempat (`place-*.webp` dan `packages/shared/assets/arena-*.webp`) dipotret dengan `arenaShot` di adegan permainan. Buat ulang semuanya kalau tokohnya berubah.
