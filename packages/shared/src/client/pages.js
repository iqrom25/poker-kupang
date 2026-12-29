// Permainan yang ada: nama di server -> alamat halamannya. Dipakai supaya kode undangan membuka permainan yang benar.
const PAGES = { kupang: 'kupang', sekop: '7-sekop' };
export const pagePath = (id) => PAGES[id] ?? 'kupang';
