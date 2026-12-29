// Menyaring pengaturan yang datang dari pemain, simpanan browser, atau server.
// Nilai yang tidak dikenal kembali ke nilai bawaan.
//
// choices = { nama: [nilai yang boleh] }, limits = { nama: [terkecil, terbesar] } untuk angka bebas.
export function createConfigCleaner({ defaults, choices, limits }) {
  return function cleanCfg(input) {
    const clean = { ...defaults };
    for (const name in choices) {
      if (input && choices[name].includes(input[name])) {
        clean[name] = input[name];
      }
    }
    for (const name in limits) {
      const value = input?.[name];
      const [min, max] = limits[name];
      if (Number.isInteger(value) && value >= min && value <= max) {
        clean[name] = value;
      }
    }
    return clean;
  };
}
