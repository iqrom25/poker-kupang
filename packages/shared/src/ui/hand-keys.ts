// Papan ketik untuk kartu di tangan: panah memilih kartu, Shift + panah menggesernya, spasi mengetuk, Enter memainkan.
export type HandKey =
  | { kind: 'focus'; focus: number }
  | { kind: 'move'; cards: number[]; focus: number }
  | { kind: 'tap'; card: number }
  | { kind: 'play' }
  | { kind: 'none' }
  | { kind: 'other' };

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

function moveCard(cards: number[], from: number, to: number): HandKey {
  if (to < 0 || to >= cards.length) {
    return { kind: 'none' };
  }
  const moved = [...cards];
  moved.splice(to, 0, moved.splice(from, 1)[0]);
  return { kind: 'move', cards: moved, focus: to };
}

// focus = urutan kartu yang sedang disorot, -1 kalau belum ada.
export function readKey(e: KeyboardEvent, cards: number[], focus: number): HandKey {
  const count = cards.length;
  const arrow = ARROWS[e.key];
  if (arrow) {
    if (e.shiftKey && focus >= 0 && focus < count) {
      return moveCard(cards, focus, focus + arrow);
    }
    const next = arrow > 0 ? focus + 1 : focus - 1 + count;
    return { kind: 'focus', focus: next % count };
  }
  const onButton = (e.target as HTMLElement).tagName === 'BUTTON';
  if (onButton && (e.key === 'Enter' || e.key === ' ')) {
    return { kind: 'none' };
  }
  if (e.key === ' ' && focus >= 0 && cards[focus] !== undefined) {
    return { kind: 'tap', card: cards[focus] };
  }
  return { kind: e.key === 'Enter' ? 'play' : 'other' };
}
