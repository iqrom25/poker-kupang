<script lang="ts">
  // Isi papan akhir ronde: susunan kartu tiap pemain, nilai yang tidak jadi, dan poin juaranya.
  import ResultDialog from '@dudumain/shared/ui/ResultDialog.svelte';
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.result ? game.v : null);
  const over = $derived(v?.phase === 'over');
  // Tiap baris: nomor kursi dan susunan terbaik kartunya.
  const ranking = $derived.by(() => {
    if (!v || !game.resultOpen) {
      return [];
    }
    return game.resultOrder().map((s) => ({ s, ...E.arrange(v.result!.hands[s], v.open) }));
  });
  const places = $derived(v ? game.placings() : []);
  const note = $derived(
    [
      v?.result?.reason === 'stock' && 'Tumpukan habis, jadi nilai terkecil yang juara.',
      over && 'Poin terbanyak yang menang.'
    ]
      .filter(Boolean)
      .join(' ')
  );
</script>

{#snippet chip(c: number)}
  <i class={{ red: E.isRed(c), joker: E.isJoker(c, v!.open) }}>{E.cardLabel(c)}</i>
{/snippet}

<ResultDialog {game} {note} class="by-penalty">
  {#if v?.result}{#each ranking as { s, melds, rest, total } (s)}
      <li class={{ winner: places[s] === 1 }}>
        <b>{places[s]}</b>
        <div>
          <img alt="" src={game.portraits([v.seats[s].av])[0]} />
          <p>
            {game.names(s)}<small class="card-chips">
              <span>{total ? `Nilai ${total}` : 'Jadi semua'}</span>
              {#each melds as { cards } (cards[0])}
                <span class="meld">
                  {#each cards as c (c)}{@render chip(c)}{/each}
                </span>
              {/each}
              {#each rest as c (c)}{@render chip(c)}{/each}
            </small>
          </p>
        </div>
        <strong>
          {#if game.scored}{v.scores[s]} poin<small>
              {over ? `${v.wins[s]}x juara 1` : `+${v.result.earned[s]}`}
            </small>{:else}{v.wins[s]}x<small>juara 1</small>{/if}
        </strong>
      </li>
    {/each}{/if}
</ResultDialog>
