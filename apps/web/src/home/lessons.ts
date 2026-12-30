// Latihan di bagian Cara main. Tiap latihan: kartu di meja, lalu tiga pilihan dengan alasannya.
export interface Choice {
  cards: string;
  ok: boolean;
  why: string;
}
export interface Lesson {
  name: string;
  rule: string;
  table: string;
  choices: Choice[];
}

export const KUPANG_LESSONS: Lesson[] = [
  {
    name: 'Satuan',
    rule: 'Lawan satu kartu dengan satu kartu yang lebih besar dan gambarnya sama.',
    table: '5♠',
    choices: [
      { cards: '9♥', ok: false, why: 'Lebih besar, tapi gambarnya beda. Harus ♠ juga.' },
      { cards: 'K♠', ok: true, why: 'Sama-sama ♠, dan K lebih besar dari 5.' },
      { cards: '4♠', ok: false, why: 'Gambarnya sama, tapi 4 lebih kecil dari 5.' }
    ]
  },
  {
    name: '2 daun',
    rule: 'Dua kartu dengan angka sama. Pasangan gambarnya harus sama dengan yang di meja.',
    table: '5♣ 5♦',
    choices: [
      { cards: '8♣ 8♦', ok: true, why: 'Sama-sama ♣ dan ♦, dan 8 lebih besar dari 5.' },
      { cards: '9♥ 9♠', ok: false, why: 'Lebih besar, tapi gambarnya ♥ dan ♠, bukan ♣ dan ♦.' },
      { cards: '4♣ 4♦', ok: false, why: 'Gambarnya cocok, tapi 4 lebih kecil dari 5.' }
    ]
  },
  {
    name: '3 daun',
    rule: 'Tiga kartu dengan angka sama. Ketiga gambarnya harus sama dengan yang di meja.',
    table: '6♦ 6♣ 6♥',
    choices: [
      {
        cards: '9♦ 9♣ 9♠',
        ok: false,
        why: 'Ada ♠, sedangkan di meja ada ♥. Gambarnya belum sama.'
      },
      { cards: '5♦ 5♣ 5♥', ok: false, why: 'Gambarnya cocok, tapi 5 lebih kecil dari 6.' },
      { cards: 'J♦ J♣ J♥', ok: true, why: 'Gambarnya sama persis, dan J lebih besar dari 6.' }
    ]
  },
  {
    name: 'Seri',
    rule: 'Tiga kartu atau lebih yang berurutan dan segambar. Panjangnya harus sama dengan yang di meja.',
    table: '4♣ 5♣ 6♣',
    choices: [
      { cards: '7♥ 8♥ 9♥', ok: false, why: 'Berurutan dan lebih besar, tapi gambarnya bukan ♣.' },
      { cards: '9♣ 10♣ J♣', ok: true, why: 'Tiga kartu ♣ berurutan, dan ujungnya lebih besar.' },
      {
        cards: '7♣ 8♣ 9♣ 10♣',
        ok: false,
        why: 'Empat kartu. Di meja hanya tiga, jadi panjangnya beda.'
      }
    ]
  },
  {
    name: '4 daun',
    rule: 'Keempat kartu dengan angka sama. Lawan dengan 4 daun yang lebih besar.',
    table: '7♦ 7♣ 7♥ 7♠',
    choices: [
      { cards: 'Q♦ Q♣ Q♥ Q♠', ok: true, why: 'Sama-sama 4 daun, dan Q lebih besar dari 7.' },
      { cards: '5♦ 5♣ 5♥ 5♠', ok: false, why: 'Sama-sama 4 daun, tapi 5 lebih kecil dari 7.' },
      { cards: 'K♦ K♣ K♥', ok: false, why: 'Baru tiga kartu. 4 daun hanya bisa dilawan 4 daun.' }
    ]
  }
];

export const SPADES_LESSONS: Lesson[] = [
  {
    name: 'Sambung',
    rule: 'Lanjutkan susunan di meja, naik atau turun, dengan gambar yang sama.',
    table: '6♠ 7♠ 8♠',
    choices: [
      { cards: 'J♠', ok: false, why: 'Belum bersambung. Yang bisa turun sekarang 5♠ atau 9♠.' },
      { cards: '9♠', ok: true, why: '9♠ menyambung 8♠. 5♠ juga bisa, di ujung satunya.' },
      { cards: '9♥', ok: false, why: '♥ belum dibuka. Harus ada 7♥ dulu di meja.' }
    ]
  },
  {
    name: 'Buka gambar baru',
    rule: 'Kartu 7 boleh turun kapan saja di giliranmu, untuk membuka susunan gambarnya.',
    table: '6♠ 7♠ 8♠',
    choices: [
      { cards: '7♥', ok: true, why: '7♥ membuka susunan ♥. Sesudah ini 6♥ dan 8♥ bisa turun.' },
      { cards: '8♦', ok: false, why: '♦ belum dibuka. Harus ada 7♦ dulu di meja.' },
      { cards: 'K♣', ok: false, why: '♣ belum dibuka. Harus ada 7♣ dulu di meja.' }
    ]
  },
  {
    name: 'Tutup kartu',
    rule: 'Tidak ada kartumu yang bisa turun? Tutup satu. Isinya rahasia dan nilainya dihitung di akhir ronde.',
    table: '6♠ 7♠ 8♠',
    choices: [
      { cards: '8♦', ok: false, why: 'Boleh, tapi rugi. Nilai kartu 8 adalah 80.' },
      { cards: 'Q♥', ok: false, why: 'Boleh, tapi nilainya 12. Masih ada yang lebih kecil.' },
      { cards: '3♦', ok: true, why: 'Paling aman. Nilainya cuma 3, dan nilai terkecil jadi juara.' }
    ]
  },
  {
    name: 'Akhiri dengan A',
    rule: 'A turun sesudah K atau sesudah 2, dan gambar itu langsung selesai. A berikutnya harus ikut sisi A yang pertama.',
    table: '10♥ J♥ Q♥ K♥',
    choices: [
      { cards: 'A♠', ok: false, why: 'A harus segambar dengan susunannya. Di sini harus A♥.' },
      { cards: 'A♥', ok: true, why: 'A♥ turun sesudah K♥, dan susunan ♥ selesai.' },
      { cards: '2♥', ok: false, why: '2♥ ada di ujung bawah, sesudah 3♥. Bukan sesudah K.' }
    ]
  }
];

export const TJ_LESSONS: Lesson[] = [
  {
    name: 'Pair',
    rule: 'Tiga atau empat kartu dengan angka yang sama.',
    table: '9♠ 9♥',
    choices: [
      { cards: '10♠', ok: false, why: 'Gambarnya sama dengan 9♠, tapi butuh 8♠ atau J♠ lagi.' },
      { cards: '9♦', ok: true, why: 'Tiga kartu 9 sudah menjadi pair.' },
      { cards: '8♥', ok: false, why: 'Angkanya beda, jadi belum menjadi pair.' }
    ]
  },
  {
    name: 'Seri',
    rule: 'Tiga kartu atau lebih yang berurutan dan segambar.',
    table: '4♥ 5♥',
    choices: [
      { cards: '6♥', ok: true, why: '4♥ 5♥ 6♥ berurutan dan segambar.' },
      { cards: '6♠', ok: false, why: 'Berurutan, tapi gambarnya bukan ♥.' },
      { cards: '8♥', ok: false, why: 'Segambar, tapi meloncati 6 dan 7.' }
    ]
  },
  {
    name: 'Kartu A',
    rule: 'Di seri, A hanya bisa di bawah: A-2-3 boleh, Q-K-A tidak.',
    table: 'Q♣ K♣',
    choices: [
      { cards: 'A♣', ok: false, why: 'Q-K-A bukan seri di TJ. A hanya bisa sebelum 2.' },
      { cards: '2♣', ok: false, why: 'Seri tidak berputar dari K ke 2.' },
      { cards: 'J♣', ok: true, why: 'J♣ Q♣ K♣ berurutan dan segambar.' }
    ]
  },
  {
    name: 'Joker',
    rule: 'Kartu yang terbuka di meja 5♥, jadi 5♦, 5♣, dan 5♠ adalah joker. Joker bisa menjadi kartu apa saja.',
    table: '8♠ 10♠',
    choices: [
      { cards: '9♥', ok: false, why: 'Angkanya pas, tapi gambarnya bukan ♠.' },
      { cards: '5♦', ok: true, why: '5♦ joker, jadi bisa mengisi tempat 9♠.' },
      { cards: 'Q♠', ok: false, why: 'Masih kurang 9♠ dan J♠.' }
    ]
  }
];
