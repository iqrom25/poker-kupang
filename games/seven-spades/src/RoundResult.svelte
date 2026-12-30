<script lang="ts">
  // Isi papan akhir ronde: kartu yang ditutup atau mati tiap pemain, nilainya, dan poin juaranya.
  import ResultDialog from '@dudumain/shared/ui/ResultDialog.svelte';
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.result ? game.v : null);
  const a = $derived(v?.result);
  const over = $derived(v?.phase === 'over');
  const ranking = $derived(v && game.resultOpen ? game.resultOrder() : []);
  const places = $derived(v ? game.placings() : []);
  const closedCards = (s: number) =>
    [...a!.closed[s], ...a!.left[s]].sort(
      (x, y) => E.penalty(y, v!.board.aceSide) - E.penalty(x, v!.board.aceSide)
    );
  const note = $derived.by(() => {
    const parts = [];
    if (a && a.cleanSeat !== null) {
      parts.push(
        `${game.names(a.cleanSeat)} habis tanpa menutup kartu, jadi ronde langsung berakhir.`
      );
    }
    if (over) {
      parts.push('Poin terbanyak yang menang.');
    }
    return parts.join(' ');
  });
</script>

<ResultDialog {game} {note} class="by-penalty">
  {#if v && a}{#each ranking as s (s)}
      <li class={{ winner: places[s] === 1 }}>
        <b>{places[s]}</b>
        <div>
          <img alt="" src={game.portraits([v.seats[s].av])[0]} />
          <p>
            {game.names(s)}<small class="card-chips">
              <span>Nilai {a.penalties[s]}</span>{#each closedCards(s) as c (c)}<i
                  class={{ red: E.isRed(c) }}
                >
                  {E.cardLabel(c)}
                </i>{/each}
            </small>
          </p>
        </div>
        <strong>
          {#if game.scored}{v.scores[s]} poin<small>
              {over ? `${v.wins[s]}x juara 1` : `+${a.earned[s]}`}
            </small>{:else}{v.wins[s]}x<small>juara 1</small>{/if}
        </strong>
      </li>
    {/each}{/if}
</ResultDialog>
