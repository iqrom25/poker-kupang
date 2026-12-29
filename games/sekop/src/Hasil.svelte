<script lang="ts">
  // Papan akhir ronde: kartu yang ditutup atau mati tiap pemain, nilainya, dan poin juaranya. Saat main bersama tidak mengunci halaman, supaya chat tetap bisa dipakai.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.akhir ? game.v : null);
  const a = $derived(v?.akhir);
  const over = $derived(v?.phase === 'over');
  const urutan = $derived(v && game.hasil ? game.urutanHasil() : []);
  const juara = $derived(v ? game.peringkat() : []);
  const kartu = (s: number) =>
    [...a!.tutup[s], ...a!.sisa[s]].sort(
      (x, y) => E.beban(y, v!.meja.arah) - E.beban(x, v!.meja.arah)
    );
  const catatan = $derived(
    !v
      ? ''
      : [
          a!.bersih !== null
            ? `${game.names(a!.bersih)} habis tanpa menutup kartu, jadi ronde langsung berakhir.`
            : '',
          over ? 'Poin terbanyak yang menang.' : '',
          game.pemilik ? '' : `Menunggu ${v.seats[v.host].name} melanjutkan.`
        ]
          .filter(Boolean)
          .join(' ')
  );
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
  class={['sekop', { side: !!game.v?.code }]}
  bind:this={el}
  oncancel={(e) => e.preventDefault()}
>
  <h2>{over ? 'Permainan selesai' : `Ronde ${v?.round ?? ''} selesai`}</h2>
  <ol>
    {#if v && a}{#each urutan as s (s)}
        <li class={{ satu: juara[s] === 1 }}>
          <b>{juara[s]}</b>
          <div>
            <img alt="" src={game.foto([v.seats[s].av])[0]} />
            <p>
              {game.names(s)}<small class="mati">
                <span>Nilai {a.nilai[s]}</span>{#each kartu(s) as c (c)}<i
                    class={{ red: E.isRed(c) }}
                  >
                    {E.cardLabel(c)}
                  </i>{/each}
              </small>
            </p>
          </div>
          <strong>
            {#if game.scored}{v.scores[s]} poin<small>
                {over ? `${v.wins[s]}x juara 1` : `+${a.dapat[s]}`}
              </small>{:else}{v.wins[s]}x<small>juara 1</small>{/if}
          </strong>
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
