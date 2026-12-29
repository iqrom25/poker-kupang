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
