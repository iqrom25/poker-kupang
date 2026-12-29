<script lang="ts">
  import type { Kursi, SemuaPermainan } from './permainan.svelte.ts';
  import TandaMic from './TandaMic.svelte';

  const { game }: { game: SemuaPermainan } = $props();
  const v = $derived(game.v);
  let salin = $state('Salin undangan');
  async function undang() {
    try {
      await navigator.clipboard.writeText(
        `Ayo main ${game.info.nama} di Dudumain! Kode undangan: ${v!.code}\n${location.origin}/${game.info.alamat}#${v!.code}`
      );
      salin = 'Tersalin';
    } catch {
      salin = 'Salin kode di atas secara manual';
    }
    setTimeout(() => (salin = 'Salin undangan'), 2000);
  }
</script>

<section id="lobby" hidden={game.screen !== 'lobby'}>
  <p>Kode undangan</p>
  <div id="code">{v?.code ?? ''}</div>
  <button id="copy" onclick={undang}>{salin}</button>
  <ol id="seats">
    {#if v && game.screen === 'lobby'}
      {#each v.seats as Kursi[] as s, i (i)}
        <li class={{ human: !s.bot }}>
          <img alt="" src={game.foto([s.av])[0]} />{s.name}{#if v.voice?.[i]?.mic}<TandaMic
              loud={game.suara?.loud[i]}
            />{/if}<span>
            {s.bot
              ? 'Bot, bisa diganti teman'
              : i === v.me
                ? 'Kamu'
                : s.away
                  ? 'Terputus'
                  : i === v.host
                    ? 'Pemilik ruang'
                    : 'Siap'}
          </span>
        </li>
      {/each}
    {/if}
  </ol>
  <p id="cfgline">{game.bendera}</p>
  <button id="start" class="big" hidden={!game.pemilik} onclick={() => game.send({ a: 'next' })}>
    Mulai
  </button>
  <p id="waiting" hidden={game.pemilik}>Menunggu pemilik ruang memulai.</p>
  <div class="row">
    <button
      id="lobbycfg"
      class="quiet"
      hidden={!game.pemilik}
      onclick={() => game.pengaturanRuang()}
    >
      Pengaturan
    </button><button id="lobbyface" class="quiet" onclick={() => (game.bukaAvatar = true)}>
      Avatar
    </button><button id="leave" class="quiet" onclick={() => game.goHome()}>Keluar</button>
  </div>
</section>
