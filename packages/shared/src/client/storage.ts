// Simpanan kecil di browser pemain. Awalan `pk.` dipertahankan supaya nama, avatar, dan pengaturan lama tetap terbaca.
export const storage = {
  get<T>(k: string, d: T): T {
    try {
      return JSON.parse(localStorage.getItem('pk.' + k)!) ?? d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      if (v === null) {
        localStorage.removeItem('pk.' + k);
      } else {
        localStorage.setItem('pk.' + k, JSON.stringify(v));
      }
    } catch {
      /* tanpa simpanan */
    }
  }
};
