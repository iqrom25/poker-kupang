<script lang="ts">
  // Papan akhir ronde. Isi barisnya diberikan tiap permainan. Saat main bersama ditampilkan tanpa mengunci halaman, supaya chat tetap bisa dipakai.
  import type { ClassValue } from 'svelte/elements';
  import type { Snippet } from 'svelte';
  import type { AnyGameController } from './game-controller.svelte.ts';

  const {
    game,
    note,
    class: className,
    children
  }: {
    game: AnyGameController;
    note: string; // kalimat di bawah daftar, sebelum "Menunggu ... melanjutkan"
    class?: ClassValue;
    children: Snippet;
  } = $props();
  const v = $derived(game.finished ? game.v : null);
  const over = $derived(v?.phase === 'over');
  const waiting = $derived(
    v && !game.isHost ? `Menunggu ${v.seats[v.host].name} melanjutkan.` : ''
  );
  let el: HTMLDialogElement;
  // showModal() dan close() hanya ada di elemen <dialog>, tidak bisa lewat atribut.
  $effect(() => {
    document.body.classList.toggle('done', game.resultOpen);
    if (game.resultOpen && !el.open) {
      if (game.v?.code) {
        el.show();
      } else {
        el.showModal();
      }
    } else if (!game.resultOpen && el.open) {
      el.close();
    }
  });
</script>

<dialog
  id="result"
  class={[className, { side: !!game.v?.code }]}
  bind:this={el}
  oncancel={(e) => e.preventDefault()}
>
  <h2>{over ? 'Permainan selesai' : `Ronde ${v?.round ?? ''} selesai`}</h2>
  <ol>
    {@render children()}
  </ol>
  <p id="resnote">{[note, waiting].filter(Boolean).join(' ')}</p>
  <div class="row">
    <button
      id="next"
      class="big"
      hidden={!game.isHost}
      onclick={() => game.send({ a: over ? 'again' : 'next' })}
    >
      {over ? 'Main lagi' : 'Ronde berikutnya'}
    </button><button
      id="resreset"
      class="quiet"
      hidden={!v?.code || !game.isHost}
      onclick={() => game.send({ a: 'reset' })}
    >
      Ke lobby
    </button><button id="resquit" class="quiet" onclick={() => game.goHome()}>Ke menu</button>
  </div>
</dialog>
