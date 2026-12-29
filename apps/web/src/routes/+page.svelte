<script lang="ts">
  import '../depan.css';
  import { cekRuang, normCode } from '@dudumain/bersama/net.js';
  import { halaman } from '@dudumain/bersama/halaman.js';
  import duduk1 from '../gambar/duduk-1.webp';
  import duduk2 from '../gambar/duduk-2.webp';
  import duduk3 from '../gambar/duduk-3.webp';
  import duduk4 from '../gambar/duduk-4.webp';
  import duduk5 from '../gambar/duduk-5.webp';
  import pantai from '../gambar/tempat-pantai.webp';
  import ronda from '../gambar/tempat-ronda.webp';
  import teras from '../gambar/tempat-teras.webp';
  import sekolah from '../gambar/tempat-sekolah.webp';

  const BENTUK = [
    ['Satuan', '5♠', 'K♠'],
    ['2 daun', '5♣ 5♦', '8♣ 8♦'],
    ['3 daun', '6♦ 6♣ 6♥', 'J♦ J♣ J♥'],
    ['Seri', '4♣ 5♣ 6♣', '9♣ 10♣ J♣'],
    ['4 daun', '7♦ 7♣ 7♥ 7♠', 'Q♦ Q♣ Q♥ Q♠']
  ];
  const TEMPAT = [
    [pantai, 'Meja kartu di tepi pantai saat matahari terbenam', 'Pinggir pantai'],
    [ronda, 'Meja kartu di pos ronda pada malam hari', 'Pos ronda'],
    [teras, 'Meja kartu di teras rumah', 'Teras rumah'],
    [sekolah, 'Meja kartu di ruang kelas', 'Sekolah']
  ];
  const RUANG: [string, string, string, boolean][] = [
    [duduk3, 'Kamu', 'Pemilik ruang', true],
    [duduk4, 'Temanmu', 'Siap', true],
    [duduk1, 'Tante Meri', 'Bot', false],
    [duduk5, 'Kaka Ento', 'Bot', false]
  ];
  const TANYA = [
    [
      'Apa itu Dudumain?',
      'Tempat main kartu di browser, sendiri lawan bot atau bareng teman. Sekarang ada Poker Kupang dan 7 Sekop. Permainan kartu lain menyusul.'
    ],
    [
      'Apakah pakai uang?',
      'Tidak. Mainnya gratis, tanpa uang dan tanpa taruhan. Poin di dalam game hanya untuk menentukan juara.'
    ],
    [
      'Perlu daftar atau pasang aplikasi?',
      'Tidak. Buka lewat browser di HP atau laptop, isi nama, lalu main.'
    ],
    [
      'Bisa main kalau temannya kurang dari empat?',
      'Bisa. Kursi yang kosong diisi bot. Kalau ada teman yang keluar di tengah permainan, bot melanjutkan kartunya.'
    ],
    [
      'Aturan di tempat kami sedikit beda. Bisa diubah?',
      'Sebagian bisa. Di Pengaturan Poker Kupang kamu bisa menyalakan joker, Hukum 3, atau hukuman juara 4, dan mengatur jumlah ronde, target poin, serta level bot. Di 7 Sekop kamu bisa mengatur jumlah ronde, target poin, dan level bot.'
    ]
  ];

  // Link undangan lama berbentuk /#KODE, saat Poker Kupang masih di halaman depan. Dijalankan sebelum halaman digambar.
  const LINK_LAMA = `<script>if (/^#[a-z0-9]{5}$/i.test(location.hash)) location.replace('./kupang' + location.hash);<\/script>`;

  // Letak kartu di gambar/kartu-kecil.webp, urutannya sama dengan packages/bersama/src/deck.js.
  const NILAI = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const letak = (k: string) => {
    const n = NILAI.indexOf(k.slice(0, -1)) * 4 + '♦♣♥♠'.indexOf(k.slice(-1));
    return `--x:${n % 8};--y:${n >> 3}`;
  };

  let kode = $state('');
  let pesan = $state('');
  let sibuk = $state(false);
  let isian: HTMLInputElement;
  // Server yang tahu kode itu milik permainan apa.
  async function gabung(e: SubmitEvent) {
    e.preventDefault();
    const k = normCode(kode);
    if (sibuk) {
      return;
    }
    if (k.length !== 5) {
      pesan = 'Kode undangan terdiri dari 5 huruf atau angka.';
      isian.focus();
      return;
    }
    sibuk = true;
    pesan = 'Mencari ruang…';
    try {
      location.href = `./${halaman(await cekRuang(k))}#${k}`;
      pesan = '';
    } catch (err) {
      pesan = window.claude
        ? 'Main bersama aktif sesudah situs ini di-hosting.'
        : (err as Error).message;
    }
    sibuk = false;
  }
</script>

<svelte:head>
  <title>Dudumain</title>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- skrip tetap yang ditulis di atas -->
  {@html LINK_LAMA}
  <meta
    name="claude:search"
    content="Halaman depan Dudumain, tempat main kartu gratis di browser. Pemain memilih permainan, yaitu Poker Kupang atau 7 Sekop dalam 3D untuk empat orang melawan bot atau teman, atau memasukkan kode undangan, lalu membaca cara main, cara mengajak teman, tempat main, dan tanya jawab. Tokoh berbusana tenun NTT duduk di balik meja bertaplak merah dengan latar jingga."
  />
  <meta
    name="description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
  <meta property="og:site_name" content="Dudumain" /><meta
    property="og:title"
    content="Dudumain"
  /><meta property="og:type" content="website" />
  <meta
    property="og:description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
  <meta name="theme-color" content="#ef8a55" />
</svelte:head>

{#snippet kartu(isi: string, urut = false)}
  <div class={['k', { urut }]} role="img" aria-label={isi}>
    {#each isi.split(' ') as k (k)}<i style={letak(k)}></i>{/each}
  </div>
{/snippet}

<header>
  <nav aria-label="Isi halaman">
    <a href="#cara">Cara main</a><a href="#bareng">Main bareng</a><a href="#tempat">Tempat</a><a
      href="#tanya"
    >
      Tanya jawab
    </a>
  </nav>
  <h1>Dudumain</h1>
  <p>Duduk dulu, baru main kartu.</p>
  <div id="orang" aria-hidden="true">
    {#each [duduk1, duduk2, duduk3, duduk4, duduk5] as src (src)}<img {src} alt="" />{/each}
  </div>
</header>
<main>
  <section id="main">
    <!-- Permainan baru: tambah satu <article> di sini, dengan halamannya sendiri seperti routes/kupang. Alamatnya dicatat di packages/bersama/src/halaman.js -->
    <article>
      <div class="kartu" aria-hidden="true"><i></i><i></i><i></i></div>
      <div>
        <h2>Poker Kupang</h2>
        <p>Habiskan kartumu lebih dulu dari tiga lawan. Main berempat, kursi kosong diisi bot.</p>
        <a class="main" href="./kupang" data-sveltekit-reload>Main Poker Kupang</a>
      </div>
    </article>
    <article>
      <div class="kartu tujuh" aria-hidden="true">
        {#each ['6♠', '7♠', '8♠'] as k (k)}<i style={letak(k)}></i>{/each}
      </div>
      <div>
        <h2>7 Sekop</h2>
        <p>
          Sambung kartu naik dan turun dari angka 7. Yang tidak bisa jalan harus menutup kartu, dan
          nilai kartu tertutup terkecil jadi juara.
        </p>
        <a class="main" href="./7-sekop" data-sveltekit-reload>Main 7 Sekop</a>
      </div>
    </article>
    <form id="undangan" onsubmit={gabung}>
      <label for="kode">Diajak teman?</label>
      <p id="ket">Masukkan kode undangan darinya.</p>
      <div>
        <input
          id="kode"
          bind:this={isian}
          bind:value={kode}
          oninput={() => (pesan = '')}
          maxlength="7"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          placeholder="ABCDE"
          aria-describedby="ket pesan"
        /><button disabled={sibuk}>Gabung</button>
      </div>
      <p id="pesan" role="alert">{pesan}</p>
    </form>
  </section>

  <section id="cara">
    <h2>Cara main Poker Kupang</h2>
    <p>Kartu dibagi rata ke empat pemain. Yang habis duluan jadi juara 1, yang terakhir juara 4.</p>
    <h3>Urutan kartu</h3>
    <p>
      Kartu 3 paling kecil dan 2 paling besar. Joker lebih besar lagi, kalau dinyalakan di
      Pengaturan.
    </p>
    {@render kartu('3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ J♥ Q♥ K♥ A♥ 2♥', true)}
    <h3>Yang boleh diturunkan</h3>
    <p>
      Lawan dengan bentuk yang sama, lebih besar, dan bergambar sama. Tidak punya? Skip dulu sampai
      meja bersih.
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Bentuk</th><th scope="col">Contoh</th><th scope="col">
            Bisa dilawan dengan
          </th>
        </tr>
      </thead>
      <tbody>
        {#each BENTUK as [nama, contoh, lawan] (nama)}
          <tr>
            <th scope="row">{nama}</th><td>{@render kartu(contoh)}</td><td>
              {@render kartu(lawan)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p>
      Kalau tidak ada yang bisa melawan, pemilik kartu terakhir bebas menurunkan apa saja. Aturan
      lengkapnya ada di tombol Cara main di dalam game.
    </p>
  </section>

  <section id="cara7">
    <h2>Cara main 7 Sekop</h2>
    <p>
      Kartu dibagi rata, lalu pemegang 7♠ membuka. Bergiliran, tiap pemain menurunkan satu kartu.
    </p>
    <div class="langkah">
      <div>
        <h3>Sambung</h3>
        <p>
          Lanjutkan susunan di meja, naik atau turun, dengan gambar yang sama. Kartu 7 boleh membuka
          gambar baru.
        </p>
        {@render kartu('5♠ 6♠ 7♠ 8♠ 9♠')}
      </div>
      <div>
        <h3>Tutup</h3>
        <p>
          Tidak ada yang bisa turun? Tutup satu kartu. Isinya rahasia, dan nilainya dihitung di
          akhir ronde.
        </p>
        {@render kartu('3♦')}
      </div>
      <div>
        <h3>Akhiri dengan A</h3>
        <p>
          A turun sesudah 2 atau sesudah K, dan gambar itu langsung selesai. Pilihan A pertama harus
          diikuti A gambar lain.
        </p>
        {@render kartu('Q♥ K♥ A♥')}
      </div>
    </div>
    <p>
      Habis tanpa pernah menutup kartu? Ronde langsung berakhir, dan sisa kartu lawan ikut dihitung.
      Nilai terbesar ada di 7 (100), 8 (80), dan 6 (60). Jumlah nilai terkecil jadi juara 1.
    </p>
  </section>

  <section id="bareng">
    <div>
      <h2>Main bareng teman</h2>
      <ol>
        <li>
          <b>Buat ruang.</b> Buka permainannya, isi nama, pilih avatar, lalu tekan Buat ruang bersama
          teman.
        </li>
        <li>
          <b>Kirim undangan.</b> Tekan Salin undangan dan tempel di grup kalian. Isinya link dan kode
          ruang.
        </li>
        <li><b>Mulai.</b> Tidak perlu menunggu berempat, karena bot mengisi kursi yang kosong.</li>
      </ol>
      <p>Sambil main, kalian bisa kirim chat dan emot, atau menyalakan mic untuk ngobrol.</p>
    </div>
    <div id="ruang" role="img" aria-label="Contoh ruang berisi dua teman dan dua bot">
      <p>Contoh ruang</p>
      <ul>
        {#each RUANG as [src, nama, ket, ada] (nama)}<li class={{ ada }}>
            <img {src} alt="" loading="lazy" /><b>{nama}</b><span>{ket}</span>
          </li>{/each}
      </ul>
    </div>
  </section>

  <section id="tempat">
    <h2>Pilih tempat mainnya</h2>
    <div>
      {#each TEMPAT as [src, alt, nama] (nama)}<figure>
          <img {src} {alt} loading="lazy" width="800" height="512" />
          <figcaption>{nama}</figcaption>
        </figure>{/each}
    </div>
  </section>

  <section id="tanya">
    <h2>Tanya jawab</h2>
    <div>
      {#each TANYA as [tanya, jawab], i (tanya)}
        <details open={!i}>
          <summary>{tanya}</summary>
          <p>{jawab}</p>
        </details>
      {/each}
    </div>
    <a class="main" href="./kupang" data-sveltekit-reload>Main Poker Kupang</a>
    <a class="main" href="./7-sekop" data-sveltekit-reload>Main 7 Sekop</a>
  </section>
</main>
<footer>
  <p>Dudumain</p>
  <p>Game kartu gratis, tanpa uang, tanpa taruhan.</p>
</footer>
