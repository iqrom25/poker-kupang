<script lang="ts">
  import CardRow from './CardRow.svelte';
  import PracticeTable from './PracticeTable.svelte';
  import { KUPANG_LESSONS, SPADES_LESSONS, TJ_LESSONS } from './lessons.ts';

  type GameName = 'kupang' | 'spades' | 'tj';
  const LINKS: Record<string, GameName> = {
    '#how-to-play-7-sekop': 'spades',
    '#how-to-play-tj': 'tj'
  };
  const PENALTIES = [
    ['7♦', '100'],
    ['8♦', '80'],
    ['6♦', '60'],
    ['3♦', '3']
  ];
  const TJ_PENALTIES = [
    ['A♠', '1'],
    ['7♥', '7'],
    ['K♣', '10']
  ];
  let game = $state<GameName>('kupang');
  function followHash() {
    game = LINKS[location.hash] ?? game;
  }
  // Alamat halaman hanya bisa dibaca di browser: link ke cara main sebuah permainan membuka tab-nya.
  $effect(followHash);
</script>

<svelte:window onhashchange={followHash} />

<section id="how-to-play">
  <h2>Cara main</h2>
  <p>Pilih permainannya, lalu coba langsung di meja latihan.</p>
  <div class="game-tabs" role="group" aria-label="Pilih permainan">
    <button class="kupang" aria-pressed={game === 'kupang'} onclick={() => (game = 'kupang')}>
      Poker Kupang
    </button>
    <button
      id="how-to-play-7-sekop"
      class="spades"
      aria-pressed={game === 'spades'}
      onclick={() => (game = 'spades')}
    >
      7 Sekop
    </button>
    <button
      id="how-to-play-tj"
      class="tj"
      aria-pressed={game === 'tj'}
      onclick={() => (game = 'tj')}
    >
      TJ
    </button>
  </div>

  <div class="lesson kupang" hidden={game !== 'kupang'}>
    <h3>Habiskan kartumu duluan</h3>
    <p>Kartu dibagi rata ke empat pemain. Yang habis duluan jadi juara 1, yang terakhir juara 4.</p>
    <PracticeTable lessons={KUPANG_LESSONS} question="Mana yang bisa melawan?" />
    <div class="order">
      <h4>Urutan kartu</h4>
      <CardRow cards="3♥ 4♥ 5♥ 6♥ 7♥ 8♥ 9♥ 10♥ J♥ Q♥ K♥ A♥ 2♥" />
      <p><span>Paling kecil</span><span>Paling besar</span></p>
    </div>
    <p>
      Tidak bisa melawan? Skip dulu sampai meja bersih. Kalau semua skip, pemilik kartu terakhir
      bebas menurunkan apa saja.
    </p>
  </div>

  <div class="lesson spades" hidden={game !== 'spades'}>
    <h3>Sambung dari angka 7</h3>
    <p>
      Kartu dibagi rata, lalu pemegang 7♠ membuka. Bergiliran, tiap pemain menurunkan satu kartu.
    </p>
    <PracticeTable lessons={SPADES_LESSONS} question="Mana yang kamu pilih?" />
    <div class="penalties">
      <h4>Nilai kartu yang tertutup</h4>
      <ul>
        {#each PENALTIES as [card, value] (card)}
          <li><CardRow cards={card} /><b>{value}</b></li>
        {/each}
      </ul>
      <p>
        J, Q, dan K bernilai 11, 12, dan 13. A bernilai 1 atau 15. Kartu lain sesuai angkanya, dan
        jumlah terkecil jadi juara 1.
      </p>
    </div>
    <p>
      Habis tanpa pernah menutup kartu? Ronde langsung berakhir, dan sisa kartu lawan ikut dihitung.
    </p>
  </div>

  <div class="lesson tj" hidden={game !== 'tj'}>
    <h3>Susun 7 kartu jadi kombinasi</h3>
    <p>
      Tiap pemain memegang 7 kartu. Saat giliranmu, ambil satu dari tumpukan atau dari buangan
      pemain sebelum kamu, lalu buang satu.
    </p>
    <PracticeTable
      lessons={TJ_LESSONS}
      question="Kartu mana yang melengkapi?"
      tableTitle="Di tanganmu"
    />
    <div class="penalties">
      <h4>Nilai kartu yang belum jadi</h4>
      <ul>
        {#each TJ_PENALTIES as [card, value] (card)}
          <li><CardRow cards={card} /><b>{value}</b></li>
        {/each}
      </ul>
      <p>
        J, Q, dan K bernilai 10. Joker yang tidak terpakai bernilai 15. Kartu lain sesuai angkanya.
      </p>
    </div>
    <p>
      Ketujuh kartumu jadi semua? Kamu langsung juara 1. Kalau tumpukan habis lebih dulu, jumlah
      nilai terkecil yang juara.
    </p>
  </div>
</section>
