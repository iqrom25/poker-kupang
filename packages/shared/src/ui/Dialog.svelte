<script lang="ts">
  import type { Snippet } from 'svelte';
  let {
    id,
    title,
    open = $bindable(),
    doneLabel = 'Selesai',
    onclose,
    children
  }: {
    id: string;
    title: string;
    open: boolean;
    doneLabel?: string;
    onclose?: () => void;
    children: Snippet;
  } = $props();
  let el: HTMLDialogElement;
  // showModal() dan close() hanya ada di elemen <dialog>, tidak bisa lewat atribut.
  $effect(() => {
    if (open && !el.open) {
      el.showModal();
      el.scrollTop = 0;
    } else if (!open && el.open) {
      el.close();
    }
  });
</script>

<dialog
  {id}
  bind:this={el}
  onclose={() => {
    open = false;
    onclose?.();
  }}
>
  <h2>{title}</h2>
  {@render children()}
  <div class="row"><button class="big" onclick={() => el.close()}>{doneLabel}</button></div>
</dialog>
