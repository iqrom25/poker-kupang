<script lang="ts">
  import '../home.css';
  import '../home/sections.css';
  import { cardPosition } from '../home/card-position.ts';
  import Faq from '../home/Faq.svelte';
  import GameCard from '../home/GameCard.svelte';
  import HowToPlay from '../home/HowToPlay.svelte';
  import Places from '../home/Places.svelte';
  import PlayTogether from '../home/PlayTogether.svelte';
  import HomeFooter from '../home/HomeFooter.svelte';
  import HomeHeader from '../home/HomeHeader.svelte';
  import { findRoomGame, normCode } from '@dudumain/shared/client/net.js';
  import { pagePath } from '@dudumain/shared/client/pages.js';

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
    else if (/^#[a-z0-9]{5}$/i.test(location.hash)) location.replace('./poker-kupang' + location.hash);
  }<\/script>`;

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
  <title>Dudumaen</title>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- skrip tetap yang ditulis di atas -->
  {@html LEGACY_LINK_SCRIPT}
  <meta
    name="claude:search"
    content="Halaman depan Dudumaen, tempat main kartu gratis di browser. Pemain memilih permainan, yaitu Poker Kupang, 7 Sekop, atau TJ dalam 3D untuk empat orang melawan bot atau teman, atau memasukkan kode undangan, lalu membaca cara main, cara mengajak teman, tempat main, dan tanya jawab. Tokoh berbusana tenun NTT duduk di depan dinding tenun, dengan kartu biru, hijau, dan cokelat untuk ketiga permainan."
  />
  <meta
    name="description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
  <meta property="og:site_name" content="Dudumaen" /><meta
    property="og:title"
    content="Dudumaen"
  /><meta property="og:type" content="website" />
  <meta
    property="og:description"
    content="Main kartu gratis di browser, lawan bot atau bareng teman lewat kode undangan. Tanpa uang, tanpa taruhan."
  />
  <meta name="theme-color" content="#4a0d17" />
</svelte:head>

<HomeHeader />
<main>
  <section id="main">
    <!-- Permainan baru: tambah satu <GameCard> di sini, dengan halamannya sendiri seperti routes/poker-kupang. Alamatnya dicatat di packages/shared/src/client/pages.js -->
    <GameCard
      kind="kupang"
      title="Poker Kupang"
      path="poker-kupang"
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
    <GameCard
      kind="tj"
      title="TJ"
      path="tj"
      description="Ambil satu, buang satu, sampai 7 kartumu jadi pair dan seri. Awas joker di tangan lawan!"
    >
      {#snippet tags()}
        <li class="hot">Baru</li>
        <li>Susun kombinasi</li>
      {/snippet}
      {#snippet fan()}
        {#each ['9♦', '9♠', '9♥'] as k (k)}<i style={cardPosition(k)}></i>{/each}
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

  <HowToPlay />
  <PlayTogether />
  <Places />

  <Faq />
</main>
<HomeFooter />
