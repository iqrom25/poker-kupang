<script lang="ts">
  // Ajakan menghafal joker dan hitungannya, di tengah layar selama joker masih dibuka.
  import type { Game } from './game.svelte.ts';
  import JokerCards from './JokerCards.svelte';

  const { game }: { game: Game } = $props();
</script>

<div id="joker-peek">
  <p>Hafalkan jokernya</p>
  <div><JokerCards jokers={game.jokers} /></div>
  {#key game.peekCount}<b class="count" role="timer">{game.peekCount}</b>{/key}
</div>
