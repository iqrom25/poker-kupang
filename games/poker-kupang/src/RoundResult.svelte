<script lang="ts">
  // Isi papan akhir ronde: juara, poin, dan sisa kartu juara 4.
  import ResultDialog from '@dudumain/shared/ui/ResultDialog.svelte';
  import { deadFine } from './engine.js';
  import { pt, cardsText, type Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.finished ? game.v : null);
  const over = $derived(v?.phase === 'over');
  const fine = $derived(v ? deadFine(v.cfg, v.left || []) : 0);
  const points = $derived.by(() => {
    const p = v?.cfg.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0];
    p[3] -= fine;
    return p;
  });
  const ranking = $derived(v && game.resultOpen ? game.resultOrder() : []);
  const note = $derived.by(() => {
    const parts = [];
    if (v?.left?.length) {
      const left = cardsText([...v.left].sort((a, b) => a - b));
      parts.push(`Sisa kartu ${game.names(v.order[3])}: ${left}.`);
    }
    if (fine) {
      parts.push(`Joker mati tangan: −${fine} poin.`);
    }
    return parts.join(' ');
  });
  const placeOf = (s: number, i: number) =>
    over
      ? 1 + ranking.findIndex((o) => v!.scores[o] === v!.scores[s] && v!.wins[o] === v!.wins[s])
      : i + 1;
  const gainText = (s: number, i: number) => {
    if (over) {
      return `${v!.wins[s]}x juara 1`;
    }
    return points[i] < 0 ? pt(points[i]) : `+${points[i]}`;
  };
</script>

<ResultDialog {game} {note}>
  {#if v}{#each ranking as s, i (s)}
      <li>
        <b>{placeOf(s, i)}</b>
        <div><img alt="" src={game.portraits([v.seats[s].av])[0]} />{game.names(s)}</div>
        {#if game.scored}<span>{gainText(s, i)}</span><strong>{pt(v.scores[s])} poin</strong>{/if}
      </li>
    {/each}{/if}
</ResultDialog>
