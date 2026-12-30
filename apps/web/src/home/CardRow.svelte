<script lang="ts">
  import { cardPosition } from './card-position.ts';

  const { cards }: { cards: string } = $props();
</script>

<span class="cards" role="img" aria-label={cards}>
  {#each cards.split(' ') as k (k)}<i style={cardPosition(k)}></i>{/each}
</span>
