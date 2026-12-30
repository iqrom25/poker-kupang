<script lang="ts">
  import '../home.css';
  import GameCard from '../home/GameCard.svelte';
  import HomeHeader from '../home/HomeHeader.svelte';
  import { findRoomGame, normCode } from '@dudumain/shared/client/net.js';
  import { pagePath } from '@dudumain/shared/client/pages.js';
  import person1 from '../images/person-1.webp';
  import person3 from '../images/person-3.webp';
  import person4 from '../images/person-4.webp';
  import person5 from '../images/person-5.webp';
  import beachImage from '../images/place-pantai.webp';
  import guardPostImage from '../images/place-ronda.webp';
  import terraceImage from '../images/place-teras.webp';
  import schoolImage from '../images/place-sekolah.webp';

  const COMBO_ROWS = [
    ['Satuan', '5♠', 'K♠'],
    ['2 daun', '5♣ 5♦', '8♣ 8♦'],
    ['3 daun', '6♦ 6♣ 6♥', 'J♦ J♣ J♥'],
    ['Seri', '4♣ 5♣ 6♣', '9♣ 10♣ J♣'],
    ['4 daun', '7♦ 7♣ 7♥ 7♠', 'Q♦ Q♣ Q♥ Q♠']
  ];
  const PLACES = [
    [beachImage, 'Meja kartu di tepi pantai saat matahari terbenam', 'Pinggir pantai'],
    [guardPostImage, 'Meja kartu di pos ronda pada malam hari', 'Pos ronda'],
    [terraceImage, 'Meja kartu di teras rumah', 'Teras rumah'],
    [schoolImage, 'Meja kartu di ruang kelas', 'Sekolah']
  ];
  const SAMPLE_SEATS: [string, string, string, boolean][] = [
    [person3, 'Kamu', 'Pemilik ruang', true],
    [person4, 'Temanmu', 'Siap', true],
    [person1, 'Tante Meri', 'Bot', false],
    [person5, 'Kaka Ento', 'Bot', false]
  ];
  const FAQ = [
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

  // Dijalankan sebelum halaman digambar. Link undangan lama berbentuk /#KODE, saat Poker Kupang masih di halaman depan.
  // #tanya dan #cara7 dulu nama bagian halaman ini. Panjangnya juga lima huruf, jadi diarahkan dulu ke nama barunya.
  const OLD_SECTIONS = {
    '#cara': '#how-to-play',
    '#cara7': '#how-to-play-7-sekop',
    '#bareng': '#play-together',
    '#tempat': '#places',
    '#tanya': '#faq'
  };
  const LEGACY_LINK_SCRIPT = `<script>{
    const section = ${JSON.stringify(OLD_SECTIONS)}[location.hash];
    if (section) location.replace(section);
    else if (/^#[a-z0-9]{5}$/i.test(location.hash)) location.replace('./kupang' + location.hash);
  }<\/script>`;

  // Letak kartu di images/cards-small.webp, urutannya sama dengan packages/shared/src/cards/deck.js.
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  const cardPosition = (k: string) => {
    const n = RANKS.indexOf(k.slice(0, -1)) * 4 + '♦♣♥♠'.indexOf(k.slice(-1));
    return `--x:${n % 8};--y:${n >> 3}`;
  };

  let code = $state('');
  let message = $state('');
  let busy = $state(false);
  let input: HTMLInputElement;
  // Server yang tahu kode itu milik permainan apa.
  async function join(e: SubmitEvent) {
    e.preventDefault();
    const k = normCode(code);
    if (busy) {
      return;
    }
    if (k.length !== 5) {
      message = 'Kode undangan terdiri dari 5 huruf atau angka.';
      input.focus();
      return;
    }
    busy = true;
    message = 'Mencari ruang…';
    try {
      location.href = `./${pagePath(await findRoomGame(k))}#${k}`;
      message = '';
    } catch (err) {
      message = window.claude
        ? 'Main bersama aktif sesudah situs ini di-hosting.'
        : (err as Error).message;
    }
    busy = false;
  }
</script>

<svelte:head>
  <title>Dudumain</title>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- skrip tetap yang ditulis di atas -->
  {@html LEGACY_LINK_SCRIPT}
  <meta
    name="claude:search"
    content="Halaman depan Dudumain, tempat main kartu gratis di browser. Pemain memilih permainan, yaitu Poker Kupang atau 7 Sekop dalam 3D untuk empat orang melawan bot atau teman, atau memasukkan kode undangan, lalu membaca cara main, cara mengajak teman, tempat main, dan tanya jawab. Tokoh berbusana tenun NTT duduk di depan dinding tenun, dengan kartu biru dan hijau untuk kedua permainan."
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
  <meta name="theme-color" content="#4a0d17" />
</svelte:head>

{#snippet cards(text: string, ordered = false)}
  <div class={['cards', { ordered }]} role="img" aria-label={text}>
    {#each text.split(' ') as k (k)}<i style={cardPosition(k)}></i>{/each}
  </div>
{/snippet}

<HomeHeader onInvite={() => input.focus()} />
<main>
  <section id="main">
    <!-- Permainan baru: tambah satu <GameCard> di sini, dengan halamannya sendiri seperti routes/kupang. Alamatnya dicatat di packages/shared/src/client/pages.js -->
    <GameCard
      kind="kupang"
      title="Poker Kupang"
      path="kupang"
      description="Habiskan kartumu lebih dulu dari 3 lawan. Main berempat, kursi kosong otomatis diisi bot."
    >
      {#snippet tags()}
        <li class="hot">
          <svg viewBox="0 0 16 18" aria-hidden="true">
            <path d="M8 1c1 4 6 5 6 10a6 6 0 0 1-12 0c0-2 1-4 2-5 0 2 1 3 2 3 1-2 0-5 2-8z" />
          </svg>Paling populer
        </li>
        <li>4 pemain • Bot</li>
      {/snippet}
      {#snippet fan()}<i></i><i></i><i></i>{/snippet}
    </GameCard>
    <GameCard
      kind="spades"
      title="7 Sekop"
      path="7-sekop"
      description="Sambung kartu naik-turun dari angka 7. Nilai kartu tertutup terkecil jadi juara!"
    >
      {#snippet tags()}
        <li>
          <svg viewBox="0 0 14 18" aria-hidden="true">
            <path d="M9 1L1 10h5l-1 7 8-10H8z" />
          </svg>Cepat • Taktis
        </li>
      {/snippet}
      {#snippet fan()}
        {#each ['6♠', '7♠', '8♠'] as k (k)}<i style={cardPosition(k)}></i>{/each}
      {/snippet}
    </GameCard>
    <form id="invite" onsubmit={join}>
      <div class="invite-text">
        <label for="invite-code">Diajak teman?</label>
        <p id="invite-hint">Masukkan kode undangan darinya.</p>
      </div>
      <div class="invite-entry">
        <input
          id="invite-code"
          bind:this={input}
          bind:value={code}
          oninput={() => (message = '')}
          maxlength="7"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          placeholder="ABCDE"
          aria-describedby="invite-hint invite-status"
        /><button disabled={busy}>Gabung</button>
      </div>
      <p id="invite-status" role="alert">{message}</p>
    </form>
  </section>

  <section id="how-to-play">
    <h2>Cara main Poker Kupang</h2>
    <p>Kartu dibagi rata ke empat pemain. Yang habis duluan jadi juara 1, yang terakhir juara 4.</p>
    <h3>Urutan kartu</h3>
    <p>
      Kartu 3 paling kecil dan 2 paling besar. Joker lebih besar lagi, kalau dinyalakan di
      Pengaturan.
    </p>
    {@render cards('3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ J♥ Q♥ K♥ A♥ 2♥', true)}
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
        {#each COMBO_ROWS as [name, example, beatenBy] (name)}
          <tr>
            <th scope="row">{name}</th><td>{@render cards(example)}</td><td>
              {@render cards(beatenBy)}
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

  <section id="how-to-play-7-sekop">
    <h2>Cara main 7 Sekop</h2>
    <p>
      Kartu dibagi rata, lalu pemegang 7♠ membuka. Bergiliran, tiap pemain menurunkan satu kartu.
    </p>
    <div class="steps">
      <div>
        <h3>Sambung</h3>
        <p>
          Lanjutkan susunan di meja, naik atau turun, dengan gambar yang sama. Kartu 7 boleh membuka
          gambar baru.
        </p>
        {@render cards('5♠ 6♠ 7♠ 8♠ 9♠')}
      </div>
      <div>
        <h3>Tutup</h3>
        <p>
          Tidak ada yang bisa turun? Tutup satu kartu. Isinya rahasia, dan nilainya dihitung di
          akhir ronde.
        </p>
        {@render cards('3♦')}
      </div>
      <div>
        <h3>Akhiri dengan A</h3>
        <p>
          A turun sesudah 2 atau sesudah K, dan gambar itu langsung selesai. Pilihan A pertama harus
          diikuti A gambar lain.
        </p>
        {@render cards('Q♥ K♥ A♥')}
      </div>
    </div>
    <p>
      Habis tanpa pernah menutup kartu? Ronde langsung berakhir, dan sisa kartu lawan ikut dihitung.
      Nilai terbesar ada di 7 (100), 8 (80), dan 6 (60). Jumlah nilai terkecil jadi juara 1.
    </p>
  </section>

  <section id="play-together">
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
    <div id="sample-room" role="img" aria-label="Contoh ruang berisi dua teman dan dua bot">
      <p>Contoh ruang</p>
      <ul>
        {#each SAMPLE_SEATS as [src, name, note, present] (name)}<li class={{ present }}>
            <img {src} alt="" loading="lazy" /><b>{name}</b><span>{note}</span>
          </li>{/each}
      </ul>
    </div>
  </section>

  <section id="places">
    <h2>Pilih tempat mainnya</h2>
    <div>
      {#each PLACES as [src, alt, name] (name)}<figure>
          <img {src} {alt} loading="lazy" width="800" height="512" />
          <figcaption>{name}</figcaption>
        </figure>{/each}
    </div>
  </section>

  <section id="faq">
    <h2>Tanya jawab</h2>
    <div>
      {#each FAQ as [question, answer], i (question)}
        <details open={!i}>
          <summary>{question}</summary>
          <p>{answer}</p>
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
