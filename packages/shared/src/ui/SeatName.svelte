<script lang="ts">
  // Nama pemain di papan namanya, beserta keterangan bot atau pergi, dan tanda mic.
  import type { AnyGameController } from './game-controller.svelte.ts';
  import MicBadge from './MicBadge.svelte';

  const { game, seat }: { game: AnyGameController; seat: number } = $props();
  const player = $derived(game.v.seats[seat]);
  const suffix = $derived.by(() => {
    if (player.away) {
      return ' (pergi)';
    }
    return player.bot && game.v.code ? ' (bot)' : '';
  });
</script>

<span class="name-text">{player.name}{suffix}</span>{#if game.v.voice?.[seat]?.mic}<MicBadge
    loud={game.voice?.loud[seat]}
  />{/if}
