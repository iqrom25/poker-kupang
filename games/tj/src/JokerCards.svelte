<script lang="ts">
  // Deretan kartu kecil yang menjadi joker di ronde ini.
  import * as E from './engine.js';

  const { jokers }: { jokers: number[] } = $props();
</script>

{#each jokers as c (c)}<b class={['joker-card', { red: E.isRed(c) }]}>{E.cardLabel(c)}</b>{/each}
