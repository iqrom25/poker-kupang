<script lang="ts">
  // Kalimat status giliran dan hitung mundurnya.
  import type { AnyGameController } from './game-controller.svelte.ts';

  const { game }: { game: AnyGameController } = $props();
  const seconds = $derived(game.secondsLeft);
</script>

<div id="say">
  <p id="status" class={game.status.cls} aria-live="polite">{game.status.text}</p>
  <b
    id="clock"
    class={{ hurry: seconds !== null && seconds <= 5 }}
    role="timer"
    hidden={seconds === null}
  >
    {seconds ?? ''}
  </b>
</div>
