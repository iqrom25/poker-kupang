<script lang="ts">
  // Papan akhir ronde. Saat main bersama ditampilkan tanpa mengunci halaman, supaya chat tetap bisa dipakai.
  import { deadFine } from './engine.js';
  import { pt, cardsText, type Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v && ['end', 'over'].includes(game.v.phase) ? game.v : null);
  const over = $derived(v?.phase === 'over');
  const denda = $derived(v ? deadFine(v.cfg, v.left || []) : 0);
  const poin = $derived.by(() => {
    const p = v?.cfg.points === 'win' ? [1, 0, 0, 0] : [5, 3, 1, 0];
    p[3] -= denda;
    return p;
  });
  const urutan = $derived(v && game.hasil ? game.urutanHasil() : []);
  const catatan = $derived(
    v
      ? (v.left?.length
          ? `Sisa kartu ${game.names(v.order[3])}: ${cardsText([...v.left].sort((a, b) => a - b))}. `
          : '') +
          (denda ? `Joker mati tangan: −${denda} poin. ` : '') +
          (game.pemilik ? '' : `Menunggu ${v.seats[v.host].name} melanjutkan.`)
      : ''
  );
  const juara = (s: number, i: number) =>
    over
      ? 1 + urutan.findIndex((o) => v!.scores[o] === v!.scores[s] && v!.wins[o] === v!.wins[s])
      : i + 1;
  let el: HTMLDialogElement;
  // showModal() dan close() hanya ada di elemen <dialog>, tidak bisa lewat atribut.
  $effect(() => {
    document.body.classList.toggle('done', game.hasil);
    if (game.hasil && !el.open) {
      if (game.v?.code) {
        el.show();
      } else {
        el.showModal();
      }
    } else if (!game.hasil && el.open) {
      el.close();
    }
  });
</script>

<dialog
  id="result"
  class={{ side: !!game.v?.code }}
  bind:this={el}
  oncancel={(e) => e.preventDefault()}
>
  <h2>{over ? 'Permainan selesai' : `Ronde ${v?.round ?? ''} selesai`}</h2>
  <ol>
    {#if v}{#each urutan as s, i (s)}
        <li>
          <b>{juara(s, i)}</b>
          <div><img alt="" src={game.foto([v.seats[s].av])[0]} />{game.names(s)}</div>
          {#if game.scored}<span>
              {over ? `${v.wins[s]}x juara 1` : poin[i] < 0 ? pt(poin[i]) : `+${poin[i]}`}
            </span><strong>{pt(v.scores[s])} poin</strong>{/if}
        </li>
      {/each}{/if}
  </ol>
  <p id="resnote">{catatan}</p>
  <div class="row">
    <button
      id="next"
      class="big"
      hidden={!game.pemilik}
      onclick={() => game.send({ a: over ? 'again' : 'next' })}
    >
      {over ? 'Main lagi' : 'Ronde berikutnya'}
    </button><button
      id="resreset"
      class="quiet"
      hidden={!v?.code || !game.pemilik}
      onclick={() => game.send({ a: 'reset' })}
    >
      Ke lobby
    </button><button id="resquit" class="quiet" onclick={() => game.goHome()}>Ke menu</button>
  </div>
</dialog>
