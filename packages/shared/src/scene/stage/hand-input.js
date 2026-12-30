// Sentuhan dan tetikus di kartu tangan. Ketuk = pilih, geser = pindahkan kartu.
// Susunan baru dikirim setiap kali kartu melewati tempat kartu lain.
const DRAG_PX = 9; // gerakan lebih kecil dari ini masih dianggap ketukan

export function listenHand(canvas, { stage, cards, meshOf, size, slot, layout, onTap, onReorder }) {
  let hovered = -1;
  let press = null;

  const point = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: e.clientX - b.left, y: stage.height - (e.clientY - b.top) };
  };
  // Kartu di bawah penunjuk, atau -1. Yang paling kanan ada di atas.
  function hit(e) {
    const { x, y } = point(e);
    const { cw, ch } = size();
    return (
      cards().findLast((c) => {
        const t = meshOf(c)?.userData.to;
        return t && Math.abs(x - t.p.x) < cw / 2 && Math.abs(y - t.p.y) < ch / 2;
      }) ?? -1
    );
  }
  function nearestSlot(x, y) {
    let best = 0;
    let near = Infinity;
    cards().forEach((_, i) => {
      const q = slot(i).p;
      const d = Math.hypot(x - q.x, y - q.y);
      if (d < near) {
        near = d;
        best = i;
      }
    });
    return best;
  }
  function drag(e) {
    const p = point(e);
    if (!press.moved && Math.hypot(p.x - press.x0, p.y - press.y0) < DRAG_PX) {
      return;
    }
    press.moved = true;
    hovered = -1;
    canvas.style.cursor = 'grabbing';
    press.x = p.x + press.dx;
    press.y = p.y + press.dy;
    const best = nearestSlot(press.x, press.y);
    if (best !== cards().indexOf(press.c)) {
      const h = cards().filter((c) => c !== press.c);
      h.splice(best, 0, press.c);
      onReorder(h);
    } else {
      layout();
    }
  }
  function hover(e) {
    const c = hit(e);
    canvas.style.cursor = c >= 0 ? 'pointer' : '';
    if (c !== hovered) {
      hovered = c;
      layout();
    }
  }
  const release = (tap) => (e) => {
    if (!press || e.pointerId !== press.id) {
      return;
    }
    const { c, moved } = press;
    press = null;
    canvas.style.cursor = '';
    if (moved) {
      layout();
    } else if (tap && meshOf(c)) {
      onTap(c);
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (press || e.button) {
      return;
    }
    const c = hit(e);
    if (c < 0) {
      return;
    }
    const p = point(e);
    const m = meshOf(c);
    press = {
      id: e.pointerId,
      c,
      x0: p.x,
      y0: p.y,
      dx: m.position.x - p.x,
      dy: m.position.y - p.y,
      x: 0,
      y: 0,
      moved: false
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* penunjuk sudah lepas */
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!press) {
      if (e.pointerType !== 'touch') {
        hover(e);
      }
    } else if (e.pointerId === press.id) {
      drag(e);
    }
  });
  canvas.addEventListener('pointerup', release(true));
  canvas.addEventListener('pointercancel', release(false));
  canvas.addEventListener('pointerleave', () => {
    if (hovered >= 0) {
      hovered = -1;
      layout();
    }
  });

  return {
    hovered: () => hovered,
    covers: (e) => hit(e) >= 0,
    dragging: () => (press?.moved ? press : null),
    // Kartu yang sedang dipegang sudah tidak ada di tangan: lepaskan.
    keep(h) {
      if (press && !h.includes(press.c)) {
        press = null;
      }
    }
  };
}
