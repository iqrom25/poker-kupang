"""Menyusun gambar kartu menjadi satu atlas untuk permainan: python3 tools/cards.py <folder gambar> packages/shared/assets/cards.webp
Folder berisi sekop.jpg, keriting.jpg, wajik.jpg, hati.jpg (masing-masing A 2..7 lalu 8 9 10 J Q K), joker.jpg (merah lalu hitam), dan punggung.jpg.
Angka dan gambar di pojok dibesarkan, karena di tangan hanya pojok kartu yang terlihat. Joker dan punggung dipakai apa adanya.
"""

import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
W, H, COLS, ROWS = 256, 358, 8, 7  # sama dengan packages/shared/src/scene/cards.js
SUITS = ['wajik', 'keriting', 'hati', 'sekop']


def spans(on, least):
    edges = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]])))
    return [(a, b) for a, b in zip(edges[::2], edges[1::2]) if b - a >= least]


def groups(on, least, gap=6):  # seperti spans, tetapi celah kecil di dalam kartu dianggap sambung
    out = []
    for a, b in spans(on, 1):
        if out and a - out[-1][1] < gap:
            out[-1] = (out[-1][0], b)
        else:
            out.append((a, b))
    return [(a, b) for a, b in out if b - a >= least]


def cut(name):  # kartu krem di atas latar putih, urut dari kiri atas
    im = Image.open(f'{SRC}/{name}.jpg').convert('RGB')
    card = np.asarray(im)[..., 2] < 242
    out = []
    for y0, y1 in groups(card.mean(1) > 0.3, 100):
        for x0, x1 in groups(card[y0:y1].mean(0) > 0.35, 100):
            r = max(groups(card[y0:y1, x0:x1].mean(1) > 0.35, 100), key=lambda r: r[1] - r[0])
            out.append(im.crop((int(x0) + 1, int(y0 + r[0]) + 1, int(x1) - 1, int(y0 + r[1]) - 2)))
    return out


def paper(im):
    a = np.asarray(im.resize((W, H))).reshape(-1, 3)
    return tuple(int(v) for v in np.median(a[a.min(1) > 215], 0))


def stamp(im, box, size, ink):  # memperbesar bentuk kecil dengan tepi tetap tajam
    g = 255 - np.asarray(im.crop(box).convert('L')).astype(float)
    g = Image.fromarray(np.uint8(np.clip(g / max(g.max(), 1) * 255, 0, 255)))
    big = (
        np.asarray(
            g.resize((size[0] * 6, size[1] * 6), Image.BICUBIC).filter(ImageFilter.GaussianBlur(5))
        ).astype(float)
        / 255
    )
    m = Image.fromarray(np.uint8(np.clip((big - 0.29) / 0.16, 0, 1) * 255)).resize(
        size, Image.LANCZOS
    )
    return Image.new('RGB', size, ink), m


# corner = (gambar pojok, topeng) ditempel di kiri atas dan, diputar, di kanan bawah
def finish(card, corner):
    for turn in (0, 180):
        card = card.rotate(turn)
        card.paste(corner[0], (0, 0), corner[1])
        card = card.rotate(-turn)
    return card


def base(im):
    return im.resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 90, 2))


def face(im, court):
    bg = paper(im)
    w = im.width
    s = np.asarray(im).astype(int)
    dark = (np.array(bg) - s).max(2) > 70
    left = int(w * (0.145 if court else 0.172))
    rows = spans(dark[: int(im.height * 0.28), 4:left].any(1), 5)
    (a0, a1), (b0, b1) = rows[0], rows[1]
    ink = tuple(int(v) for v in np.percentile(s[a0:a1, 4:left][dark[a0:a1, 4:left]], 30, axis=0))
    corner = Image.new('RGB', (W, H), bg)
    mask = Image.new('L', (W, H))
    ImageDraw.Draw(mask).rectangle((4, 4, 48, 107), fill=255)
    for (y0, y1), top, tall, most in (((a0, a1), 10, 58, 43), ((b0, b1), 72, 34, 36)):
        cols = np.flatnonzero(dark[y0:y1, 4:left].any(0))
        x0, x1 = 4 + cols[0], 5 + cols[-1]
        box = (int(x0) - 1, int(y0) - 1, int(x1) + 1, int(y1) + 1)
        width = min(most, round((box[2] - box[0]) / (box[3] - box[1]) * tall))
        img, m = stamp(im, box, (width, tall), ink)
        corner.paste(img, (27 - width // 2, top), m)
    return finish(base(im), (corner, mask))


cells = [None] * 55
for s, name in enumerate(SUITS):
    got = cut(name)
    assert len(got) == 13, (name, len(got))
    for k, im in enumerate(got):  # A 2 3 .. K -> nilai 14 15 3 .. 13
        cells[((k + 1 if k > 1 else k + 14) - 3) * 4 + s] = face(im, 10 <= k)
red, black = cut('joker')
cells[52], cells[53] = base(black), base(red)
cells[54] = base(cut('punggung')[0])
atlas = Image.new('RGB', (W * COLS, H * ROWS), (255, 246, 230))
for i, im in enumerate(cells):
    big = Image.new('L', (W * 4, H * 4))
    d = ImageDraw.Draw(big)
    # garis tepi tipis, supaya kartu yang bertumpuk terpisah
    d.rounded_rectangle((2, 2, W * 4 - 3, H * 4 - 3), 78, outline=255, width=9)
    im = im.copy()
    im.paste((201, 178, 140), (0, 0), big.resize((W, H), Image.LANCZOS))
    atlas.paste(im, (i % COLS * W, i // COLS * H))
atlas.save(OUT, quality=76, method=6)
