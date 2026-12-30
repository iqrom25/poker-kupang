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
  const canAct = $derived(game.myTurn || game.myGift);
  const skipPrepared = $derived(!!game.preMove.move?.skip);
  const playLabel = $derived.by(() => {
    if (game.myGift) {
      return 'Berikan';
    }
    if (game.preparedCards.length) {
      return 'Batal';
    }
    const verb = game.canPrepare ? 'Siapkan' : 'Turunkan';
    return game.sel.size ? `${verb} (${game.sel.size})` : verb;
  });
  const place = (seat: number) => (v ? v.order.indexOf(seat) + 1 : 0);
  // r: letak dari sudut pandangku, i: nomor kursi
  const rivals = $derived(
    [1, 2, 3].map((r) => {
      const i = v ? (v.me + r) % 4 : 0;
      return { r, i, finished: !!v && v.order.includes(i) };
    })
  );
</script>

<div id="hud" hidden={game.screen !== 'game'}>
  <TableHeader {game} />
  {#each rivals as { r, i, finished } (r)}
    <div
      class={[
        'tag',
        {
          out: finished,
          on: !!v && !finished && v.turn === i && ['play', 'gift'].includes(v.phase)
        }
      ]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}<SeatPill
          {game}
          seat={i}
          count={game.counts[i]}
          place={place(i)}
          badge={v.passed[i] && !finished && v.phase === 'play' ? 'Skip' : ''}
        />{/if}
    </div>
  {/each}
  {#if v?.shown}
    <div id="shown" role="status">
      <h2>{game.names(v.shown.by)} minta kocok ulang</h2>
      <ol>
        {#each v.shown.cards as c (c)}<li
            class={{ red: E.isRed(c) }}
            style:--x={c % 8}
            style:--y={c >> 3}
          >
            {E.cardLabel(c)}
          </li>{/each}
      </ol>
      <p>Tidak ada J, Q, K, atau joker. Kartu dikocok ulang sebentar lagi.</p>
    </div>
  {/if}
  <p id="toast" class={{ show: game.notices.visible }} role="status">{game.notices.text}</p>
  <div id="bar">
    <TurnStatus {game} count={v ? game.counts[v.me] : 0} place={v ? place(v.me) : 0} />
    <div class="row">
      <button id="sort" class="quiet" hidden={!!v?.ask} onclick={() => game.toggleSort()}>
        <SortIcon />{game.sortLabel}
      </button>
      <button
        id="hint"
        class="quiet"
        hidden={!v?.cfg.hint || !!v.ask}
        disabled={!canAct}
        onclick={() => game.suggest()}
      >
        Saran
      </button>
      <button
        id="skip"
        class={{ prepared: skipPrepared }}
        hidden={!!v?.ask}
        disabled={!skipPrepared && !game.canPrepareSkip && !(game.myTurn && v?.pile)}
        onclick={() => game.skip()}
      >
        {skipPrepared ? 'Batal skip' : 'Skip'}
      </button>
      <button
        id="play"
        class={['big', { prepare: game.canPrepare, prepared: game.preparedCards.length > 0 }]}
        hidden={!!v?.ask}
        disabled={!(canAct || game.canPrepare) || !game.sel.size}
        onclick={() => game.playSelected()}
      >
        {playLabel}
      </button>
      <button id="askno" hidden={!v?.ask} onclick={() => game.send({ a: 'redeal', yes: false })}>
        Lanjut main
      </button>
      <button
        id="askyes"
        class="big"
        hidden={!v?.ask}
        onclick={() => game.send({ a: 'redeal', yes: true })}
      >
        Kocok ulang
      </button>
    </div>
  </div>
</div>
