<script lang="ts">
  // Tampilan selama bermain: papan atas, papan nama pemain, status giliran, dan tombol langkah.
  import * as E from './engine.js';
  import { pt, type Game } from './game.svelte.ts';
  import type { View } from './types.ts';
  import TandaMic from '@dudumain/bersama/ui/TandaMic.svelte';

  const { game }: { game: Game } = $props();
  const v = $derived(game.v?.phase === 'lobby' ? null : game.v);
  const giliran = $derived(game.myTurn || game.myGift);
  // r: letak dari sudut pandangku, i: nomor kursi
  const lawan = $derived(
    [1, 2, 3].map((r) => {
      const i = v ? (v.me + r) % 4 : 0;
      return { r, i, juara: !!v && v.order.includes(i) };
    })
  );
  const poin = (v: View, i: number) => (game.scored ? ` · ${pt(v.scores[i])} poin` : '');
  const isi = (v: View, i: number, kartu: number) => {
    const pos = v.order.indexOf(i);
    return `${pos >= 0 ? 'Juara ' + (pos + 1) : kartu + ' kartu'}${poin(v, i)}`;
  };
</script>

<div id="hud" hidden={game.screen !== 'game'}>
  <header>
    <div id="mine">
      <b id="roundno">
        {v ? `Ronde ${v.round}${v.cfg.end === 'rounds' ? '/' + v.cfg.rounds : ''}` : ''}
      </b><span id="mypts" hidden={!game.scored}>{v ? `Poinmu ${pt(v.scores[v.me])}` : ''}</span>
    </div>
    <span id="flags">{game.bendera}</span><button
      id="snd"
      class={['mini', { off: !game.sound }]}
      onclick={() => game.gantiBunyi()}
    >
      Efek<span>: {game.sound ? 'nyala' : 'mati'}</span>
    </button><button id="help2" class="mini" onclick={() => (game.bukaAturan = true)}>
      Aturan
    </button><button
      id="reset"
      class="mini"
      hidden={!v?.code || !game.pemilik}
      onclick={() => game.reset()}
    >
      Reset
    </button><button id="quit" class="mini" onclick={() => game.keluar()}>Keluar</button>
  </header>
  {#each lawan as { r, i, juara } (r)}
    <div
      class={[
        'tag',
        { out: juara, on: !!v && !juara && v.turn === i && ['play', 'gift'].includes(v.phase) }
      ]}
      id="tag{r}"
      bind:this={game.tags[r]}
    >
      {#if v}{v.seats[i].name}{v.seats[i].away
          ? ' (pergi)'
          : v.seats[i].bot && v.code
            ? ' (bot)'
            : ''}{#if v.voice?.[i]?.mic}<TandaMic loud={game.suara?.loud[i]} />{/if}<small>
          {isi(v, i, v.counts[i])}
        </small>{#if v.passed[i] && !juara && v.phase === 'play'}<em>Skip</em>{/if}{/if}
    </div>
  {/each}
  {#if v?.shown}
    <div id="shown" role="status">
      <h2>{game.names(v.shown.by)} minta kocok ulang</h2>
      <ol>
        {#each v.shown.cards as c (c)}<li
            class={{ red: E.isRed(c) }}
            style:--x={c % 8}
            style:--y={c >> 3}
          >
            {E.cardLabel(c)}
          </li>{/each}
      </ol>
      <p>Tidak ada J, Q, K, atau joker. Kartu dikocok ulang sebentar lagi.</p>
    </div>
  {/if}
  <p id="toast" class={{ show: game.toastTampil }} role="status">{game.toastTeks}</p>
  <div id="bar">
    <div
      class={['tag', { out: !!v?.order.includes(v.me), on: giliran && !v?.order.includes(v.me) }]}
      id="tag0"
    >
      {#if v}Kamu<small>{isi(v, v.me, v.hand.length)}</small>{/if}
    </div>
    <div id="say">
      <p id="status" class={game.status.cls} aria-live="polite">{game.status.teks}</p>
      <b
        id="clock"
        class={{ hurry: game.jam !== null && game.jam <= 5 }}
        role="timer"
        hidden={game.jam === null}
      >
        {game.jam ?? ''}
      </b>
    </div>
    <div class="row">
      <button id="sort" class="quiet" hidden={!!v?.ask} onclick={() => game.gantiUrutan()}>
        {game.manual ? 'Urut: bebas' : game.sortBy === 'rank' ? 'Urut: nilai' : 'Urut: gambar'}
      </button>
      <button
        id="hint"
        class="quiet"
        hidden={!v?.cfg.hint || !!v.ask}
        disabled={!giliran}
        onclick={() => game.saran()}
      >
        Saran
      </button>
      <button
        id="skip"
        hidden={!!v?.ask}
        disabled={!game.myTurn || !v?.pile}
        onclick={() => game.skip()}
      >
        Skip
      </button>
      <button
        id="play"
        class="big"
        hidden={!!v?.ask}
        disabled={!giliran || !game.sel.size}
        onclick={() => game.mainkan()}
      >
        {game.myGift
          ? 'Berikan'
          : game.pilihan && game.pilihan.type !== 'single'
            ? `Mainkan ${E.TYPE_NAMES[game.pilihan.type as keyof typeof E.TYPE_NAMES]}`
            : 'Mainkan'}
      </button>
      <button id="askno" hidden={!v?.ask} onclick={() => game.send({ a: 'redeal', yes: false })}>
        Lanjut main
      </button>
      <button
        id="askyes"
        class="big"
        hidden={!v?.ask}
        onclick={() => game.send({ a: 'redeal', yes: true })}
      >
        Kocok ulang
      </button>
    </div>
  </div>
</div>
