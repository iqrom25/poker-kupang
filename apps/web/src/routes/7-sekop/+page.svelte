<script lang="ts">
  import SevenSpades from '@dudumain/seven-spades/SevenSpades.svelte';
</script>

<svelte:head>
  <title>Dudumain</title>
  <meta
    name="claude:search"
    content="Game kartu 3D 7 Sekop untuk empat pemain, melawan bot atau bersama teman lewat kode undangan. Pemain menyambung kartu naik dan turun dari angka 7 di tiap gambar, dan menutup kartu kalau tidak bisa jalan. Nilai kartu tertutup terkecil menjadi juara. Mirip Sevens, Fan Tan, atau Parliament."
  />
  <meta
    name="description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
  <meta property="og:site_name" content="Dudumain" /><meta
    property="og:title"
    content="Kamu diajak main kartu di Dudumain"
  /><meta property="og:type" content="website" />
  <meta
    property="og:description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
</svelte:head>

<SevenSpades />
