<script lang="ts">
  import person1 from '../images/person-1.webp';
  import person3 from '../images/person-3.webp';
  import person4 from '../images/person-4.webp';
  import person5 from '../images/person-5.webp';

  const SEATS: [string, string, string, boolean][] = [
    [person3, 'Kamu', 'Pemilik ruang', true],
    [person4, 'Temanmu', 'Siap', true],
    [person1, 'Tante Meri', 'Bot', false],
    [person5, 'Kaka Ento', 'Bot', false]
  ];
  const AVATARS = [person4, person3, person5];
</script>

<section id="play-together">
  <h2>Main bareng teman</h2>
  <ol>
    <li>
      <div class="scene pick-avatar" aria-hidden="true">
        {#each AVATARS as src (src)}<img {src} alt="" loading="lazy" />{/each}
      </div>
      <h3>1. Buat ruang</h3>
      <p>Buka permainannya, isi nama, pilih avatar, lalu tekan Buat ruang bersama teman.</p>
    </li>
    <li>
      <div class="scene message" aria-hidden="true">
        <p>Ayo main Poker Kupang di Dudumaen! Kode undangan: <b>NTT27</b></p>
        <p>Gas, beta ikut!</p>
      </div>
      <h3>2. Kirim undangan</h3>
      <p>Tekan Salin undangan, lalu tempel di grup kalian. Isinya link dan kode ruang.</p>
    </li>
    <li>
      <div class="scene seats" role="img" aria-label="Contoh ruang berisi dua teman dan dua bot">
        {#each SEATS as [src, name, note, present] (name)}
          <div class={{ present }}>
            <img {src} alt="" loading="lazy" /><b>{name}</b><span>{note}</span>
          </div>
        {/each}
      </div>
      <h3>3. Mulai</h3>
      <p>Tidak perlu menunggu berempat, karena bot mengisi kursi yang kosong.</p>
    </li>
  </ol>
  <div class="closing">
    <p>Sambil main, kalian bisa kirim chat dan emot, atau menyalakan mic untuk ngobrol.</p>
    <a class="main" href="./poker-kupang" data-sveltekit-reload>Buka Poker Kupang</a>
    <a class="main" href="./7-sekop" data-sveltekit-reload>Buka 7 Sekop</a>
    <a class="main" href="./tj" data-sveltekit-reload>Buka TJ</a>
  </div>
</section>
