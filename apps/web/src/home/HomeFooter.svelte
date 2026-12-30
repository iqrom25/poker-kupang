<script lang="ts">
  import person1 from '../images/person-1.webp';
  import person2 from '../images/person-2.webp';
  import person3 from '../images/person-3.webp';
  import person4 from '../images/person-4.webp';
  import { cardPosition } from './card-position.ts';

  const PEOPLE = [person1, person2, person3, person4];
  const TABLE_CARDS = ['Q♥', '7♠', '9♦'];
</script>

<section id="invitation">
  <div class="gathering" aria-hidden="true">
    {#each PEOPLE as src (src)}<img {src} alt="" loading="lazy" />{/each}
    <div class="round-table">
      {#each TABLE_CARDS as k (k)}<i style={cardPosition(k)}></i>{/each}
    </div>
  </div>
  <div>
    <h2>Ayo duduk dan main!</h2>
    <a class="main" href="#main">Pilih permainan</a>
    <p>Tanpa akun, langsung main, gratis.</p>
  </div>
</section>
<footer>
  <div>
    <p class="name"><img src="./img/icon.svg" alt="" width="44" height="44" />Dudumain</p>
    <p>Game kartu gratis, tanpa uang, tanpa taruhan.</p>
  </div>
  <nav aria-label="Tautan bawah">
    <a href="./kupang" data-sveltekit-reload>Poker Kupang</a>
    <a href="./7-sekop" data-sveltekit-reload>7 Sekop</a>
    <a href="#how-to-play">Cara main</a>
  </nav>
  <p class="made">© 2026 Dudumain. Dibuat dengan ♥ untuk NTT dan Indonesia.</p>
</footer>
