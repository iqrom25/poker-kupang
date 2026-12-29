// Penerjemah data 7 Sekop versi lama, yang nama field-nya masih bahasa Indonesia.
// Dipakai untuk ruang di Redis, permainan tersimpan di browser, dan halaman lama yang masih terbuka saat situs diperbarui.
const NEW_SIDES = { atas: 'high', bawah: 'low' };
const OLD_SIDES = { high: 'atas', low: 'bawah' };
const newSide = (side) => NEW_SIDES[side] ?? side;
const oldSide = (side) => OLD_SIDES[side] ?? side;

const upgradeBoard = ({ baris, arah }) => ({
  rows: baris.map((row) => row && { lo: row.lo, hi: row.hi, ace: newSide(row.as) }),
  aceSide: newSide(arah)
});
const legacyBoard = ({ rows, aceSide }) => ({
  baris: rows.map((row) => row && { lo: row.lo, hi: row.hi, as: oldSide(row.ace) }),
  arah: oldSide(aceSide)
});

// Langkah terakhir: { by, tutup: true } kalau menutup, atau { by, c, sisi }. Sisi kartu biasa juga atas atau bawah, dan 7 'buka'.
const upgradeLast = ({ by, c, sisi, tutup }) =>
  tutup ? { by, closed: true } : { by, c, side: sisi === 'buka' ? 'open' : newSide(sisi) };
const legacyLast = ({ by, c, side, closed }) =>
  closed ? { by, tutup: true } : { by, c, sisi: side === 'open' ? 'buka' : oldSide(side) };

const upgradeResult = ({ bersih, nilai, juara, dapat }) => ({
  cleanSeat: bersih,
  penalties: nilai,
  places: juara,
  earned: dapat
});
const legacyResult = ({ cleanSeat, penalties, places, earned, closed, left }) => ({
  bersih: cleanSeat,
  nilai: penalties,
  juara: places,
  dapat: earned,
  tutup: closed,
  sisa: left
});

// Ruang yang tersimpan. Ruang yang sudah memakai nama baru dikembalikan apa adanya.
export function upgradeRoom(room) {
  if (!('meja' in room.S)) {
    return room;
  }
  const { meja, pembuka, tutup, tanpa, akhir, last, ...rest } = room.S;
  return {
    ...room,
    S: {
      ...rest,
      closed: tutup,
      missing: tanpa,
      board: upgradeBoard(meja),
      opening: pembuka,
      result: akhir && upgradeResult(akhir),
      last: last && upgradeLast(last)
    }
  };
}
// Tampilan untuk halaman lama yang belum dimuat ulang.
export function legacyView(view) {
  const { board, opening, closedCounts, myClosed, result, last, ...rest } = view;
  return {
    ...rest,
    meja: legacyBoard(board),
    pembuka: opening,
    tertutup: closedCounts,
    tutupku: myClosed,
    akhir: result && legacyResult(result),
    last: last && legacyLast(last)
  };
}
// Langkah dari halaman lama.
export function upgradeMove(move) {
  if (move.a === 'tutup') {
    return { a: 'close', c: move.c };
  }
  if ('sisi' in move) {
    return { a: move.a, c: move.c, side: newSide(move.sisi) };
  }
  return move;
}
