# Dudumain

Situs untuk beberapa permainan kartu. Halaman depannya memuat pilihan permainan, dan permainan pertamanya Poker Kupang (`/kupang`).

## Poker Kupang

Game kartu 3D untuk 4 pemain dengan Three.js. Bisa melawan bot, atau bersama teman lewat kode undangan tanpa akun.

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

Butuh Node.js 20.11 atau lebih baru, tanpa `npm install`.

    npm start   # http://localhost:3000, ruang disimpan di memori
    npm test    # aturan, simulasi bot, dan API main bersama

## Susunan kode

| File | Isi |
| --- | --- |
| `public/index.html`, `css/depan.css` | Halaman depan Dudumain: pilihan permainan, cara main, main bareng, tempat main, tanya jawab. Permainan baru ditambahkan sebagai satu `<article>` dengan halamannya sendiri |
| `public/kupang.html`, `css/style.css` | Halaman Poker Kupang |
| `public/js/engine.js` | Semua aturan permainan dan pengaturan |
| `public/js/bot.js` | Cara bot memilih kartu |
| `public/js/room.js` | Kursi, giliran bot, batas waktu; dipakai browser dan server |
| `public/js/scene.js`, `cards.js` | Panggung 3D dan gambar kartu |
| `public/js/arena.js` | Empat arena: pantai, sekolah, pos ronda, teras rumah |
| `public/js/chat.js` | Chat dan emot saat main bersama |
| `public/js/voice.js` | Obrolan suara: mic, audio, dan sambungan antar pemain |
| `public/js/miccore.js`, `micworklet.js` | Penyaring mic: RNNoise membuang bising, gerbang menahan gema speaker, penguat menyamakan kerasnya suara |
| `public/js/pile.js` | Letak kartu di tumpukan meja |
| `public/js/avatar.js`, `person.js` | Pilihan avatar dan pembuat tokoh 3D |
| `public/js/main.js`, `net.js` | Tampilan dan sambungan ke server |
| `api/room.js` | Fungsi Vercel: menyimpan ruang di Redis dan memeriksa setiap langkah |

## Aturan yang dipakai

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

## Gambar kartu

`public/img/cards.webp` berisi 52 kartu, 2 joker, dan punggungnya dalam satu gambar. Untuk menggantinya, siapkan gambar tiap kelompok lalu jalankan `tools/cards.py` (petunjuk ada di dalamnya).
