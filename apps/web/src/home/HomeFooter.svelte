<script lang="ts">
  import peopleAtTable from '../images/people-at-table.webp';
</script>

<section id="invitation">
  <img src={peopleAtTable} alt="" loading="lazy" width="1140" height="635" />
  <div>
    <h2>Ayo duduk dan main!</h2>
    <a class="main" href="#main">Pilih permainan</a>
    <p>Tanpa akun, langsung main, gratis.</p>
  </div>
</section>
<footer>
  <div>
    <p class="name"><img src="./img/icon.svg" alt="" width="44" height="44" />Dudumaen</p>
    <p>Game kartu gratis, tanpa uang, tanpa taruhan.</p>
  </div>
  <nav aria-label="Tautan bawah">
    <a href="./poker-kupang" data-sveltekit-reload>Poker Kupang</a>
    <a href="./7-sekop" data-sveltekit-reload>7 Sekop</a>
    <a href="./tj" data-sveltekit-reload>TJ</a>
    <a href="#how-to-play">Cara main</a>
  </nav>
  <p class="made">© 2026 Dudumaen. Dibuat dengan ♥.</p>
</footer>
