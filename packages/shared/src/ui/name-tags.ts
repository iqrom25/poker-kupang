// Papan nama dan balon chat yang mengikuti pemainnya di adegan 3D.
type Position = (r: number) => [number, number];

const clamp = (x: number, half: number, width: number) =>
  Math.round(Math.max(half, Math.min(width - half, x)));
const move = (el: HTMLElement, x: number, y: number) => {
  el.style.transform = `translate(${x}px,${y}px) translate(-50%,0)`;
};

// Label kanan bergeser kalau menindih label seberang. Di layar tegak balon chat naik ke atas label supaya wajah tetap terlihat.
export function placeTags(
  tags: HTMLElement[],
  bubbles: HTMLElement[],
  position: Position,
  narrow: boolean,
  width: number
) {
  let top: { x: number; y: number; half: number } | null = null;
  for (const r of [2, 1, 3]) {
    const tag = tags[r];
    if (!tag) {
      continue;
    }
    const half = tag.offsetWidth / 2 + 6;
    const [tagX, y] = position(r);
    let x = tagX;
    if (!top) {
      top = { x, y, half };
    } else if (x > top.x && Math.abs(y - top.y) < 46) {
      x = Math.max(x, top.x + top.half + half - 6);
    }
    move(tag, clamp(x, half, width), Math.round(Math.max(56, y)) + 200);
    const bubble = bubbles[r];
    if (bubble && !bubble.hidden) {
      const above = Math.min(y, top.y) - bubble.offsetHeight - 6;
      const below = Math.max(56, y) + tag.offsetHeight + 6;
      const bubbleY = narrow && above >= 56 ? above : below;
      move(bubble, clamp(x, bubble.offsetWidth / 2 + 6, width), Math.round(bubbleY));
    }
  }
}
