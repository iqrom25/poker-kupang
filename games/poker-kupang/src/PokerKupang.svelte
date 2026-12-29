<script lang="ts">
  import { LIMITS } from './engine.js';
  import { Game } from './game.svelte.ts';
  import { RULES_HTML, OPTS } from './settings.ts';
  import GamePage from '@dudumain/shared/ui/GamePage.svelte';
  import RoundResult from './RoundResult.svelte';
  import GameTable from './GameTable.svelte';

  const game = new Game();
  const c = $derived(game.cfg);
  const hiddenOpts = $derived({
    rounds: c.end !== 'rounds',
    target: c.end !== 'points',
    points: c.end === 'endless',
    dead: !c.joker || c.end === 'endless'
  });
</script>

<GamePage {game} rules={RULES_HTML} opts={OPTS} limits={LIMITS} {hiddenOpts}>
  <GameTable {game} />
  {#snippet result()}<RoundResult {game} />{/snippet}
</GamePage>
