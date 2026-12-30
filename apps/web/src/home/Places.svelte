<script lang="ts">
  import beachImage from '../images/place-pantai.webp';
  import guardPostImage from '../images/place-ronda.webp';
  import terraceImage from '../images/place-teras.webp';
  import schoolImage from '../images/place-sekolah.webp';

  const PLACES = [
    {
      name: 'Pinggir pantai',
      image: beachImage,
      about: 'Matahari terbenam, lampu gantung, dan perahu layar di kejauhan.'
    },
    {
      name: 'Pos ronda',
      image: guardPostImage,
      about: 'Malam hari, duduk bersila di lantai, ditemani termos dan kentongan.'
    },
    {
      name: 'Teras rumah',
      image: terraceImage,
      about: 'Kursi rotan, lantai tegel, dan burung di dalam sangkar.'
    },
    {
      name: 'Sekolah',
      image: schoolImage,
      about: 'Papan tulis, bangku kayu, dan bendera di sudut kelas.'
    }
  ];
  let current = $state(0);
  const place = $derived(PLACES[current]);
</script>

<section id="places">
  <h2>Pilih tempat mainnya</h2>
  <div class="viewer">
    <figure>
      {#key current}
        <img src={place.image} alt="Meja kartu di {place.name}" width="800" height="512" />
      {/key}
      <figcaption aria-live="polite"><b>{place.name}</b>{place.about}</figcaption>
    </figure>
    <div class="place-list" role="group" aria-label="Pilih tempat">
      {#each PLACES as { name, image }, i (name)}
        <button aria-pressed={i === current} onclick={() => (current = i)}>
          <img src={image} alt="" loading="lazy" width="800" height="512" />{name}
        </button>
      {/each}
    </div>
  </div>
  <p>Aturannya tetap sama di semua tempat. Gantinya lewat Pengaturan di dalam game.</p>
</section>
