<script lang="ts">
  const FAQ = [
    {
      question: 'Apa itu Dudumaen?',
      answer:
        'Tempat main kartu di browser, sendiri lawan bot atau bareng teman. Sekarang ada Poker Kupang, 7 Sekop, dan TJ. Permainan kartu lain menyusul.'
    },
    {
      question: 'Apakah pakai uang?',
      tag: 'Gratis',
      answer:
        'Tidak. Mainnya gratis, tanpa uang dan tanpa taruhan. Poin di dalam game hanya untuk menentukan juara.'
    },
    {
      question: 'Perlu daftar atau pasang aplikasi?',
      tag: 'Tanpa install',
      answer: 'Tidak. Buka lewat browser di HP atau laptop, isi nama, lalu main.'
    },
    {
      question: 'Bisa main kalau temannya kurang dari empat?',
      answer:
        'Bisa. Kursi yang kosong diisi bot. Kalau ada teman yang keluar di tengah permainan, bot melanjutkan kartunya.'
    },
    {
      question: 'Aturan di tempat kami sedikit beda. Bisa diubah?',
      answer:
        'Sebagian bisa. Di Pengaturan Poker Kupang kamu bisa menyalakan joker, Hukum 3, atau hukuman juara 4, dan mengatur jumlah ronde, target poin, serta level bot. Di 7 Sekop dan TJ kamu bisa mengatur jumlah ronde, target poin, dan level bot. Di TJ kamu juga bisa memilih apakah joker boleh dibuang.'
    }
  ];
</script>

<section id="faq">
  <h2>Tanya jawab</h2>
  {#each FAQ as { question, tag, answer }, i (question)}
    <details open={!i}>
      <summary>
        <b>{question}</b>
        {#if tag}<span>{tag}</span>{/if}
        <svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 2l6 6 6-6" /></svg>
      </summary>
      <p>{answer}</p>
    </details>
  {/each}
</section>
