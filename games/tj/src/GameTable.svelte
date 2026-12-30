<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';
  import TableHeader from '@dudumain/shared/ui/TableHeader.svelte';
  import SeatPill from '@dudumain/shared/ui/SeatPill.svelte';
  import JokerCards from './JokerCards.svelte';
  import JokerPeek from './JokerPeek.svelte';
  import SortIcon from '@dudumain/shared/ui/SortIcon.svelte';
  import TurnStatus from '@dudumain/shared/ui/TurnStatus.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const rivals = $derived([1, 2, 3].map((r) => ({ r, i: v ? (v.me + r) % 4 : 0 }))); // r: letak dari sudut pandangku, i: nomor kursi
  function badge(seat: number) {
    if (v?.phase !== 'play' || v.last?.by !== seat || v.last.a !== 'draw') {
      return '';
    }
    return v.last.from === 'stock' ? 'Ambil tumpukan' : 'Ambil buangan';
  }
</script>

<div id="hud" class={{ peek: v?.phase === 'peek' }} hidden={game.screen !== 'game'}>
  <TableHeader {game} />
  {#each rivals as { r, i } (r)}
    <div
      class={['tag', { on: v?.phase === 'play' && v.turn === i }]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}<SeatPill {game} seat={i} count={v.counts[i]} badge={badge(i)} />{/if}
    </div>
  {/each}
  <p id="toast" class={{ show: game.notices.visible }} role="status">{game.notices.text}</p>
  {#if game.peekCount > 0}<JokerPeek {game} />{/if}
  <div id="bar">
    <div id="round-notes">
      {#if v}
        <p id="joker-note">
          {game.jokerHidden ? 'Joker ditutup' : 'Joker'}
          <JokerCards jokers={game.jokers} />
        </p>
        <p id="stock-note">Tumpukan {v.stockCount}</p>
        {#if !game.jokerHidden}
          <p id="my-penalty">Nilai sisa <b>{game.myPenalty}</b></p>
        {/if}
      {/if}
    </div>
    <TurnStatus {game} count={v?.hand.length ?? 0} />
    <div class="row">
      <button id="sort" class="quiet" onclick={() => game.toggleSort()}>
        <SortIcon />{game.sortLabel}
      </button>
      <button
        id="hint"
        class="quiet"
        hidden={!v?.cfg.hint || v.cfg.hideJoker}
        disabled={!game.awaitingMe}
        onclick={() => game.suggest()}
      >
        Saran
      </button>
      {#if game.mustDraw}
        {#if game.offer !== undefined}
          <button id="take-discard" class="big" onclick={() => game.take('discard')}>
            Ambil {E.cardLabel(game.offer)}
          </button>
        {/if}
        <button id="take-stock" class="big" onclick={() => game.take('stock')}>Tumpukan</button>
      {:else}
        <button
          id="play"
          class="big"
          disabled={!game.mustDiscard || game.selected === undefined}
          onclick={() => game.playSelected()}
        >
          {game.winning ? 'Buang dan menang' : 'Buang'}
        </button>
      {/if}
    </div>
  </div>
</div>
