<script lang="ts">
  // Papan akhir ronde: kartu yang ditutup atau mati tiap pemain, nilainya, dan poin juaranya. Saat main bersama tidak mengunci halaman, supaya chat tetap bisa dipakai.
  import * as E from './engine.js';
  import type { Game } from './game.svelte.ts';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.akhir ? game.v : null);
  const a = $derived(v?.akhir);
  const over = $derived(v?.phase === 'over');
  const ranking = $derived(v && game.resultOpen ? game.resultOrder() : []);
  const places = $derived(v ? game.placings() : []);
  const closedCards = (s: number) =>
    [...a!.tutup[s], ...a!.sisa[s]].sort(
      (x, y) => E.penalty(y, v!.meja.arah) - E.penalty(x, v!.meja.arah)
    );
  const note = $derived(
    !v
      ? ''
      : [
          a!.bersih !== null
            ? `${game.names(a!.bersih)} habis tanpa menutup kartu, jadi ronde langsung berakhir.`
            : '',
          over ? 'Poin terbanyak yang menang.' : '',
          game.isHost ? '' : `Menunggu ${v.seats[v.host].name} melanjutkan.`
        ]
          .filter(Boolean)
          .join(' ')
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
  class={['seven-spades', { side: !!game.v?.code }]}
  bind:this={el}
  oncancel={(e) => e.preventDefault()}
>
  <h2>{over ? 'Permainan selesai' : `Ronde ${v?.round ?? ''} selesai`}</h2>
  <ol>
    {#if v && a}{#each ranking as s (s)}
        <li class={{ winner: places[s] === 1 }}>
          <b>{places[s]}</b>
          <div>
            <img alt="" src={game.portraits([v.seats[s].av])[0]} />
            <p>
              {game.names(s)}<small class="closed">
                <span>Nilai {a.nilai[s]}</span>{#each closedCards(s) as c (c)}<i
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
  <p id="resnote">{note}</p>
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
