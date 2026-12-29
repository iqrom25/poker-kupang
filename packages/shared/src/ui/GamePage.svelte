<script lang="ts">
  // Kerangka satu halaman permainan: menu, lobi, meja, chat, dan dialog. Isi meja dan papan hasilnya diberikan tiap permainan.
  import './game.css';
  import './hud.css';
  import { onMount, type Snippet } from 'svelte';
  import type { AnyGameController } from './game-controller.svelte.ts';
  import type { SettingOption } from './setting-options.ts';
  import Bubble from './Bubble.svelte';
  import Dialog from './Dialog.svelte';
  import Lobby from './Lobby.svelte';
  import SocialBar from './SocialBar.svelte';
  import SettingsDialog from './SettingsDialog.svelte';
  import AvatarDialog from './AvatarDialog.svelte';

  const {
    game,
    rules,
    opts,
    limits,
    hiddenOpts,
    children,
    result
  }: {
    game: AnyGameController;
    rules: string;
    opts: SettingOption[];
    limits: Record<string, number[]>;
    hiddenOpts: Record<string, boolean>;
    children: Snippet;
    result: Snippet;
  } = $props();
  let canvas: HTMLCanvasElement;
  onMount(() => {
    game.start(canvas);
  });
  // <body> ada di luar komponen ini, sedangkan gaya halaman bergantung pada layarnya.
  $effect(() => {
    document.body.dataset.screen = game.screen;
  });
</script>

<svelte:window onkeydown={(e) => game.onKey(e)} />

<canvas id="stage" bind:this={canvas} aria-label="Meja permainan {game.info.title}"></canvas>

<main id="home" hidden={!['load', 'home'].includes(game.screen)}>
  <a id="all-games" href="./" data-sveltekit-reload>Semua permainan</a>
  <h1>{game.info.title}</h1>
  <p id="loading" hidden={game.screen !== 'load'}>
    {game.unsupported
      ? 'Perangkat ini tidak bisa menampilkan grafis 3D (WebGL). Coba browser lain.'
      : 'Menyiapkan meja…'}
  </p>
  <div id="homeform" hidden={game.screen === 'load'}>
    <div class="who">
      <button
        id="face"
        class="face"
        aria-label="Pilih avatar"
        onclick={() => (game.avatarOpen = true)}
      >
        <img alt="" src={game.portraits([game.avatar])[0]} /><span>Ganti</span>
      </button>
      <div>
        <label for="name">Nama kamu</label><input
          id="name"
          bind:value={game.playerName}
          maxlength="14"
          autocomplete="nickname"
          placeholder="Nama di meja"
        />
      </div>
    </div>
    <button id="solo" class="big" disabled={game.busy} onclick={() => game.playBots()}>
      Main lawan bot
    </button>
    <button
      id="resume"
      hidden={!game.resumeLabel}
      disabled={game.busy}
      onclick={() => game.resume()}
    >
      {game.resumeLabel}
    </button>
    <button id="create" disabled={game.busy} onclick={() => game.createRoom()}>
      Buat ruang bersama teman
    </button>
    <form
      id="joinform"
      onsubmit={(e) => {
        e.preventDefault();
        game.join();
      }}
    >
      <label for="room">Punya kode undangan?</label>
      <div class="row">
        <input
          id="room"
          bind:value={game.inviteCode}
          maxlength="7"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          placeholder="ABCDE"
        /><button id="join" disabled={game.busy}>Gabung</button>
      </div>
    </form>
    <div class="row">
      <button id="opencfg" class="quiet" onclick={() => (game.settingsOpen = true)}>
        Pengaturan
      </button><button id="openhelp" class="quiet" onclick={() => (game.rulesOpen = true)}>
        Cara main
      </button>
    </div>
    <p id="homemsg" role="alert">{game.homemsg}</p>
  </div>
</main>

<Lobby {game} />
{@render children()}
{#each [0, 1, 2, 3] as r (r)}<Bubble
    id="say{r}"
    bubble={game.chat.bubbles['say' + r]}
    bind:el={game.bubbles[r]}
  />{/each}
{#if game.voice}<SocialBar chat={game.chat} voice={game.voice} />{/if}

{@render result()}
<SettingsDialog {game} {opts} {limits} {hiddenOpts} />
<AvatarDialog
  bind:open={game.avatarOpen}
  avatar={game.avatar}
  portraits={game.portraits}
  onpick={(a) => game.setAvatar(a)}
  onclose={() => game.sendAvatar()}
/>
<Dialog id="help" title="Cara main" doneLabel="Tutup" bind:open={game.rulesOpen}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- teks aturan ditulis di repo ini -->
  <div id="rules">{@html rules}</div>
</Dialog>
