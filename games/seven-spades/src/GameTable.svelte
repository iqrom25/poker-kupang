<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';
  import type { View } from './types.ts';
  import TableHeader from '@dudumain/shared/ui/TableHeader.svelte';
  import SeatName from '@dudumain/shared/ui/SeatName.svelte';
  import TurnStatus from '@dudumain/shared/ui/TurnStatus.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const rivals = $derived([1, 2, 3].map((r) => ({ r, i: v ? (v.me + r) % 4 : 0 }))); // r: letak dari sudut pandangku, i: nomor kursi
  const tagText = (v: View, i: number) =>
    `${v.counts[i]} kartu${v.closedCounts[i] ? ` · ${v.closedCounts[i]} tutup` : ''}`;
</script>

<div id="hud" hidden={game.screen !== 'game'}>
  <TableHeader {game} />
  {#each rivals as { r, i } (r)}
    <div
      class={['tag', { on: v?.phase === 'play' && v.turn === i }]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}<SeatName {game} seat={i} /><small>
          {tagText(v, i)}{#if game.scored}<span class="wide-only"> · {v.scores[i]} poin</span>{/if}
        </small>{#if v.last?.closed && v.last.by === i && v.phase === 'play'}<em>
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
    <div id="round-notes">
      {#if v?.board.aceSide}<p id="ace-side">A tutup {E.SIDE_NAMES[v.board.aceSide]}</p>{/if}
      {#if v?.myClosed.length}<p id="my-closed">
          Kamu tutup {#each v.myClosed as c (c)}<b class={{ red: E.isRed(c) }}>
              {E.cardLabel(c)}
            </b>{/each} nilai {game.myPenalty}
        </p>{/if}
    </div>
    <TurnStatus {game} />
    <div class="row">
      <button id="sort" class="quiet" onclick={() => game.toggleSort()}>
        {game.sortLabel}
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
        <button id="close-low" class="big" onclick={() => game.playSelected('low')}>
          Tutup bawah
        </button>
        <button id="close-high" class="big" onclick={() => game.playSelected('high')}>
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
