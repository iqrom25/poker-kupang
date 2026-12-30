<script lang="ts">
  // Kerangka satu halaman permainan: menu, lobi, meja, chat, dan dialog. Isi meja dan papan hasilnya diberikan tiap permainan.
  import './game.css';
  import './hud.css';
  import { onMount, type Snippet } from 'svelte';
  import type { AnyGameController } from './game-controller.svelte.ts';
  import type { SettingOption } from './setting-options.ts';
  import Bubble from './Bubble.svelte';
  import Dialog from './Dialog.svelte';
  import HomeScreen, { type HomeBanner } from './HomeScreen.svelte';
  import Lobby from './Lobby.svelte';
  import SocialBar from './SocialBar.svelte';
  import SettingsDialog from './SettingsDialog.svelte';
  import AvatarDialog from './AvatarDialog.svelte';

  const {
    game,
    rules,
    opts,
    limits,
    hiddenOpts,
    banner,
    children,
    result
  }: {
    game: AnyGameController;
    rules: string;
    opts: SettingOption[];
    limits: Record<string, number[]>;
    hiddenOpts: Record<string, boolean>;
    banner?: HomeBanner;
    children: Snippet;
    result: Snippet;
  } = $props();
  let canvas: HTMLCanvasElement;
  onMount(() => {
    game.start(canvas);
  });
  // <body> ada di luar komponen ini, sedangkan gaya halaman bergantung pada layarnya.
  $effect(() => {
    document.body.dataset.screen = game.screen;
  });
</script>

<svelte:window onkeydown={(e) => game.onKey(e)} />

<canvas id="stage" bind:this={canvas} aria-label="Meja permainan {game.info.title}"></canvas>

<HomeScreen {game} {banner} />

<Lobby {game} />
{@render children()}
{#each [0, 1, 2, 3] as r (r)}<Bubble
    id="say{r}"
    bubble={game.chat.bubbles['say' + r]}
    bind:el={game.bubbles[r]}
  />{/each}
{#if game.voice}<SocialBar chat={game.chat} voice={game.voice} />{/if}

{@render result()}
<SettingsDialog {game} {opts} {limits} {hiddenOpts} />
<AvatarDialog
  bind:open={game.avatarOpen}
  avatar={game.avatar}
  portraits={game.portraits}
  onpick={(a) => game.setAvatar(a)}
  onclose={() => game.sendAvatar()}
/>
<Dialog id="help" title="Cara main" doneLabel="Tutup" bind:open={game.rulesOpen}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- teks aturan ditulis di repo ini -->
  <div id="rules">{@html rules}</div>
</Dialog>
