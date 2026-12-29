<script lang="ts">
  // Kerangka satu halaman permainan: menu, lobi, meja, chat, dan dialog. Isi meja dan papan hasilnya diberikan tiap permainan.
  import './meja.css';
  import { onMount, type Snippet } from 'svelte';
  import type { SemuaPermainan } from './permainan.svelte.ts';
  import type { Pilihan } from './pilihan.ts';
  import Balon from './Balon.svelte';
  import Dialog from './Dialog.svelte';
  import Lobi from './Lobi.svelte';
  import Obrolan from './Obrolan.svelte';
  import Pengaturan from './Pengaturan.svelte';
  import PilihAvatar from './PilihAvatar.svelte';

  const {
    game,
    aturan,
    opts,
    batas,
    sembunyi,
    children,
    hasil
  }: {
    game: SemuaPermainan;
    aturan: string;
    opts: Pilihan[];
    batas: Record<string, number[]>;
    sembunyi: Record<string, boolean>;
    children: Snippet;
    hasil: Snippet;
  } = $props();
  let canvas: HTMLCanvasElement;
  onMount(() => {
    game.mulai(canvas);
  });
  // <body> ada di luar komponen ini, sedangkan gaya halaman bergantung pada layarnya.
  $effect(() => {
    document.body.dataset.screen = game.screen;
  });
</script>

<svelte:window onkeydown={(e) => game.tombol(e)} />

<canvas id="stage" bind:this={canvas} aria-label="Meja permainan {game.info.nama}"></canvas>

<main id="home" hidden={!['load', 'home'].includes(game.screen)}>
  <a id="depan" href="./" data-sveltekit-reload>Semua permainan</a>
  <h1>{game.info.nama}</h1>
  <p id="loading" hidden={game.screen !== 'load'}>
    {game.gagal
      ? 'Perangkat ini tidak bisa menampilkan grafis 3D (WebGL). Coba browser lain.'
      : 'Menyiapkan meja…'}
  </p>
  <div id="homeform" hidden={game.screen === 'load'}>
    <div class="who">
      <button
        id="face"
        class="face"
        aria-label="Pilih avatar"
        onclick={() => (game.bukaAvatar = true)}
      >
        <img alt="" src={game.foto([game.avatar])[0]} /><span>Ganti</span>
      </button>
      <div>
        <label for="name">Nama kamu</label><input
          id="name"
          bind:value={game.nama}
          maxlength="14"
          autocomplete="nickname"
          placeholder="Nama di meja"
        />
      </div>
    </div>
    <button id="solo" class="big" disabled={game.sibuk} onclick={() => game.lawanBot()}>
      Main lawan bot
    </button>
    <button id="resume" hidden={!game.lanjut} disabled={game.sibuk} onclick={() => game.teruskan()}>
      {game.lanjut}
    </button>
    <button id="create" disabled={game.sibuk} onclick={() => game.buatRuang()}>
      Buat ruang bersama teman
    </button>
    <form
      id="joinform"
      onsubmit={(e) => {
        e.preventDefault();
        game.gabung();
      }}
    >
      <label for="room">Punya kode undangan?</label>
      <div class="row">
        <input
          id="room"
          bind:value={game.kode}
          maxlength="7"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          placeholder="ABCDE"
        /><button id="join" disabled={game.sibuk}>Gabung</button>
      </div>
    </form>
    <div class="row">
      <button id="opencfg" class="quiet" onclick={() => (game.bukaCfg = true)}>
        Pengaturan
      </button><button id="openhelp" class="quiet" onclick={() => (game.bukaAturan = true)}>
        Cara main
      </button>
    </div>
    <p id="homemsg" role="alert">{game.homemsg}</p>
  </div>
</main>

<Lobi {game} />
{@render children()}
{#each [0, 1, 2, 3] as r (r)}<Balon
    id="say{r}"
    isi={game.chat.balon['say' + r]}
    bind:el={game.balon[r]}
  />{/each}
{#if game.suara}<Obrolan chat={game.chat} suara={game.suara} />{/if}

{@render hasil()}
<Pengaturan {game} {opts} {batas} {sembunyi} />
<PilihAvatar
  bind:buka={game.bukaAvatar}
  avatar={game.avatar}
  foto={game.foto}
  pilih={(a) => game.setAvatar(a)}
  onclose={() => game.kirimAvatar()}
/>
<Dialog id="help" judul="Cara main" selesai="Tutup" bind:buka={game.bukaAturan}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- teks aturan ditulis di repo ini -->
  <div id="rules">{@html aturan}</div>
</Dialog>
