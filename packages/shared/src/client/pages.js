// Permainan yang ada: nama di server -> alamat halamannya. Dipakai supaya kode undangan membuka permainan yang benar.
const PAGES = { kupang: 'poker-kupang', sekop: '7-sekop', tj: 'tj' };
export const pagePath = (id) => PAGES[id] ?? PAGES.kupang;
