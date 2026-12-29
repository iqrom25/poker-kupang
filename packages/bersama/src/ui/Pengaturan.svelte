<script lang="ts">
  // Dialog Pengaturan. opts = daftar pilihan, batas = rentang angka yang boleh diisi sendiri, sembunyi = pilihan yang sedang tidak berlaku.
  import { suitHtml, type Pilihan } from './pilihan.ts';
  import type { SemuaPermainan } from './permainan.svelte.ts';
  import Dialog from './Dialog.svelte';
  import pantai from '../../aset/arena-pantai.webp';
  import ronda from '../../aset/arena-ronda.webp';
  import sekolah from '../../aset/arena-sekolah.webp';
  import teras from '../../aset/arena-teras.webp';

  const {
    game,
    opts,
    batas,
    sembunyi
  }: {
    game: SemuaPermainan;
    opts: Pilihan[];
    batas: Record<string, number[]>;
    sembunyi: Record<string, boolean>;
  } = $props();
  const GAMBAR: Record<string, string> = { pantai, ronda, sekolah, teras };
  const nilai = $derived(game.cfg as unknown as Record<string, string | number | boolean>);
  const custom = $state<Record<string, boolean>>({}); // pilihan yang sedang memakai angka isian sendiri
  const angka: Record<string, HTMLInputElement> = $state({});

  // Menyiapkan isian angka saat dialog dibuka.
  $effect.pre(() => {
    if (game.bukaCfg) {
      mulai();
    }
  });
  function mulai() {
    for (const [k, , ch] of opts) {
      if (batas[k]) {
        const v = (game.cfg as Record<string, unknown>)[k];
        custom[k] = ch!.every(([x]) => x !== v);
        if (angka[k]) {
          angka[k].value = String(v);
        }
      }
    }
  }
  function pilih(k: string, v: unknown) {
    custom[k] = false;
    game.setCfg(k, v);
    game.kirimCfg();
  }
  function isiSendiri(k: string) {
    custom[k] = true;
    const n = angka[k];
    n.hidden = false;
    n.value = String(nilai[k]);
    n.focus();
    n.select();
    game.kirimCfg();
  }
  function ketik(k: string) {
    const [lo, hi] = batas[k];
    const n = Math.min(hi, angka[k].valueAsNumber);
    if (n >= lo) {
      game.setCfg(k, Math.round(n));
    }
  }
  // angka di luar rentang kembali ke nilai sah terakhir
  function rapikan(k: string) {
    angka[k].value = String(nilai[k]);
    game.kirimCfg();
  }
</script>

<Dialog id="cfg" judul="Pengaturan" bind:buka={game.bukaCfg}>
  <div id="opts">
    {#each opts as [k, judul, ch, catatan] (k)}
      <fieldset id="opt-{k}" hidden={sembunyi[k]}>
        {#if ch}
          <legend>{judul}</legend>
          <div class={['seg', { views: k === 'arena' }]}>
            {#each ch as [val, teks], i (i)}<label>
                <input
                  type="radio"
                  id="{k}-{i}"
                  name={k}
                  checked={!custom[k] && nilai[k] === val}
                  onchange={() => pilih(k, val)}
                /><span>
                  {#if k === 'arena'}<img alt="" src={GAMBAR[val as string]} />{/if}{teks}
                </span>
              </label>{/each}
            {#if batas[k]}
              <label>
                <input
                  type="radio"
                  id="{k}-custom"
                  name={k}
                  checked={custom[k]}
                  onchange={() => isiSendiri(k)}
                /><span>Custom</span>
              </label><input
                type="number"
                class="num"
                id="{k}-num"
                bind:this={angka[k]}
                aria-label="Isi sendiri, {batas[k].join(' sampai ')}"
                inputmode="numeric"
                min={batas[k][0]}
                max={batas[k][1]}
                step="1"
                hidden={!custom[k]}
                oninput={() => ketik(k)}
                onchange={() => rapikan(k)}
              />
            {/if}
          </div>
        {:else}
          <label class="switch">
            <span>{judul}</span><input
              type="checkbox"
              role="switch"
              id={k}
              checked={!!nilai[k]}
              onchange={(e) => pilih(k, e.currentTarget.checked)}
            />
          </label>
        {/if}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- teks tetap dari daftar pengaturan -->
        {#if catatan}<p>{@html suitHtml(catatan)}</p>{/if}
      </fieldset>
    {/each}
  </div>
</Dialog>
