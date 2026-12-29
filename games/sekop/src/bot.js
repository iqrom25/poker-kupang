// Bot 7 Sekop. Tidak mengintip: hanya memakai kartu sendiri, meja, jumlah kartu lawan, dan siapa yang pernah menutup kartu.
import { bisaTurun, letak, nilai, suit, beban, terbuka, kartu, A } from './engine.js';

// Kartu yang baru bisa turun sesudah c. A ikut kalau sisinya masih mungkin. Kosong kalau gambarnya sudah ditutup A.
function dibelakang(meja, c) {
  const n = nilai(c);
  const s = suit(c);
  const out = [];
  if (n === A || meja.baris[s]?.as) {
    return out;
  }
  if (n >= 7) {
    for (let k = n + 1; k <= 13; k++) {
      out.push(kartu(k, s));
    }
    if (meja.arah === 'atas') {
      out.push(kartu(A, s));
    }
  }
  if (n <= 7) {
    for (let k = n - 1; k >= 2; k--) {
      out.push(kartu(k, s));
    }
    if (meja.arah !== 'atas') {
      out.push(kartu(A, s));
    }
  }
  return out;
}
// Semua langkah sah: { c, sisi } atau { c, tutup: true }.
export function langkahSah(t, hand) {
  const p = bisaTurun(t, hand);
  return p.length
    ? p.flatMap((c) => letak(t.meja, c).map((sisi) => ({ c, sisi })))
    : hand.map((c) => ({ c, tutup: true }));
}
const acak = (a) => a[Math.floor(Math.random() * a.length)];

// Easy: pemula. Menurunkan sembarang kartu, dan menutup kartu bernilai kecil tanpa memikirkan akibatnya.
function easy(t, hand) {
  const m = langkahSah(t, hand);
  if (!m[0].tutup || Math.random() < 0.3) {
    return acak(m);
  }
  return m.reduce((a, b) => (beban(b.c, t.meja.arah) < beban(a.c, t.meja.arah) ? b : a));
}

// Medium: dahulukan kartu yang membuka jalan untuk kartunya sendiri, dan tahan kartu yang hanya membuka jalan untuk lawan.
function nilaiLangkah(t, hand, m) {
  const { meja } = t;
  const n = nilai(m.c);
  const antri = dibelakang(meja, m.c);
  const punyaku = antri.filter((c) => hand.includes(c));
  const lawan = antri.length - punyaku.length;
  // menutup kartu mematikan semua kartu di belakangnya
  if (m.tutup) {
    return (
      -beban(m.c, meja.arah) - punyaku.reduce((a, c) => a + beban(c, meja.arah), 0) + lawan * 0.8
    );
  }
  if (n === A) {
    // A mematikan sisa kartu gambar itu, dan sisinya menentukan nilai A lain yang mungkin mati di tanganku
    const b = meja.baris[suit(m.c)];
    const mati = hand.filter((c) => c !== m.c && suit(c) === suit(m.c));
    const lain = hand.filter((c) => nilai(c) === A && c !== m.c).length;
    return (
      4 -
      mati.reduce((a, c) => a + beban(c, meja.arah), 0) +
      (12 - (b.hi - b.lo + 1) - mati.length) * 1.5 +
      (meja.arah ? 0 : m.sisi === 'bawah' ? lain * 2 : -lain * 6)
    );
  }
  const jauh = punyaku.reduce(
    (a, c) =>
      Math.max(a, Math.abs((nilai(c) === A && n <= 7 && meja.arah !== 'atas' ? 1 : nilai(c)) - n)),
    0
  );
  let v = punyaku.length * 3 + jauh * 1.2 - lawan * 1.1;
  if (n === 7) {
    v += punyaku.some((c) => [6, 8].includes(nilai(c))) ? 6 : -4;
  }
  return v + beban(m.c, meja.arah) / 25; // 6, 7, dan 8 mahal kalau mati di tangan
}
function medium(t, hand) {
  return langkahSah(t, hand)
    .map((m) => [nilaiLangkah(t, hand, m), m])
    .reduce((a, b) => (b[0] > a[0] ? b : a))[1];
}

// Hard: membagikan kartu yang belum terlihat ke lawan secara acak, sesuai yang sudah diketahui, lalu memainkan ronde sampai habis ratusan kali untuk tiap pilihan.
export const HARD = { ulang: 500, ms: 45 }; // paling banyak sekian ronde khayalan, dan paling lama sekian milidetik. Tes memperkecilnya supaya cepat.
const YAKIN = 0.7;
const DEPAN = 25;
function hard(t, hand) {
  const biasa = medium(t, hand);
  const pilihan = [
    biasa,
    ...langkahSah(t, hand).filter((m) => m.c !== biasa.c || m.sisi !== biasa.sisi)
  ];
  if (pilihan.length === 1) {
    return biasa;
  }
  const lihat = new Set([...hand, ...t.tutupku, ...terbuka(t.meja)]);
  const gelap = Array.from({ length: 52 }, (_, c) => c).filter((c) => !lihat.has(c));
  const butuh = t.counts.map((n, i) => (i === t.me ? 0 : n + t.tertutup[i]));
  if (gelap.length !== butuh.reduce((a, b) => a + b, 0)) {
    return biasa;
  }
  const beda = pilihan.map(() => 0);
  const kuadrat = pilihan.map(() => 0);
  const end = performance.now() + HARD.ms;
  let n = 0;
  for (; n < HARD.ulang && (n < 30 || performance.now() < end); n++) {
    const tangan = tebak(gelap, butuh, t);
    tangan[t.me] = hand;
    let dasar = 0;
    pilihan.forEach((m, k) => {
      const x = khayal(t, tangan, m);
      if (!k) {
        dasar = x;
      } else {
        beda[k] += x - dasar;
        kuadrat[k] += (x - dasar) ** 2;
      }
    });
  }
  // Pilihan medium dipakai kecuali ada yang jelas lebih baik, supaya hasil acak yang kebetulan bagus tidak terpilih.
  let best = 0;
  let v = 0;
  for (let k = 1; k < pilihan.length; k++) {
    const x = beda[k] / n;
    const galat = Math.sqrt(kuadrat[k]) / n;
    if (x + YAKIN * galat < 0 && x < v) {
      v = x;
      best = k;
    }
  }
  return pilihan[best];
}
// Satu kemungkinan pembagian. Kartu yang pasti tidak dipegang seorang pemain sebisanya tidak diberikan kepadanya.
function tebak(gelap, butuh, t) {
  const urut = gelap
    .map((c) => {
      const boleh = [0, 1, 2, 3].filter((s) => butuh[s] && !t.tanpa[s].includes(c));
      return { c, boleh, u: boleh.length + Math.random() * 0.9 };
    })
    .sort((a, b) => a.u - b.u);
  const sisa = [...butuh];
  const h = [[], [], [], []];
  for (const { c, boleh } of urut) {
    let calon = boleh.filter((s) => sisa[s]);
    if (!calon.length) {
      calon = [0, 1, 2, 3].filter((s) => sisa[s]);
    }
    let x = Math.random() * calon.reduce((a, s) => a + sisa[s], 0);
    let s = calon[0];
    for (const k of calon) {
      s = k;
      x -= sisa[k];
      if (x < 0) {
        break;
      }
    }
    h[s].push(c);
    sisa[s]--;
  }
  // Dari kartu yang tidak terlihat, yang ditutup lebih mungkin kartu bernilai kecil.
  return h.map((x, s) =>
    t.tertutup[s]
      ? x
          .map((c) => [beban(c, t.meja.arah) * (0.5 + Math.random()), c])
          .sort((a, b) => a[0] - b[0])
          .map((y) => y[1])
      : x
  );
}

// Ronde khayalan yang cepat. Tangan disimpan sebagai bit: tangan[kursi * 4 + gambar], bit ke-n = memegang kartu bernilai n.
const hitung = (m) => {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
};
const P = Array.from({ length: 15 }, (_, n) => (n < 2 ? 0 : beban(kartu(n, 0), 'bawah')));
const AS = 1 << A;
const T = new Int32Array(16);
const D = new Int32Array(16);
const lo = [0, 0, 0, 0];
const hi = [0, 0, 0, 0];
const as = [0, 0, 0, 0];
const jatuh = [0, 0, 0, 0];
const isi = [0, 0, 0, 0];
// A dihitung 1, selisihnya ditambahkan di akhir
const nilaiBit = (m) => {
  let x = 0;
  while (m) {
    const n = 31 - Math.clz32(m);
    x += P[n];
    m &= ~(1 << n);
  }
  return x;
};
let arah = 0; // 0 belum, 1 bawah, 2 atas
function khayal(t, awal, m) {
  // hasilnya untukku, makin kecil makin baik: nilai kartuku yang mati, ditambah untuk tiap lawan yang nilainya di bawahku karena yang dihitung adalah urutan juara
  const { me } = t;
  T.fill(0);
  D.fill(0);
  arah = t.meja.arah ? (t.meja.arah === 'atas' ? 2 : 1) : 0;
  t.meja.baris.forEach((b, s) => {
    lo[s] = b?.lo ?? 0;
    hi[s] = b?.hi ?? 0;
    as[s] = b?.as ? 1 : 0;
  });
  awal.forEach((h, p) => {
    const n = p === me ? 0 : t.tertutup[p];
    isi[p] = h.length - n;
    jatuh[p] = t.tertutup[p];
    h.forEach((c, i) => {
      (i < n ? D : T)[p * 4 + suit(c)] |= 1 << nilai(c);
    });
  });
  for (const c of t.tutupku) {
    D[me * 4 + suit(c)] |= 1 << nilai(c);
  }
  let p = me;
  jalan(p, suit(m.c), nilai(m.c), m.tutup ? 0 : m.sisi === 'atas' ? 2 : 1);
  while (isi[p] || jatuh[p]) {
    // yang habis tanpa menutup langsung mengakhiri ronde
    let k = 1;
    while (k <= 4 && !isi[(p + k) % 4]) {
      k++;
    }
    if (k > 4) {
      break;
    }
    p = (p + k) % 4;
    pilihCepat(p);
  }
  const akhir = [0, 0, 0, 0];
  for (let q = 0; q < 4; q++) {
    for (let s = 0; s < 4; s++) {
      const x = T[q * 4 + s] | D[q * 4 + s];
      akhir[q] += nilaiBit(x) + (arah === 2 && x & AS ? 14 : 0);
    }
  }
  let v = akhir[me];
  for (let q = 0; q < 4; q++) {
    if (q !== me && akhir[q] < akhir[me]) {
      v += DEPAN;
    }
  }
  return v;
}
function jalan(p, s, n, sisi) {
  // sisi: 0 ditutup, 1 bawah, 2 atas
  T[p * 4 + s] &= ~(1 << n);
  isi[p]--;
  if (!sisi) {
    D[p * 4 + s] |= 1 << n;
    jatuh[p]++;
  } else if (n === 7) {
    lo[s] = hi[s] = 7;
  } else if (n === A) {
    as[s] = 1;
    arah ||= sisi;
  } else if (n > 7) {
    hi[s] = n;
  } else {
    lo[s] = n;
  }
}
// kartu bernilai di atas n sampai K, dan di bawah n sampai 2
const atas = (n) => (1 << A) - (2 << n);
const bawah = (n) => (1 << n) - 4;
// Pertimbangan yang sama dengan medium, ditambah sedikit acak.
function pilihCepat(p) {
  let best = -Infinity;
  let bs = 0;
  let bn = 0;
  let bk = 0;
  const coba = (v, s, n, k) => {
    v += Math.random() * 2;
    if (v > best) {
      best = v;
      bs = s;
      bn = n;
      bk = k;
    }
  };
  const nilaiAntri = (h, n) => {
    let mask = 0;
    let total = 0;
    let jauh = 0;
    if (n >= 7) {
      const m = atas(n) | (arah === 2 ? AS : 0);
      const x = h & m;
      mask |= x;
      total += 13 - n + (arah === 2 ? 1 : 0);
      if (x) {
        jauh = 31 - Math.clz32(x) - n;
      }
    }
    if (n <= 7) {
      const m = bawah(n);
      const x = h & m;
      const a = arah !== 2 && h & AS;
      mask |= x | a;
      total += n - 2 + (arah !== 2 ? 1 : 0);
      if (a) {
        jauh = Math.max(jauh, n - 1);
      } else if (x) {
        jauh = Math.max(jauh, n - (31 - Math.clz32(x & -x)));
      }
    }
    return [mask, total, jauh];
  };
  for (let s = 0; s < 4; s++) {
    const h = T[p * 4 + s];
    if (!h) {
      continue;
    }
    const turun = (n) => {
      const [mask, total, jauh] = nilaiAntri(h, n);
      const k = hitung(mask);
      coba(
        k * 3 +
          jauh * 1.2 -
          (total - k) * 1.1 +
          (n === 7 ? (mask & 0x140 ? 6 : -4) : 0) +
          P[n] / 25,
        s,
        n,
        n > 7 ? 2 : 1
      );
    };
    if (!hi[s]) {
      if (h & 128) {
        turun(7);
      }
      continue;
    }
    if (as[s]) {
      continue;
    }
    if (hi[s] < 13 && h & (2 << hi[s])) {
      turun(hi[s] + 1);
    }
    if (lo[s] > 2 && h & (1 << (lo[s] - 1))) {
      turun(lo[s] - 1);
    }
    if (h & AS) {
      // A mematikan sisa kartu gambar ini, punyaku dan punya lawan
      const sisa = h & ~AS;
      const v = 4 - nilaiBit(sisa) + (12 - (hi[s] - lo[s] + 1) - hitung(sisa)) * 1.5;
      if (lo[s] === 2 && arah !== 2) {
        coba(v, s, A, 1);
      }
      if (hi[s] === 13 && arah !== 1) {
        coba(arah ? v : v - 4, s, A, 2);
      }
    }
  }
  if (!bn) {
    for (let s = 0; s < 4; s++) {
      for (let h = T[p * 4 + s], sisa = h; sisa; sisa &= sisa - 1) {
        const n = 31 - Math.clz32(sisa & -sisa);
        if (n === A) {
          coba(arah === 2 ? -15 : -1, s, n, 0);
          continue;
        }
        if (as[s]) {
          coba(-P[n], s, n, 0);
          continue;
        }
        const [mask, total] = nilaiAntri(h, n);
        coba(-P[n] - nilaiBit(mask) + (total - hitung(mask)) * 0.8, s, n, 0);
      }
    }
  }
  jalan(p, bs, bn, bk);
}

// t = { meja, pembuka, counts, tertutup, tanpa, tutupku, me }. Mengembalikan { c, sisi } atau { c, tutup: true }.
export const chooseMove = (t, hand, level = 'medium') => ({ easy, medium, hard })[level](t, hand);
