<script lang="ts">
  // Papan akhir ronde: kartu yang ditutup atau mati tiap pemain, poinnya, dan totalnya. Saat main bersama tidak mengunci halaman, supaya chat tetap bisa dipakai.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';

  let { game }: { game: Game } = $props();
  const v = $derived(game.v?.akhir ? game.v : null), a = $derived(v?.akhir), over = $derived(v?.phase === 'over');
  const urutan = $derived(v && game.hasil ? game.urutanHasil() : []), juara = $derived(v ? game.peringkat() : []);
  const kartu = (s: number) => [...a!.tutup[s], ...a!.sisa[s]].sort((x, y) => E.poin(y, v!.meja.arah) - E.poin(x, v!.meja.arah));
  const catatan = $derived(!v ? '' : [a!.bersih !== null ? `${game.names(a!.bersih)} habis tanpa menutup kartu, jadi ronde langsung berakhir.` : '', over ? 'Total poin terkecil yang menang.' : '', game.pemilik ? '' : `Menunggu ${v.seats[v.host].name} melanjutkan.`].filter(Boolean).join(' '));
  let el: HTMLDialogElement;
  $effect(() => { document.body.classList.toggle('done', game.hasil); if (game.hasil && !el.open) { if (game.v?.code) el.show(); else el.showModal(); } else if (!game.hasil && el.open) el.close(); });
</script>

<dialog id="result" class={['sekop', { side: !!game.v?.code }]} bind:this={el} oncancel={e => e.preventDefault()}>
  <h2>{over ? 'Permainan selesai' : `Ronde ${v?.round ?? ''} selesai`}</h2>
  <ol>
    {#if v && a}{#each urutan as s (s)}
      <li class={{ satu: juara[s] === 1 }}>
        <b>{juara[s]}</b>
        <div><img alt="" src={game.foto([v.seats[s].av])[0]}><p>{game.names(s)}<small class="mati">{#each kartu(s) as c (c)}<i class={{ red: E.isRed(c) }}>{E.cardLabel(c)}</i>{:else}Tidak ada kartu tertutup{/each}</small></p></div>
        <strong>{#if game.scored}{v.scores[s]} poin<small>ronde ini +{a.poin[s]}</small>{:else}{a.poin[s]} poin<small>{v.wins[s]}x juara 1</small>{/if}</strong>
      </li>
    {/each}{/if}
  </ol>
  <p id="resnote">{catatan}</p>
  <div class="row"><button id="next" class="big" hidden={!game.pemilik} onclick={() => game.send({ a: over ? 'again' : 'next' })}>{over ? 'Main lagi' : 'Ronde berikutnya'}</button><button id="resreset" class="quiet" hidden={!v?.code || !game.pemilik} onclick={() => game.send({ a: 'reset' })}>Ke lobby</button><button id="resquit" class="quiet" onclick={() => game.goHome()}>Ke menu</button></div>
</dialog>
