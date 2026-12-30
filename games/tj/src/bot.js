// Bot TJ. Tidak mengintip: hanya memakai kartu sendiri, buangan, jumlah tumpukan, dan kartu yang diambil lawan dari buangan.
import {
  arrange,
  byValue,
  cardValue,
  cheapestCover,
  discardable,
  isJoker,
  meldKind,
  meldMasks,
  offeredCard,
  penalty,
  suit
} from './engine.js';

// Sisa giliran mengambil kartu untuk seorang pemain, kira-kira.
const turnsLeft = (t) => Math.ceil(t.stockCount / 4);

// Peluang kasar sebuah kartu tetap tersisa sampai ronde selesai, per giliran yang tersisa.
const STAYS_ALONE = 0.97;
const STAYS_PAIR = 0.88; // dua kartu yang tinggal menunggu satu lagi
const STAYS_WITH_JOKER = 0.75;
const NEAR = 2; // 5 dan 7 segambar masih menunggu 6

// Peluang dua kartu ini tetap menggantung tiap giliran, atau null kalau keduanya tidak berhubungan.
function pairChance(a, b, open) {
  if (isJoker(a, open) || isJoker(b, open)) {
    return STAYS_WITH_JOKER;
  }
  const gap = Math.abs(cardValue(a) - cardValue(b));
  return gap === 0 || (suit(a) === suit(b) && gap <= NEAR) ? STAYS_PAIR : null;
}
const MEDIUM_CHANCES = { alone: STAYS_ALONE, pair: pairChance };

// Perkiraan nilai yang tersisa untuk tiap himpunan bagian dari hand. Makin kecil makin baik, dan 0 berarti sudah jadi semua.
// chances = peluang kartu tetap tersisa tiap giliran: alone = kartu lepas, pair = fungsi seperti pairChance.
// Mengembalikan fungsi without(c) = perkiraan sesudah c dibuang, dan whole = perkiraan tanpa membuang.
function appraise(hand, open, turns, chances = MEDIUM_CHANCES) {
  const cards = [...hand].sort(byValue);
  const penalties = cards.map((c) => penalty(c, open));
  const alone = chances.alone ** turns;
  const groups = meldMasks(cards, open).map((mask) => ({ mask, cost: 0 }));
  if (turns) {
    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        const chance = chances.pair(cards[i], cards[j], open);
        if (chance) {
          const cost = (penalties[i] + penalties[j]) * chance ** turns;
          groups.push({ mask: (1 << i) | (1 << j), cost });
        }
      }
    }
  }
  const { costs } = cheapestCover(
    penalties.map((p) => p * alone),
    groups
  );
  const full = costs.length - 1;
  return { whole: costs[full], without: (c) => costs[full ^ (1 << cards.indexOf(c))] };
}
const lowest = (list, score) => {
  let best = list[0];
  let least = Infinity;
  for (const item of list) {
    const x = score(item);
    if (x < least) {
      least = x;
      best = item;
    }
  }
  return { item: best, score: least };
};
const randomItem = (a) => a[Math.floor(Math.random() * a.length)];
const drawFrom = (from) => ({ a: 'draw', from });
const throwAway = (c) => ({ a: 'discard', c });
// Kartu yang boleh dibuang sesudah mengambil buangan `offer`.
const optionsAfterTaking = (t, hand, offer) =>
  discardable({ ...t, drawn: { c: offer, from: 'discard' } }, [...hand, offer]);

// Easy: pemula. Hanya mengambil buangan yang langsung menjadi kombinasi, dan membuang sembarang kartu yang belum jadi.
const easy = {
  draw(t, hand) {
    const offer = offeredCard(t);
    const helps = offer !== undefined && !arrange([...hand, offer], t.open).rest.includes(offer);
    return drawFrom(helps && Math.random() < 0.6 ? 'discard' : 'stock');
  },
  discard(t, hand) {
    const allowed = discardable(t, hand);
    const { rest } = arrange(hand, t.open);
    const loose = allowed.filter((c) => rest.includes(c) && !isJoker(c, t.open));
    return throwAway(randomItem(loose.length ? loose : allowed));
  }
};

// Medium: menyimpan kartu yang hampir menjadi kombinasi, dan melepas yang nilainya besar.
const TAKE_MARGIN = 2; // buangan diambil kalau perbaikannya lebih besar dari ini
const medium = {
  draw(t, hand) {
    const offer = offeredCard(t);
    if (offer === undefined) {
      return drawFrom('stock');
    }
    const turns = turnsLeft(t);
    const taken = appraise([...hand, offer], t.open, turns);
    const best = lowest(optionsAfterTaking(t, hand, offer), taken.without).score;
    const now = appraise(hand, t.open, turns).whole;
    return drawFrom(best === 0 || best < now - TAKE_MARGIN ? 'discard' : 'stock');
  },
  discard(t, hand) {
    const { without } = appraise(hand, t.open, turnsLeft(t));
    return throwAway(lowest(discardable(t, hand), without).item);
  }
};

// Hard: menghitung kartu yang masih bisa datang, sadar ronde biasanya selesai sebelum tumpukan habis,
// dan tidak membuang kartu yang dicari pemain sesudahnya.
const WIN_VALUE = -20; // menyusun 7 kartu jauh lebih berharga daripada sekadar nilai kecil
const GIFT_COST = 1; // membuang kartu yang cocok dengan kartu yang diketahui ada di tangan pemain berikutnya
const JOKER_GIFT_COST = 6;
const DISCARD_HELP = 1.4; // kartu yang ditunggu juga bisa datang dari buangan, tidak hanya dari tumpukan
const PACE = 0.4; // bagian dari sisa giliran yang diperkirakan benar-benar sempat dimainkan
const HARD_ALONE = 0.92;
const HARD_MARGIN = 2.5;

function unseenCards(t, hand) {
  const seen = new Set([...hand, t.open, ...t.discards.flat(), ...t.known.flat()]);
  return Array.from({ length: 52 }, (_, c) => c).filter((c) => !seen.has(c));
}
// Seperti pairChance, tetapi dihitung dari kartu yang benar-benar masih bisa datang.
function countingChance(unseen) {
  const saved = new Map();
  return (a, b, open) => {
    const key = a < b ? a * 52 + b : b * 52 + a;
    if (!saved.has(key)) {
      const outs = unseen.filter((c) => meldKind([a, b, c], open)).length;
      const arrives = Math.min(0.9, (outs / unseen.length) * DISCARD_HELP);
      saved.set(key, outs ? 1 - arrives : null);
    }
    return saved.get(key);
  };
}
// Perkiraan nilai terkecil sesudah membuang satu dari cards, menurut Hard.
function hardJudge(t, unseen) {
  const chances = { alone: HARD_ALONE, pair: countingChance(unseen) };
  return (cards, turns) => {
    const { without } = appraise(cards, t.open, turns, chances);
    return (c) => without(c) || WIN_VALUE;
  };
}
function giftCost(t, c) {
  if (isJoker(c, t.open)) {
    return JOKER_GIFT_COST;
  }
  const wanted = t.known[(t.turn + 1) % 4].filter((x) => pairChance(x, c, t.open));
  return wanted.length * GIFT_COST;
}
const hard = {
  draw(t, hand) {
    const offer = offeredCard(t);
    if (offer === undefined) {
      return drawFrom('stock');
    }
    const unseen = unseenCards(t, hand);
    const judge = hardJudge(t, unseen);
    const turns = turnsLeft(t) * PACE;
    const taken = judge([...hand, offer], turns);
    const best = lowest(optionsAfterTaking(t, hand, offer), taken).score;
    // Rata-rata hasil dari semua kartu yang mungkin ada di puncak tumpukan.
    const later = Math.max(0, turns - PACE);
    const outcomes = unseen.map((c) => {
      const grown = [...hand, c];
      return lowest(discardable({ ...t, drawn: null }, grown), judge(grown, later)).score;
    });
    const average = outcomes.reduce((a, b) => a + b, 0) / outcomes.length;
    return drawFrom(best < average - HARD_MARGIN ? 'discard' : 'stock');
  },
  discard(t, hand) {
    const cost = hardJudge(t, unseenCards(t, hand))(hand, turnsLeft(t) * PACE);
    const score = (c) => (cost(c) === WIN_VALUE ? WIN_VALUE : cost(c) + giftCost(t, c));
    return throwAway(lowest(discardable(t, hand), score).item);
  }
};

// t = { cfg, open, discards, stockCount, known, turn, step, drawn }. Mengembalikan { a: 'draw', from } atau { a: 'discard', c }.
export const chooseMove = (t, hand, level = 'medium') =>
  ({ easy, medium, hard })[level][t.step](t, hand);
