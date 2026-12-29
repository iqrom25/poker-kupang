<script lang="ts">
  import { LIMITS } from './engine.js';
  import { Game } from './game.svelte.ts';
  import { ATURAN, OPTS } from './pengaturan.ts';
  import Halaman from '@dudumain/bersama/ui/Halaman.svelte';
  import Hasil from './Hasil.svelte';
  import Meja from './Meja.svelte';

  const game = new Game();
  const c = $derived(game.cfg);
  const sembunyi = $derived({
    rounds: c.end !== 'rounds',
    target: c.end !== 'points',
    points: c.end === 'endless',
    dead: !c.joker || c.end === 'endless'
  });
</script>

<Halaman {game} aturan={ATURAN} opts={OPTS} batas={LIMITS} {sembunyi}>
  <Meja {game} />
  {#snippet hasil()}<Hasil {game} />{/snippet}
</Halaman>
