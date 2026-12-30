<script lang="ts">
  import { LIMITS } from './engine.js';
  import { Game } from './game.svelte.ts';
  import { RULES_HTML, OPTS } from './settings.ts';
  import GamePage from '@dudumain/shared/ui/GamePage.svelte';
  import RoundResult from './RoundResult.svelte';
  import boardImage from './images/home-board.webp';
  import GameTable from './GameTable.svelte';
  import '@dudumain/shared/ui/penalty-game.css';
  import './tj.css';

  const BANNER = { image: boardImage, title: 'Mari katong maen!', note: 'Lu jago? Buktikan!' };
  const game = new Game();
  const c = $derived(game.cfg);
  const hiddenOpts = $derived({
    rounds: c.end !== 'rounds',
    target: c.end !== 'points',
    discardJoker: c.hideJoker,
    hint: c.hideJoker
  });
</script>

<GamePage {game} rules={RULES_HTML} opts={OPTS} limits={LIMITS} {hiddenOpts} banner={BANNER}>
  <GameTable {game} />
  {#snippet result()}<RoundResult {game} />{/snippet}
</GamePage>
