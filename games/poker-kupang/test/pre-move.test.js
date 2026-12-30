// Menguji pre-move: apa yang boleh disiapkan, dan kapan langkah yang disiapkan batal.
import assert from 'node:assert/strict';
import { DEFAULT_CFG, SUITS, classify } from '../src/engine.js';
import { prepareError, turnError } from '../src/pre-move.js';

const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const parse = (text) =>
  text.split(' ').map((s) => RANKS.indexOf(s.slice(0, -1)) * 4 + SUITS.indexOf(s.at(-1)));

const ME = 0;
function table(pile, { by = 3, passed = false, ...cfg } = {}) {
  const config = { ...DEFAULT_CFG, ...cfg };
  return {
    cfg: config,
    pile: pile && { ...classify(parse(pile), config), by },
    round: 1,
    opening: false,
    me: ME,
    passed: [passed, false, false, false]
  };
}
const hand = parse('5♠ 9♠ K♠ 8♣ 8♦ 8♥ 8♠ J♥');
const prepare = (t, cards) => prepareError(t, hand, parse(cards));

// meja masih harus dilawan: yang kurang besar atau beda bentuk langsung ditolak
assert.equal(prepare(table('7♠'), '9♠'), undefined);
assert.match(prepare(table('7♠'), '5♠'), /kurang besar/);
assert.match(prepare(table('7♠'), 'J♥'), /Gambarnya/);
assert.match(prepare(table('7♠'), '8♣ 8♦'), /kartu satuan/);
// meja bisa bersih dulu: aku pemilik kartu terakhir, aku sudah skip, atau meja kosong
assert.equal(prepare(table('7♠', { by: ME }), '5♠'), undefined);
assert.equal(prepare(table('7♠', { passed: true }), '8♣ 8♦'), undefined);
assert.equal(prepare(table(null), 'J♥'), undefined);
// pembuka belum turun: aku bukan pembuka, jadi tidak perlu 4♣
assert.equal(prepare({ ...table(null), opening: true }, 'J♥'), undefined);
// bukan kombinasi, atau kartu yang tidak kupegang, tidak pernah bisa disiapkan
assert(prepare(table(null), '5♠ J♥'));
assert(prepare(table(null), 'A♠'));
// 4 daun bisa menunggu joker, tapi hanya kalau main pakai joker
assert.equal(prepare(table('7♠', { joker: true }), '8♣ 8♦ 8♥ 8♠'), undefined);
assert(prepare(table('7♠'), '8♣ 8♦ 8♥ 8♠'));
// Hukum 3 berlaku juga saat menyiapkan
assert.match(prepareError(table(null, { law3: true }), parse('3♠ K♠'), parse('3♠')), /Hukum 3/);

// saat giliran tiba
const cards = { cards: parse('9♠') };
assert.equal(turnError(table('7♠'), hand, cards), undefined);
assert.match(turnError(table('10♠'), hand, cards), /kurang besar/);
assert.equal(turnError(table(null), hand, cards), undefined);
assert.equal(turnError(table('7♠'), hand, { skip: true }), undefined);
assert(turnError(table(null), hand, { skip: true })); // pembuka tidak bisa skip
console.log('OK: pre-move Poker Kupang.');
