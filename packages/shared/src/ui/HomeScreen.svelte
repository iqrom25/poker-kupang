<script lang="ts" module>
  // Gambar papan di atas halaman awal. Tulisannya teks biasa, supaya bisa diganti tanpa mengubah gambar.
  export type HomeBanner = { image: string; title: string; note: string };
</script>

<script lang="ts">
  import './home-screen.css';
  import type { AnyGameController } from './game-controller.svelte.ts';
  import ButtonIcon from './ButtonIcon.svelte';

  const { game, banner }: { game: AnyGameController; banner?: HomeBanner } = $props();
</script>

<main id="home" class={{ 'with-banner': banner }} hidden={!['load', 'home'].includes(game.screen)}>
  {#if banner}
    <div class="banner" aria-hidden="true">
      <img alt="" src={banner.image} />
      <strong>{banner.title}</strong><span>{banner.note}</span>
    </div>
  {/if}
  <a id="all-games" href="./" data-sveltekit-reload><ButtonIcon name="back" />Semua permainan</a>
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
        <img alt="" src={game.portraits([game.avatar])[0]} /><span>
          <ButtonIcon name="pencil" />Ganti
        </span>
      </button>
      <div>
        <label for="name">Nama kamu</label>
        <div class="name-field">
          <input
            id="name"
            bind:value={game.playerName}
            maxlength="14"
            autocomplete="nickname"
            placeholder="Nama di meja"
          /><ButtonIcon name="edit" />
        </div>
      </div>
    </div>
    <button id="solo" class="big" disabled={game.busy} onclick={() => game.playBots()}>
      <ButtonIcon name="play" />Main lawan bot
    </button>
    <button
      id="resume"
      hidden={!game.resumeLabel}
      disabled={game.busy}
      onclick={() => game.resume()}
    >
      <ButtonIcon name="resume" />{game.resumeLabel}
    </button>
    <button id="create" disabled={game.busy} onclick={() => game.createRoom()}>
      <ButtonIcon name="friends" />Buat ruang bersama teman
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
        /><button id="join" disabled={game.busy}>Gabung<ButtonIcon name="next" /></button>
      </div>
    </form>
    <div class="row">
      <button id="opencfg" class="quiet" onclick={() => (game.settingsOpen = true)}>
        <ButtonIcon name="settings" />Pengaturan
      </button><button id="openhelp" class="quiet" onclick={() => (game.rulesOpen = true)}>
        <ButtonIcon name="rules" />Cara main
      </button>
    </div>
    <p id="homemsg" role="alert">{game.homemsg}</p>
  </div>
</main>
