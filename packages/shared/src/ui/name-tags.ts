// Papan nama dan balon chat yang mengikuti pemainnya di adegan 3D.
const BUBBLE_OVERLAP = 12; // balon boleh menindih tepi atas papan nama sedikit, asal wajah tidak tertutup
type Position = (r: number) => [number, number];

const clamp = (x: number, half: number, width: number) =>
  Math.round(Math.max(half, Math.min(width - half, x)));
const move = (el: HTMLElement, x: number, y: number) => {
  el.style.transform = `translate(${x}px,${y}px) translate(-50%,0)`;
};

// Di layar tegak papan nama tengah naik kalau ketiganya tidak muat sebaris.
function middleLift(tags: HTMLElement[], position: Position, width: number) {
  const [left, middle, right] = [1, 2, 3].map((r) => {
    const half = (tags[r]?.offsetWidth ?? 0) / 2 + 4;
    const [x, y] = position(r);
    return { x: clamp(x, half, width), y, half };
  });
  const touches = (side: typeof left) => Math.abs(side.x - middle.x) < side.half + middle.half;
  if (!touches(left) && !touches(right)) {
    return 0;
  }
  const height = (tags[2]?.offsetHeight ?? 0) + 6;
  return Math.max(0, middle.y - (Math.min(left.y, right.y) - height));
}

// Jarak yang harus ditambah ke kiri dan kanan supaya papan nama kedua sisi tidak bertindihan.
function sideSpread(tags: HTMLElement[], position: Position) {
  const widths = ((tags[1]?.offsetWidth ?? 0) + (tags[3]?.offsetWidth ?? 0)) / 2 + 6;
  return Math.max(0, (widths - (position(3)[0] - position(1)[0])) / 2);
}

// Label kanan bergeser kalau menindih label seberang. Di layar tegak balon chat naik ke atas label supaya wajah tetap terlihat.
export function placeTags(
  tags: HTMLElement[],
  bubbles: HTMLElement[],
  position: Position,
  narrow: boolean,
  width: number,
  topLimit: number // batas atas balon chat: tepi bawah header, atau tombol obrolan saat main bersama
) {
  let top: { x: number; y: number; half: number } | null = null;
  const lift = narrow ? middleLift(tags, position, width) : 0;
  const spread = sideSpread(tags, position);
  for (const r of [2, 1, 3]) {
    const tag = tags[r];
    if (!tag) {
      continue;
    }
    const half = tag.offsetWidth / 2 + 6;
    const [tagX, seatY] = position(r);
    const y = r === 2 ? seatY - lift : seatY;
    // Di layar lebar papan nama tengah ada di samping kepala, jadi hanya memanjang ke kanan.
    let x = tagX;
    if (narrow && r !== 2) {
      x += r === 1 ? -spread : spread;
    } else if (r === 2 && !narrow) {
      const roomForRight = width - (tags[3]?.offsetWidth ?? 0) - half - 6;
      x = Math.max(tagX, Math.min(tagX + half - 56, roomForRight));
    }
    if (!top) {
      top = { x, y, half };
    } else if (x > top.x && Math.abs(y - top.y) < 46) {
      x = Math.max(x, top.x + top.half + half - 6);
    }
    move(tag, clamp(x, half, width), Math.round(Math.max(56, y)) + 200);
    const bubble = bubbles[r];
    if (bubble && !bubble.hidden) {
      const above = Math.max(topLimit, Math.min(y, top.y) - bubble.offsetHeight - 6);
      const clearsTag = above + bubble.offsetHeight <= Math.max(56, y) + BUBBLE_OVERLAP;
      const below = Math.max(56, y) + tag.offsetHeight + 6;
      const bubbleY = narrow && clearsTag ? above : below;
      move(bubble, clamp(x, bubble.offsetWidth / 2 + 6, width), Math.round(bubbleY));
    }
  }
}
