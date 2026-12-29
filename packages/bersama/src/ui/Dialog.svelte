<script lang="ts">
  import type { Snippet } from 'svelte';
  let {
    id,
    judul,
    buka = $bindable(),
    selesai = 'Selesai',
    onclose,
    children
  }: {
    id: string;
    judul: string;
    buka: boolean;
    selesai?: string;
    onclose?: () => void;
    children: Snippet;
  } = $props();
  let el: HTMLDialogElement;
  // showModal() dan close() hanya ada di elemen <dialog>, tidak bisa lewat atribut.
  $effect(() => {
    if (buka && !el.open) {
      el.showModal();
      el.scrollTop = 0;
    } else if (!buka && el.open) {
      el.close();
    }
  });
</script>

<dialog
  {id}
  bind:this={el}
  onclose={() => {
    buka = false;
    onclose?.();
  }}
>
  <h2>{judul}</h2>
  {@render children()}
  <div class="row"><button class="big" onclick={() => el.close()}>{selesai}</button></div>
</dialog>
