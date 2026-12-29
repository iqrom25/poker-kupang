<script lang="ts">
  // Baris atas selama bermain: ronde, poinku, ringkasan pengaturan, dan tombol kecil.
  import type { AnyGameController } from './game-controller.svelte.ts';
  import { pt } from './setting-options.ts';

  const { game }: { game: AnyGameController } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const roundText = $derived.by(() => {
    if (!v) {
      return '';
    }
    return `Ronde ${v.round}${v.cfg.end === 'rounds' ? '/' + v.cfg.rounds : ''}`;
  });
</script>

<header>
  <div id="mine">
    <b id="roundno">{roundText}</b><span id="mypts" hidden={!game.scored}>
      {v ? `Poinmu ${pt(v.scores[v.me])}` : ''}
    </span>
  </div>
  <span id="flags">{game.flags}</span><button
    id="snd"
    class={['mini', { off: !game.sound }]}
    onclick={() => game.toggleSound()}
  >
    Efek<span>: {game.sound ? 'nyala' : 'mati'}</span>
  </button><button id="help2" class="mini" onclick={() => (game.rulesOpen = true)}>
    Aturan
  </button><button
    id="reset"
    class="mini"
    hidden={!v?.code || !game.isHost}
    onclick={() => game.reset()}
  >
    Reset
  </button><button id="quit" class="mini" onclick={() => game.quit()}>Keluar</button>
</header>
