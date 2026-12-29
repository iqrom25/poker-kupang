<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';
  import type { View } from './types.ts';
  import MicBadge from '@dudumain/shared/ui/MicBadge.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const rivals = $derived([1, 2, 3].map((r) => ({ r, i: v ? (v.me + r) % 4 : 0 }))); // r: letak dari sudut pandangku, i: nomor kursi
  const tagText = (v: View, i: number) =>
    `${v.counts[i]} kartu${v.tertutup[i] ? ` · ${v.tertutup[i]} tutup` : ''}`;
</script>

<div id="hud" hidden={game.screen !== 'game'}>
  <header>
    <div id="mine">
      <b id="roundno">
        {v ? `Ronde ${v.round}${v.cfg.end === 'rounds' ? '/' + v.cfg.rounds : ''}` : ''}
      </b><span id="mypts" hidden={!game.scored}>{v ? `Poinmu ${v.scores[v.me]}` : ''}</span>
    </div>
    <span id="flags">{game.flags}</span>
    <button id="snd" class={['mini', { off: !game.sound }]} onclick={() => game.toggleSound()}>
      Efek<span>: {game.sound ? 'nyala' : 'mati'}</span>
    </button><button id="help2" class="mini" onclick={() => (game.rulesOpen = true)}>
      Aturan
    </button><button
      id="reset"
      class="mini"
      hidden={!v?.code || !game.isHost}
      onclick={() => game.reset()}
    >
      Reset
    </button><button id="quit" class="mini" onclick={() => game.quit()}>Keluar</button>
  </header>
  {#each rivals as { r, i } (r)}
    <div
      class={['tag', { on: v?.phase === 'play' && v.turn === i }]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}{v.seats[i].name}{v.seats[i].away
          ? ' (pergi)'
          : v.seats[i].bot && v.code
            ? ' (bot)'
            : ''}{#if v.voice?.[i]?.mic}<MicBadge loud={game.voice?.loud[i]} />{/if}<small>
          {tagText(v, i)}{#if game.scored}<span class="wide-only"> · {v.scores[i]} poin</span>{/if}
        </small>{#if v.last?.tutup && v.last.by === i && v.phase === 'play'}<em>
            Tutup 1 kartu
          </em>{/if}{/if}
    </div>
  {/each}
  <p id="toast" class={{ show: game.notices.visible }} role="status">{game.notices.text}</p>
  <div id="bar">
    <div class={['tag', { on: game.awaitingMe }]} id="tag0">
      {#if v}Kamu<small>
          {v.hand.length} kartu{game.scored ? ` · ${v.scores[v.me]} poin` : ''}
        </small>{/if}
    </div>
    {#if v?.tutupku.length}<p id="my-closed">
        Kamu tutup {#each v.tutupku as c (c)}<b class={{ red: E.isRed(c) }}>
            {E.cardLabel(c)}
          </b>{/each} nilai {game.myPenalty}
      </p>{/if}
    <div id="say">
      <p id="status" class={game.status.cls} aria-live="polite">{game.status.text}</p>
      <b
        id="clock"
        class={{ hurry: game.secondsLeft !== null && game.secondsLeft <= 5 }}
        role="timer"
        hidden={game.secondsLeft === null}
      >
        {game.secondsLeft ?? ''}
      </b>
    </div>
    <div class="row">
      <button id="sort" class="quiet" onclick={() => game.toggleSort()}>
        {game.manual ? 'Urut: bebas' : game.sortBy === 'rank' ? 'Urut: nilai' : 'Urut: gambar'}
      </button>
      <button
        id="hint"
        class="quiet"
        hidden={!v?.cfg.hint}
        disabled={!game.awaitingMe}
        onclick={() => game.suggest()}
      >
        Saran
      </button>
      {#if game.choosingSide}
        <button id="close-low" class="big" onclick={() => game.playSelected('bawah')}>
          Tutup bawah
        </button>
        <button id="close-high" class="big" onclick={() => game.playSelected('atas')}>
          Tutup atas
        </button>
      {:else}
        <button
          id="play"
          class="big"
          disabled={!game.awaitingMe || game.selected === undefined}
          onclick={() => game.playSelected()}
        >
          {game.mustClose ? 'Tutup kartu' : 'Turunkan'}
        </button>
      {/if}
    </div>
  </div>
</div>
