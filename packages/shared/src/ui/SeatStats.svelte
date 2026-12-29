<script lang="ts">
  // Sisa kartu dan poin dalam satu baris kecil, dipakai di papan nama lawan dan di baris pemain sendiri.
  import type { AnyGameController } from './game-controller.svelte.ts';
  import { pt } from './setting-options.ts';

  type Props = {
    game: AnyGameController;
    seat: number;
    count: number;
    closed?: number;
    place?: number;
  };
  const { game, seat, count, closed = 0, place = 0 }: Props = $props();
</script>

<small class="stats">
  {#if place}
    <span>Juara {place}</span>
  {:else}
    <span aria-label="{count} kartu">
      <svg class="card-icon" viewBox="0 0 20 20" aria-hidden="true">
        <rect x="8" y="3" width="9" height="13" rx="2" transform="rotate(12 12 10)" opacity=".5" />
        <rect x="3" y="3" width="10" height="14" rx="2" transform="rotate(-6 8 10)" />
      </svg>{count}
    </span>
  {/if}
  {#if closed}<span>{closed} tutup</span>{/if}
  {#if game.scored}<span>{pt(game.v.scores[seat])} pt</span>{/if}
</small>
