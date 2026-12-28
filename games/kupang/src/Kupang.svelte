<script lang="ts">
  import './kupang.css';
  import { onMount } from 'svelte';
  import { Game } from './game.svelte.ts';
  import { ATURAN } from './pengaturan.ts';
  import Balon from '@dudumain/bersama/ui/Balon.svelte';
  import Dialog from '@dudumain/bersama/ui/Dialog.svelte';
  import Obrolan from '@dudumain/bersama/ui/Obrolan.svelte';
  import PilihAvatar from '@dudumain/bersama/ui/PilihAvatar.svelte';
  import Hasil from './Hasil.svelte';
  import Lobi from './Lobi.svelte';
  import Meja from './Meja.svelte';
  import Pengaturan from './Pengaturan.svelte';

  const game = new Game();
  let canvas: HTMLCanvasElement;
  onMount(() => { game.mulai(canvas); });
  $effect(() => { document.body.dataset.screen = game.screen; });
</script>

<svelte:window onkeydown={e => game.tombol(e)} />

<canvas id="stage" bind:this={canvas} aria-label="Meja permainan Poker Kupang"></canvas>

<main id="home" hidden={!['load', 'home'].includes(game.screen)}>
  <a id="depan" href="./" data-sveltekit-reload>Semua permainan</a>
  <h1>Poker Kupang</h1>
  <p id="loading" hidden={game.screen !== 'load'}>{game.gagal ? 'Perangkat ini tidak bisa menampilkan grafis 3D (WebGL). Coba browser lain.' : 'Menyiapkan meja…'}</p>
  <div id="homeform" hidden={game.screen === 'load'}>
    <div class="who"><button id="face" class="face" aria-label="Pilih avatar" onclick={() => game.bukaAvatar = true}><img alt="" src={game.foto([game.avatar])[0]}><span>Ganti</span></button><div><label for="name">Nama kamu</label><input id="name" bind:value={game.nama} maxlength="14" autocomplete="nickname" placeholder="Nama di meja"></div></div>
    <button id="solo" class="big" disabled={game.sibuk} onclick={() => game.lawanBot()}>Main lawan bot</button>
    <button id="resume" hidden={!game.lanjut} disabled={game.sibuk} onclick={() => game.teruskan()}>{game.lanjut}</button>
    <button id="create" disabled={game.sibuk} onclick={() => game.buatRuang()}>Buat ruang bersama teman</button>
    <form id="joinform" onsubmit={e => { e.preventDefault(); game.gabung(); }}><label for="room">Punya kode undangan?</label><div class="row"><input id="room" bind:value={game.kode} maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE"><button id="join" disabled={game.sibuk}>Gabung</button></div></form>
    <div class="row"><button id="opencfg" class="quiet" onclick={() => game.bukaCfg = true}>Pengaturan</button><button id="openhelp" class="quiet" onclick={() => game.bukaAturan = true}>Cara main</button></div>
    <p id="homemsg" role="alert">{game.homemsg}</p>
  </div>
</main>

<Lobi {game} />
<Meja {game} />
{#each [0, 1, 2, 3] as r (r)}<Balon id="say{r}" isi={game.chat.balon['say' + r]} bind:el={game.balon[r]} />{/each}
{#if game.suara}<Obrolan chat={game.chat} suara={game.suara} />{/if}

<Hasil {game} />
<Pengaturan {game} />
<PilihAvatar bind:buka={game.bukaAvatar} avatar={game.avatar} foto={game.foto} pilih={a => game.setAvatar(a)} onclose={() => game.kirimAvatar()} />
<Dialog id="help" judul="Cara main" selesai="Tutup" bind:buka={game.bukaAturan}><div id="rules">{@html ATURAN}</div></Dialog>
