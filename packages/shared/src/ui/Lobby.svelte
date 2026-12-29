<script lang="ts">
  import type { AnyGameController } from './game-controller.svelte.ts';
  import type { Seat } from './game-types.ts';
  import MicBadge from './MicBadge.svelte';

  const { game }: { game: AnyGameController } = $props();
  const v = $derived(game.v);
  let copyLabel = $state('Salin undangan');
  function seatText(seat: Seat, i: number) {
    if (seat.bot) {
      return 'Bot, bisa diganti teman';
    }
    if (i === v!.me) {
      return 'Kamu';
    }
    if (seat.away) {
      return 'Terputus';
    }
    return i === v!.host ? 'Pemilik ruang' : 'Siap';
  }
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(
        `Ayo main ${game.info.title} di Dudumain! Kode undangan: ${v!.code}\n${location.origin}/${game.info.path}#${v!.code}`
      );
      copyLabel = 'Tersalin';
    } catch {
      copyLabel = 'Salin kode di atas secara manual';
    }
    setTimeout(() => (copyLabel = 'Salin undangan'), 2000);
  }
</script>

<section id="lobby" hidden={game.screen !== 'lobby'}>
  <p>Kode undangan</p>
  <div id="code">{v?.code ?? ''}</div>
  <button id="copy" onclick={copyInvite}>{copyLabel}</button>
  <ol id="seats">
    {#if v && game.screen === 'lobby'}
      {#each v.seats as Seat[] as s, i (i)}
        <li class={{ human: !s.bot }}>
          <img alt="" src={game.portraits([s.av])[0]} />{s.name}{#if v.voice?.[i]?.mic}<MicBadge
              loud={game.voice?.loud[i]}
            />{/if}<span>
            {seatText(s, i)}
          </span>
        </li>
      {/each}
    {/if}
  </ol>
  <p id="cfgline">{game.flags}</p>
  <button id="start" class="big" hidden={!game.isHost} onclick={() => game.send({ a: 'next' })}>
    Mulai
  </button>
  <p id="waiting" hidden={game.isHost}>Menunggu pemilik ruang memulai.</p>
  <div class="row">
    <button
      id="lobbycfg"
      class="quiet"
      hidden={!game.isHost}
      onclick={() => game.editRoomSettings()}
    >
      Pengaturan
    </button><button id="lobbyface" class="quiet" onclick={() => (game.avatarOpen = true)}>
      Avatar
    </button><button id="leave" class="quiet" onclick={() => game.goHome()}>Keluar</button>
  </div>
</section>
