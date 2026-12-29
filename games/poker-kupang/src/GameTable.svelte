<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import { pt, type Game } from './game.svelte.ts';
  import type { View } from './types.ts';
  import TableHeader from '@dudumain/shared/ui/TableHeader.svelte';
  import SeatName from '@dudumain/shared/ui/SeatName.svelte';
  import TurnStatus from '@dudumain/shared/ui/TurnStatus.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const canAct = $derived(game.myTurn || game.myGift);
  const playLabel = $derived.by(() => {
    if (game.myGift) {
      return 'Berikan';
    }
    const type = game.selectedPlay?.type as keyof typeof E.TYPE_NAMES | undefined;
    return type && type !== 'single' ? `Mainkan ${E.TYPE_NAMES[type]}` : 'Mainkan';
  });
  // r: letak dari sudut pandangku, i: nomor kursi
  const rivals = $derived(
    [1, 2, 3].map((r) => {
      const i = v ? (v.me + r) % 4 : 0;
      return { r, i, finished: !!v && v.order.includes(i) };
    })
  );
  const pointsText = (v: View, i: number) => (game.scored ? ` · ${pt(v.scores[i])} poin` : '');
  const tagText = (v: View, i: number, cardCount: number) => {
    const pos = v.order.indexOf(i);
    return `${pos >= 0 ? 'Juara ' + (pos + 1) : cardCount + ' kartu'}${pointsText(v, i)}`;
  };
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
      {#if v}<SeatName {game} seat={i} /><small>
          {tagText(v, i, game.counts[i])}
        </small>{#if v.passed[i] && !finished && v.phase === 'play'}<em>Skip</em>{/if}{/if}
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
    <div
      class={['tag', { out: !!v?.order.includes(v.me), on: canAct && !v?.order.includes(v.me) }]}
      id="tag0"
    >
      {#if v}Kamu<small>{tagText(v, v.me, game.counts[v.me])}</small>{/if}
    </div>
    <TurnStatus {game} />
    <div class="row">
      <button id="sort" class="quiet" hidden={!!v?.ask} onclick={() => game.toggleSort()}>
        {game.sortLabel}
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
        hidden={!!v?.ask}
        disabled={!game.myTurn || !v?.pile}
        onclick={() => game.skip()}
      >
        Skip
      </button>
      <button
        id="play"
        class="big"
        hidden={!!v?.ask}
        disabled={!canAct || !game.sel.size}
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
