<script lang="ts">
  import type { Balon } from './obrolan.svelte.ts';
  let { id, isi, el = $bindable() }: { id: string; isi: Balon | null; el?: HTMLElement } = $props();
  // Animasi CSS hanya bisa diulang lewat DOM: balon baru mengulang animasinya.
  $effect(() => {
    if (!isi?.n || !el) {
      return;
    }
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }); // balon baru mengulang animasinya
</script>

<p class={['say', { emo: isi?.emo }]} {id} bind:this={el} hidden={!isi}>{isi?.teks ?? ''}</p>
