<script lang="ts">
  // Satu baris di atas tombol: status giliran dan hitung mundurnya di kiri, sisa kartu dan poinku di kanan.
  import type { AnyGameController } from './game-controller.svelte.ts';
  import SeatStats from './SeatStats.svelte';

  type Props = { game: AnyGameController; count: number; place?: number };
  const { game, count, place = 0 }: Props = $props();
  const seconds = $derived(game.secondsLeft);
</script>

<div id="turn-line">
  <div id="say" class={game.status.cls}>
    {#if seconds !== null}
      <b id="clock" class={{ hurry: seconds <= 5 }} role="timer">{seconds}</b>
    {:else if game.status.cls === 'mine'}
      <svg class="watch" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9.5 2.5h5M12 2.5V6M18.5 6.5l1.5 1.5" /><circle cx="12" cy="14" r="8" /><path
          class="hand"
          d="M12 10v4l2.5 2"
        />
      </svg>
    {/if}
    <p id="status" aria-live="polite">{game.status.text}</p>
  </div>
  {#if game.v}
    <div id="my-stats"><b>Kamu</b><SeatStats {game} seat={game.v.me} {count} {place} /></div>
  {/if}
</div>
