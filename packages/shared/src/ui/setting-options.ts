// Bentuk isi dialog Pengaturan: [kunci, judul, pilihan, catatan]. Pilihan `null` berarti mati/nyala, ditampilkan sebagai switch.
export type SettingOption<K extends string = string> = [
  K,
  string,
  [string | number | boolean, string][] | null,
  string
];

// Simbol gambar diwarnai seperti di kartu: ♦♥ merah, ♣♠ hitam. \uFE0E mencegah HP menggantinya dengan emoji.
export const suitHtml = (s: string) =>
  s
    .replace(/[♦♥]/g, '<b class="red">$&\uFE0E</b>')
    .replace(/[♣♠]/g, '<b class="black">$&\uFE0E</b>');

export const pt = (n: number) => String(n).replace('-', '−'); // poin bisa minus

// Kapan permainan berakhir, untuk ringkasan pengaturan.
export function endText(c: { end: string; rounds: number; target: number }) {
  if (c.end === 'rounds') {
    return c.rounds + ' ronde';
  }
  return c.end === 'points' ? 'Sampai ' + c.target + ' poin' : 'Endless';
}
