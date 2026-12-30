# Aturan kode Dudumaen

Berlaku untuk semua perubahan kode di repo ini. `bun run verify` harus lulus sebelum push, dan dijalankan lagi oleh Vercel sebelum build.

**Jangan push sebelum iqrom mengonfirmasi**, karena setiap push memicu deploy.

## Format

- Prettier yang mengatur format. Jalankan `bun run format`, jangan merapikan dengan tangan.
- Satu perintah per baris, satu variabel per deklarasi, dan `if`/`for` selalu memakai kurung kurawal.

## Bahasa

- Nama variabel, fungsi, tipe, file, folder, kelas CSS, dan id memakai bahasa Inggris.
- Komentar dan teks yang dibaca pemain memakai bahasa Indonesia.
- Nama khas tidak diterjemahkan: Dudumaen, Kupang, sasando, nama avatar.

## Clean code

- Satu file dan satu fungsi mengerjakan satu hal. ESLint memberi peringatan di atas 300 baris per file dan 60 baris per fungsi.
- Pakai nama yang menjelaskan isinya. Nama satu huruf hanya untuk indeks, koordinat, dan callback pendek.
- Aturan permainan (`engine.js`) murni data: tanpa DOM, tanpa timer, tanpa Svelte.
- Kode yang dipakai lebih dari satu permainan tinggal di `packages/shared`.
- Hindari ternary bertumpuk. Pakai `if` atau fungsi kecil.

## Svelte

- State milik satu komponen memakai `$state` di komponen itu. State permainan ada di kelas pengendali (`*.svelte.ts`). Jangan memakai `svelte/store`.
- Nilai yang bisa dihitung dari nilai lain memakai `$derived`, bukan `$effect`.
- `$effect` hanya untuk menyambung ke luar Svelte (DOM, kanvas, timer), dan harus diberi komentar alasannya. ESLint memeriksanya.
- Situs ini statis (prerender) dan main bersama lewat `/api/room`, jadi tidak ada `+page.server.ts` atau form action.

## Jangan diganti tanpa penerjemah data lama

Situs sudah live. Nama-nama ini tersimpan di browser pemain, di Redis, atau di link yang sudah dibagikan:

- Alamat `/poker-kupang`, `/7-sekop`, pengalihan `/kupang` ke `/poker-kupang` (di `vercel.json`), `/api/room`, link undangan `#KODE`, dan pengalihan `/#KODE`.
- Kunci simpanan browser `pk.*` dan `pk.7sekop.*`, serta awalan Redis `pk:`.
- Nilai `kupang`, `sekop`, dan id arena `pantai`, `sekolah`, `ronda`, `teras`.
- Field keadaan ruang (`S`), tampilan pemain (`View`), dan perintah ke server (`a`, `cek`, `close`, dan seterusnya).
- Kalau field perlu diganti: naikkan `DATA_FORMAT` di `packages/shared/src/room/data-format.js`, lalu tambahkan penerjemahnya seperti `games/seven-spades/src/legacy.js`.
- Id bagian di halaman depan tidak boleh 5 huruf, supaya tidak dikira kode undangan.
