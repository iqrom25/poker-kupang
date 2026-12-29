<script lang="ts">
  import type { Bubble } from './chat-state.svelte.ts';
  let {
    id,
    bubble,
    el = $bindable()
  }: { id: string; bubble: Bubble | null; el?: HTMLElement } = $props();
  // Animasi CSS hanya bisa diulang lewat DOM: balon baru mengulang animasinya.
  $effect(() => {
    if (!bubble?.n || !el) {
      return;
    }
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  });
</script>

<p class={['say', { emo: bubble?.emo }]} {id} bind:this={el} hidden={!bubble}>
  {bubble?.text ?? ''}
</p>
