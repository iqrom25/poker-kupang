<script lang="ts">
  import { LIMITS } from './engine.js';
  import { OPTS, suitHtml } from './pengaturan.ts';
  import type { Game } from './game.svelte.ts';
  import Dialog from '@dudumain/bersama/ui/Dialog.svelte';
  import pantai from '@dudumain/bersama/aset/arena-pantai.webp';
  import ronda from '@dudumain/bersama/aset/arena-ronda.webp';
  import sekolah from '@dudumain/bersama/aset/arena-sekolah.webp';
  import teras from '@dudumain/bersama/aset/arena-teras.webp';

  let { game }: { game: Game } = $props();
  const GAMBAR: Record<string, string> = { pantai, ronda, sekolah, teras }, batas = LIMITS as unknown as Record<string, [number, number]>;
  const c = $derived(game.cfg), nilai = $derived(game.cfg as unknown as Record<string, string | number | boolean>);
  const sembunyi = $derived<Record<string, boolean>>({ rounds: c.end !== 'rounds', target: c.end !== 'points', points: c.end === 'endless', dead: !c.joker || c.end === 'endless' });
  let custom = $state<Record<string, boolean>>({}); // pilihan yang sedang memakai angka isian sendiri
  const angka: Record<string, HTMLInputElement> = {};

  $effect.pre(() => { if (game.bukaCfg) mulai(); });
  function mulai() { for (const [k, , ch] of OPTS) if (batas[k]) { const v = (game.cfg as Record<string, unknown>)[k]; custom[k] = ch!.every(([x]) => x !== v); if (angka[k]) angka[k].value = String(v); } }
  function pilih(k: string, v: unknown) { custom[k] = false; game.setCfg(k, v); game.kirimCfg(); }
  function isiSendiri(k: string) { custom[k] = true; const n = angka[k]; n.hidden = false; n.value = String(nilai[k]); n.focus(); n.select(); game.kirimCfg(); }
  function ketik(k: string) { const [lo, hi] = batas[k], n = Math.min(hi, angka[k].valueAsNumber); if (n >= lo) game.setCfg(k, Math.round(n)); }
  function rapikan(k: string) { angka[k].value = String(nilai[k]); game.kirimCfg(); } // angka di luar rentang kembali ke nilai sah terakhir
</script>

<Dialog id="cfg" judul="Pengaturan" bind:buka={game.bukaCfg}>
  <div id="opts">
    {#each OPTS as [k, judul, ch, catatan] (k)}
      <fieldset id="opt-{k}" hidden={sembunyi[k]}>
        {#if ch}
          <legend>{judul}</legend>
          <div class={['seg', { views: k === 'arena' }]}>
            {#each ch as [val, teks], i (i)}<label><input type="radio" id="{k}-{i}" name={k} checked={!custom[k] && nilai[k] === val} onchange={() => pilih(k, val)}><span>{#if k === 'arena'}<img alt="" src={GAMBAR[val as string]}>{/if}{teks}</span></label>{/each}
            {#if batas[k]}
              <label><input type="radio" id="{k}-custom" name={k} checked={custom[k]} onchange={() => isiSendiri(k)}><span>Custom</span></label><input type="number" class="num" id="{k}-num" bind:this={angka[k]} aria-label="Isi sendiri, {batas[k].join(' sampai ')}" inputmode="numeric" min={batas[k][0]} max={batas[k][1]} step="1" hidden={!custom[k]} oninput={() => ketik(k)} onchange={() => rapikan(k)}>
            {/if}
          </div>
        {:else}
          <label class="switch"><span>{judul}</span><input type="checkbox" role="switch" id={k} checked={!!nilai[k]} onchange={e => pilih(k, e.currentTarget.checked)}></label>
        {/if}
        {#if catatan}<p>{@html suitHtml(catatan)}</p>{/if}
      </fieldset>
    {/each}
  </div>
</Dialog>
