<script lang="ts">
  // Dialog Pengaturan. opts = daftar pilihan, limits = rentang angka yang boleh diisi sendiri, hiddenOpts = pilihan yang sedang tidak berlaku.
  import { untrack } from 'svelte';
  import { suitHtml, type SettingOption } from './setting-options.ts';
  import type { AnyGameController } from './game-controller.svelte.ts';
  import Dialog from './Dialog.svelte';
  import beachImage from '../../assets/arena-pantai.webp';
  import guardPostImage from '../../assets/arena-ronda.webp';
  import schoolImage from '../../assets/arena-sekolah.webp';
  import terraceImage from '../../assets/arena-teras.webp';

  const {
    game,
    opts,
    limits,
    hiddenOpts
  }: {
    game: AnyGameController;
    opts: SettingOption[];
    limits: Record<string, number[]>;
    hiddenOpts: Record<string, boolean>;
  } = $props();
  const ARENA_IMAGES: Record<string, string> = {
    pantai: beachImage,
    ronda: guardPostImage,
    sekolah: schoolImage,
    teras: terraceImage
  };
  const values = $derived(game.cfg as unknown as Record<string, string | number | boolean>);
  const custom = $state<Record<string, boolean>>({}); // pilihan yang sedang memakai angka isian sendiri
  const numberInputs: Record<string, HTMLInputElement> = $state({});

  // Isian angka memakai nilai DOM-nya sendiri selama diketik, jadi disiapkan sekali tiap dialog dibuka.
  // untrack: pengaturan yang berubah saat mengetik tidak boleh menyiapkan ulang isiannya.
  $effect.pre(() => {
    if (game.settingsOpen) {
      untrack(prepareInputs);
    }
  });
  function prepareInputs() {
    for (const [k, , ch] of opts) {
      if (limits[k]) {
        const v = (game.cfg as Record<string, unknown>)[k];
        custom[k] = ch!.every(([x]) => x !== v);
        if (numberInputs[k]) {
          numberInputs[k].value = String(v);
        }
      }
    }
  }
  function choose(k: string, v: unknown) {
    custom[k] = false;
    game.setCfg(k, v);
    game.sendCfg();
  }
  function useCustom(k: string) {
    custom[k] = true;
    const n = numberInputs[k];
    n.hidden = false;
    n.value = String(values[k]);
    n.focus();
    n.select();
    game.sendCfg();
  }
  function onType(k: string) {
    const [lo, hi] = limits[k];
    const n = Math.min(hi, numberInputs[k].valueAsNumber);
    if (n >= lo) {
      game.setCfg(k, Math.round(n));
    }
  }
  // angka di luar rentang kembali ke nilai sah terakhir
  function restoreValue(k: string) {
    numberInputs[k].value = String(values[k]);
    game.sendCfg();
  }
</script>

<Dialog id="cfg" title="Pengaturan" bind:open={game.settingsOpen}>
  <div id="opts">
    {#each opts as [k, title, ch, note] (k)}
      <fieldset id="opt-{k}" hidden={hiddenOpts[k]}>
        {#if ch}
          <legend>{title}</legend>
          <div class={['seg', { views: k === 'arena' }]}>
            {#each ch as [val, label], i (i)}<label>
                <input
                  type="radio"
                  id="{k}-{i}"
                  name={k}
                  checked={!custom[k] && values[k] === val}
                  onchange={() => choose(k, val)}
                /><span>
                  {#if k === 'arena'}<img alt="" src={ARENA_IMAGES[val as string]} />{/if}{label}
                </span>
              </label>{/each}
            {#if limits[k]}
              <label>
                <input
                  type="radio"
                  id="{k}-custom"
                  name={k}
                  checked={custom[k]}
                  onchange={() => useCustom(k)}
                /><span>Custom</span>
              </label><input
                type="number"
                class="num"
                id="{k}-num"
                bind:this={numberInputs[k]}
                aria-label="Isi sendiri, {limits[k].join(' sampai ')}"
                inputmode="numeric"
                min={limits[k][0]}
                max={limits[k][1]}
                step="1"
                hidden={!custom[k]}
                oninput={() => onType(k)}
                onchange={() => restoreValue(k)}
              />
            {/if}
          </div>
        {:else}
          <label class="switch">
            <span>{title}</span><input
              type="checkbox"
              role="switch"
              id={k}
              checked={!!values[k]}
              onchange={(e) => choose(k, e.currentTarget.checked)}
            />
          </label>
        {/if}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- teks tetap dari daftar pengaturan -->
        {#if note}<p>{@html suitHtml(note)}</p>{/if}
      </fieldset>
    {/each}
  </div>
</Dialog>
