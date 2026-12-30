// Letak kartu di images/cards-small.webp, urutannya sama dengan packages/shared/src/cards/deck.js.
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
export function cardPosition(card: string) {
  const n = RANKS.indexOf(card.slice(0, -1)) * 4 + '♦♣♥♠'.indexOf(card.slice(-1));
  return `--x:${n % 8};--y:${n >> 3}`;
}
