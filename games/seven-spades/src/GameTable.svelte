<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';
  import TableHeader from '@dudumain/shared/ui/TableHeader.svelte';
  import SeatPill from '@dudumain/shared/ui/SeatPill.svelte';
  import SortIcon from '@dudumain/shared/ui/SortIcon.svelte';
  import TurnStatus from '@dudumain/shared/ui/TurnStatus.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const rivals = $derived([1, 2, 3].map((r) => ({ r, i: v ? (v.me + r) % 4 : 0 }))); // r: letak dari sudut pandangku, i: nomor kursi
  const canAct = $derived(game.awaitingMe || game.canPrepare);
  const playLabel = $derived.by(() => {
    if (game.preMove.move) {
      return 'Batal';
    }
    if (game.willClose) {
      return 'Siapkan tutup';
    }
    if (game.mustClose) {
      return 'Tutup kartu';
    }
    const verb = game.canPrepare ? 'Siapkan' : 'Turunkan';
    return game.selected === undefined ? verb : `${verb} (1)`;
  });
</script>

<div id="hud" hidden={game.screen !== 'game'}>
  <TableHeader {game} />
  {#each rivals as { r, i } (r)}
    <div
      class={['tag', { on: v?.phase === 'play' && v.turn === i }]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}<SeatPill
          {game}
          seat={i}
          count={v.counts[i]}
          closed={v.closedCounts[i]}
          badge={v.last?.closed && v.last.by === i && v.phase === 'play' ? 'Tutup 1 kartu' : ''}
        />{/if}
    </div>
  {/each}
  <p id="toast" class={{ show: game.notices.visible }} role="status">{game.notices.text}</p>
  <div id="bar">
    <div id="round-notes">
      {#if v?.board.aceSide}<p id="ace-side">A tutup {E.SIDE_NAMES[v.board.aceSide]}</p>{/if}
      {#if v?.myClosed.length}<p id="my-closed">
          Kamu tutup {#each v.myClosed as c (c)}<b class={{ red: E.isRed(c) }}>
              {E.cardLabel(c)}
            </b>{/each} nilai {game.myPenalty}
        </p>{/if}
    </div>
    <TurnStatus {game} count={v?.hand.length ?? 0} />
    <div class="row">
      <button id="sort" class="quiet" onclick={() => game.toggleSort()}>
        <SortIcon />{game.sortLabel}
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
        <button
          id="close-low"
          class={['big', { prepare: game.canPrepare }]}
          onclick={() => game.playSelected('low')}
        >
          Tutup bawah
        </button>
        <button
          id="close-high"
          class={['big', { prepare: game.canPrepare }]}
          onclick={() => game.playSelected('high')}
        >
          Tutup atas
        </button>
      {:else}
        <button
          id="play"
          class={['big', { prepare: game.canPrepare, prepared: !!game.preMove.move }]}
          disabled={!canAct || game.selected === undefined}
          onclick={() => game.playSelected()}
        >
          {playLabel}
        </button>
      {/if}
    </div>
  </div>
</div>
