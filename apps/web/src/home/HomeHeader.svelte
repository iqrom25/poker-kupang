<script lang="ts">
  import person1 from '../images/person-1.webp';
  import person2 from '../images/person-2.webp';
  import person3 from '../images/person-3.webp';
  import person4 from '../images/person-4.webp';
  import person5 from '../images/person-5.webp';

  const { onInvite }: { onInvite: () => void } = $props();
  const PEOPLE = [person1, person2, person3, person4, person5];
  let menu: HTMLElement;
</script>

<div id="bar">
  <a id="brand" href="#main"><img src="./img/icon.svg" alt="" width="40" height="40" />Dudumain</a>
  <nav
    id="menu"
    bind:this={menu}
    popover
    aria-label="Isi halaman"
    onclickcapture={() => menu.hidePopover()}
  >
    <a href="#how-to-play">Cara main</a>
    <a href="#play-together">Main bareng</a>
    <a href="#places">Tempat</a>
    <a href="#faq">Tanya jawab</a>
  </nav>
  <a id="have-code" href="#invite" onclick={onInvite}>Punya kode</a>
  <button id="menu-button" popovertarget="menu" aria-label="Buka menu">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
  </button>
</div>
<header>
  <h1>Dudumain</h1>
  <p>Duduk dulu, baru main kartu.</p>
  <div id="people" aria-hidden="true">
    {#each PEOPLE as src (src)}<img {src} alt="" />{/each}
  </div>
</header>
