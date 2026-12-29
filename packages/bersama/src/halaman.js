// Permainan yang ada: nama di server -> alamat halamannya. Dipakai supaya kode undangan membuka permainan yang benar.
const HALAMAN = { kupang: 'kupang', sekop: '7-sekop' };
export const halaman = (id) => HALAMAN[id] ?? 'kupang';
