"""Menggambar motif tenun halaman depan: woven.svg (pita) dan woven-wall.svg (dinding di balik tokoh).

Jalankan dari akar repo: python3 tools/weave.py
"""

from pathlib import Path

IMAGES = Path("apps/web/src/images")
NAVY, CREAM, RED, GOLD, PLUM = "#22304f", "#fff1d8", "#a3262f", "#e9b040", "#5b1a2c"
TAN, SAND, CLAY, SLATE = "#e3c48c", "#f3dfb4", "#b4533f", "#6f6a72"


def diamond(width, height, colors, step=1):
    """Belah ketupat bertingkat. Warna pertama untuk tengahnya, warna terakhir untuk dasarnya."""
    middle_x, middle_y = (width - 1) / 2, (height - 1) / 2
    rows = []
    for y in range(height):
        row = []
        for x in range(width):
            distance = abs(x - middle_x) / (width / 2) + abs(y - middle_y) / (height / 2)
            level = int(distance * (len(colors) - 1) / step)
            row.append(colors[min(level, len(colors) - 1)])
        rows.append(row)
    return rows


def star(size, color, base):
    """Bintang delapan arah seperti pada kain ikat."""
    middle = size // 2
    rows = []
    for y in range(size):
        row = []
        for x in range(size):
            dx, dy = abs(x - middle), abs(y - middle)
            near, far = min(dx, dy), max(dx, dy)
            on_ray = near == 0 and far < middle
            on_diagonal = near == far and far < middle - 1
            on_tip = far == middle - 2 and near <= 2
            row.append(color if on_ray or on_diagonal or on_tip else base)
        rows.append(row)
    return rows


def repeat(rows, width):
    return [[row[x % len(row)] for x in range(width)] for row in rows]


def stripe(color, width, height=1):
    return [[color] * width for _ in range(height)]


def teeth(first, second, width):
    return [
        [first if (x // 2 + y) % 2 else second for x in range(width)] for y in range(2)
    ]


def save(name, rows, cell):
    paths = {}
    for y, row in enumerate(rows):
        start = 0
        for x in range(1, len(row) + 1):
            if x == len(row) or row[x] != row[start]:
                paths.setdefault(row[start], []).append(f"M{start} {y}h{x - start}v1h-{x - start}z")
                start = x
    width, height = len(rows[0]), len(rows)
    body = "".join(f'<path fill="{color}" d="{"".join(d)}"/>' for color, d in paths.items())
    (IMAGES / name).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width * cell}" height="{height * cell}" '
        f'viewBox="0 0 {width} {height}" shape-rendering="crispEdges">{body}</svg>\n'
    )


def main():
    ribbon = diamond(28, 15, [GOLD, RED, CREAM, CREAM, NAVY, NAVY, PLUM, CREAM, NAVY], 1.05)
    save("woven.svg", stripe(GOLD, 28) + ribbon + stripe(GOLD, 28), 2)

    width = 84
    edge = stripe(CLAY, width) + teeth(SAND, SLATE, width) + stripe(CLAY, width)
    small = repeat(diamond(28, 17, [GOLD, CLAY, SAND, SLATE, TAN, CLAY, SAND, TAN], 0.8), width)
    large = repeat(diamond(42, 25, [SAND, SLATE, TAN, SLATE, SAND, TAN, SLATE, TAN], 0.72), width)
    stars = repeat(star(21, SAND, CLAY), width)
    save("woven-wall.svg", edge + small + edge + large + edge + stars, 3)


if __name__ == "__main__":
    main()
