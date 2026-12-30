"""Membuat model manusia untuk tokoh 3D: packages/shared/assets/human/human.bin dan teksturnya.

Sumbernya data MakeHuman yang dilepas ke domain publik (CC0), diambil dari paket npm ara3d-data:

    npm pack ara3d-data@1.4.0 && tar xzf ara3d-data-1.4.0.tgz
    pip install numpy pillow
    python3 tools/human.py package/assets packages/shared/assets/human

Isi human.bin (gzip): 'DDMN', panjang kepala (uint32), kepala JSON, lalu larik angka.
Tiap larik ditulis per kolom sebagai selisih dari baris sebelumnya, dengan byte rendah dan tinggi terpisah.
Semua posisi memakai ukuran tokoh di game (lihat scene/person.js), menghadap +z.
"""

import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SOURCE = Path(sys.argv[1])
OUT = Path(sys.argv[2])
STEP = 1 / 8000  # ketelitian posisi di int16
SEAT_JOINT = -0.24  # tinggi sendi paha saat duduk
HEAD_GROWTH = 1.16  # kepala sedikit lebih besar dari manusia asli, supaya wajahnya terbaca dari seberang meja
HAND_GROWTH = 1.12
LIPS = 1.15  # penguat warna bibir, karena kulit aslinya diratakan

DTYPES = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Uint8Array': 'u1', 'Float32Array': '<f4'}

# ---------------------------------------------------------------- membaca paket


def read_pack(name):
    data = gzip.open(SOURCE / name).read()
    size = struct.unpack('<I', data[4:8])[0]
    head = json.loads(data[8 : 8 + size])
    arrays = {
        a['name']: np.frombuffer(data, DTYPES[a['type']], a['length'], 8 + size + a['offset']) for a in head['arrays']
    }
    return head['meta'], arrays


BASE_META, BASE = read_pack('base.pack')
TARGET_META, TARGETS = read_pack('targets.pack')
REST = BASE['positions'].reshape(-1, 3).astype(float)
JOINTS = BASE_META['joints']


def target(name):
    """Pergeseran tiap titik untuk satu bentuk MakeHuman."""
    start, count, scale = TARGET_META['targets'][name]
    part = slice(start, start + count)
    index = np.cumsum(TARGETS['idx'][part].astype(int))
    out = np.zeros_like(REST)
    for axis, letter in enumerate('xyz'):
        step = TARGETS[letter + 'lo'][part].astype(np.uint16) | (TARGETS[letter + 'hi'][part].astype(np.uint16) << 8)
        out[index, axis] = np.cumsum(step, dtype=np.uint16).astype(np.int16) * scale
    return out


# ---------------------------------------------------------------- bentuk badan dan wajah

# Campuran ciri wajah. Wajah dasar condong ke Nusa Tenggara; yang lain dipilih game menurut warna kulit dan janggut.
SEXES = {'man': 'male', 'woman': 'female'}
FACES = {
    'man': {'base': ((0.4, 0.42, 0.18), 0), 'dark': ((0.82, 0.13, 0.05), 0), 'fair': ((0, 0.4, 0.6), 0), 'old': ((0.15, 0.25, 0.6), 0.75)},
    'woman': {'base': ((0.32, 0.5, 0.18), 0), 'dark': ((0.75, 0.2, 0.05), 0), 'fair': ((0, 0.45, 0.55), 0)},
}
SCALE = {'man': 0.4, 'woman': 0.43}


def raw_body(sex, mix, old):
    g = SEXES[sex]
    p = REST.copy()
    for age, share in (('young', 1 - old), ('old', old)):
        if share:
            p += target(f'macrodetails/universal-{g}-{age}-averagemuscle-averageweight') * share
            p += target(f'macrodetails/proportions/{g}-{age}-averagemuscle-averageweight-idealproportions') * share * 0.5
            for race, k in zip(('african', 'asian', 'caucasian'), mix):
                p += target(f'macrodetails/{race}-{g}-{age}') * k * share
    return p


def joint(p, name, end='head'):
    return p[JOINTS[f'{name}____{end}']].mean(0)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grow(p, center, factor, mask):
    return p + (p - center) * ((factor - 1) * mask)[:, None]


def styled(sex, face):
    """Badan dari wajah dasar, kepala dari wajah yang diminta, lalu diubah ke ukuran game."""
    base = raw_body(sex, *FACES[sex]['base'])
    p = base
    neck = joint(base, 'neck02')
    if face != 'base':
        other = raw_body(sex, *FACES[sex][face])
        other += joint(base, 'head') - joint(other, 'head')
        mask = smooth(neck[1] + 0.1, neck[1] + 0.75, base[:, 1]) * smooth(-0.9, 0.35, base[:, 2] - neck[2])
        p = base + (other - base) * mask[:, None]
    p = grow(p, joint(base, 'neck03'), HEAD_GROWTH, smooth(neck[1] - 0.25, neck[1] + 0.8, base[:, 1]))
    for side in 'LR':
        wrist = joint(base, f'wrist.{side}')
        arm = wrist - joint(base, f'lowerarm02.{side}')
        along = (base - wrist) @ (arm / np.linalg.norm(arm))
        near = np.linalg.norm(base - wrist, axis=1) < 3.2
        p = grow(p, wrist, HAND_GROWTH, smooth(-0.5, 0.2, along) * near)
    hip = joint(base, 'upperleg01.L')
    return (p - [0, hip[1], 0]) * SCALE[sex] + [0, SEAT_JOINT, 0]


# ---------------------------------------------------------------- tulang

# Tulang game: nama, induk, sendi MakeHuman, dan tulang MakeHuman yang digabung ke dalamnya.
FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky']


def skeleton():
    bones = [
        ('hips', None, 'spine05', ['root', 'spine05', 'pelvis.L', 'pelvis.R']),
        ('spine', 'hips', 'spine04', ['spine04', 'spine03']),
        ('chest', 'spine', 'spine02', ['spine02', 'spine01', 'breast.L', 'breast.R']),
        ('neck', 'chest', 'neck01', ['neck01', 'neck02', 'neck03']),
        ('head', 'neck', 'head', ['head']),
    ]
    for s in 'LR':
        bones += [
            (f'eye{s}', 'head', f'eye.{s}', [f'eye.{s}']),
            (f'clavicle{s}', 'chest', f'clavicle.{s}', [f'clavicle.{s}', f'shoulder01.{s}']),
            (f'upperArm{s}', f'clavicle{s}', f'upperarm01.{s}', [f'upperarm01.{s}', f'upperarm02.{s}']),
            (f'foreArm{s}', f'upperArm{s}', f'lowerarm01.{s}', [f'lowerarm01.{s}']),
            (f'twist{s}', f'foreArm{s}', f'lowerarm02.{s}', [f'lowerarm02.{s}']),
            (f'hand{s}', f'twist{s}', f'wrist.{s}', [f'wrist.{s}'] + [f'metacarpal{i}.{s}' for i in range(1, 5)]),
        ]
        for i, finger in enumerate(FINGERS):
            for k in range(1, 4):
                parent = f'hand{s}' if k == 1 else f'{finger}{k - 1}{s}'
                name = f'finger{i + 1}-{k}.{s}'
                bones.append((f'{finger}{k}{s}', parent, name, [name]))
        toes = [f'toe{i}-{k}.{s}' for i in range(1, 6) for k in range(1, 4)]
        bones += [
            (f'thigh{s}', 'hips', f'upperleg01.{s}', [f'upperleg01.{s}', f'upperleg02.{s}']),
            (f'shin{s}', f'thigh{s}', f'lowerleg01.{s}', [f'lowerleg01.{s}', f'lowerleg02.{s}']),
            (f'foot{s}', f'shin{s}', f'foot.{s}', [f'foot.{s}'] + toes),
        ]
    return bones


BONES = skeleton()


def bone_weights():
    """Bobot tiap titik MakeHuman (baris) untuk tiap tulang game (kolom)."""
    owner = {}
    for i, (_, _, _, merged) in enumerate(BONES):
        for name in merged:
            owner[name] = i
    source = BASE_META['bones']
    parents = {b['name']: b['parent'] for b in source}
    column = []
    for b in source:
        name = b['name']
        while name not in owner:  # otot wajah dan lidah ikut induknya, yaitu kepala
            name = parents[name]
        column.append(owner[name])
    out = np.zeros((len(REST), len(BONES)))
    start = BASE['wOff']
    rows = np.repeat(np.arange(len(REST)), np.diff(start.astype(int)))
    np.add.at(out, (rows, np.array(column)[BASE['wBone']]), BASE['wVal'])
    return out


WEIGHTS = bone_weights()
BONE = {b[0]: i for i, b in enumerate(BONES)}


# ---------------------------------------------------------------- bagian model


def polygons(sizes, corners, uv_corners):
    faces = []
    uv_faces = []
    at = 0
    for n in sizes:
        v = corners[at : at + n]
        u = uv_corners[at : at + n]
        at += n
        for k in range(1, n - 1):
            faces.append((v[0], v[k], v[k + 1]))
            uv_faces.append((u[0], u[k], u[k + 1]))
    return np.array(faces, int), np.array(uv_faces, int)


class Shape:
    """Satu benda: tiap titiknya menempel di tiga titik badan MakeHuman (refs, share) dengan jarak offsets."""

    def __init__(self, refs, share, offsets, scale, faces, uv_faces, uvs):
        self.refs, self.share, self.offsets, self.scale = refs, share, offsets, scale
        self.faces, self.uv_faces, self.uvs = faces, uv_faces, uvs

    def place(self, p):
        size = np.ones(3)
        for axis, rule in enumerate(self.scale):
            if rule:
                size[axis] = abs(p[rule[0], axis] - p[rule[1], axis]) / rule[2]
        return (p[self.refs] * self.share[:, :, None]).sum(1) + self.offsets * size

    def move(self, delta):
        return (delta[self.refs] * self.share[:, :, None]).sum(1)

    def weights(self):
        w = (WEIGHTS[self.refs] * np.abs(self.share[:, :, None])).sum(1)
        return w / w.sum(1, keepdims=True)

    def keep(self, wanted):
        self.faces, self.uv_faces = self.faces[wanted], self.uv_faces[wanted]
        return self


def body_shape():
    n = len(REST)
    corners = BASE['faceVerts']
    faces, uv_faces = polygons([4] * (len(corners) // 4), corners, BASE['faceUVs'])
    refs = np.repeat(np.arange(n)[:, None], 3, 1)
    share = np.tile([1.0, 0, 0], (n, 1))
    return Shape(refs, share, np.zeros((n, 3)), [None] * 3, faces, uv_faces, BASE['uvs'].reshape(-1, 2))


def proxy(name):
    meta, a = read_pack(f'proxies/{name}.pack')
    faces, uv_faces = polygons(a['faceSizes'].tolist(), a['faceVerts'], a['faceUVs'])
    return Shape(
        a['refs'].reshape(-1, 3).astype(int),
        a['weights'].reshape(-1, 3).astype(float),
        a['offsets'].reshape(-1, 3).astype(float),
        meta['scale'],
        faces,
        uv_faces,
        a['uvs'].reshape(-1, 2).astype(float),
    )


def islands(faces, count):
    parent = np.arange(count)

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b, c in faces:
        parent[find(a)] = find(b)
        parent[find(b)] = find(c)
    return np.array([find(i) for i in range(count)])


def crop_uv(shape, pad=0.004):
    """Memotong peta UV ke bagian yang dipakai. Mengembalikan kotaknya: kiri, bawah, kanan, atas."""
    used = shape.uvs[np.unique(shape.uv_faces)]
    low = np.maximum(0, used.min(0) - pad)
    high = np.minimum(1, used.max(0) + pad)
    shape.uvs = (shape.uvs - low) / (high - low)
    return [*low, *high]


# Titik dipecah di sambungan UV. Normal dihitung dari bentuk utuhnya, jadi sambungannya tidak terlihat.
def vertex_normals(p, faces):
    n = np.zeros_like(p)
    a, b, c = p[faces[:, 0]], p[faces[:, 1]], p[faces[:, 2]]
    cross = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, faces[:, k], cross)
    length = np.linalg.norm(n, axis=1, keepdims=True)
    return n / np.where(length > 0, length, 1)


class Writer:
    def __init__(self):
        self.arrays = {}
        self.blobs = []
        self.size = 0

    def add(self, name, data, dtype):
        # Selisih antar nilai, lalu byte rendah dan tinggi dipisah: jauh lebih kecil sesudah di-gzip.
        values = np.ascontiguousarray(data).astype(dtype)
        flat = values.reshape(-1, values.shape[-1] if values.ndim > 1 else 1)
        steps = np.diff(flat, axis=0, prepend=np.zeros_like(flat[:1])).T
        raw = np.frombuffer(steps.tobytes(), 'u1').reshape(-1, steps.itemsize).T.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        kind = {v: k for k, v in DTYPES.items()} | {'i1': 'Int8Array'}
        self.arrays[name] = [kind[dtype], self.size, *flat.shape]
        self.blobs.append(raw)
        self.size += len(raw)

    def save(self, path, meta):
        head = json.dumps({**meta, 'arrays': self.arrays}, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        raw = b'DDMN' + struct.pack('<I', len(head)) + head + b''.join(self.blobs)
        path.write_bytes(gzip.compress(raw, 9, mtime=0))


BODIES = {sex: {face: styled(sex, face) for face in FACES[sex]} for sex in SEXES}
RAW = {sex: raw_body(sex, *FACES[sex]['base']) for sex in SEXES}


def units(*names):
    """Bentuk ekspresi MakeHuman, dicampur dari dua ras seperti wajah dasarnya."""
    total = np.zeros_like(REST)
    for name, k in names:
        for race, share in (('asian', 0.55), ('african', 0.45)):
            total += target(f'expression/units/{race}/{name}') * k * share
    return total * SCALE['man'] * HEAD_GROWTH


def sides(name, k):
    return [(name.replace('*', side), k) for side in ('left', 'right')]


MORPHS = {
    'blink': sides('eye-*-closure', 1),
    'squint': sides('eye-*-slit', 1),
    'wide': sides('eye-*-opened-up', 1),
    'browUp': sides('eyebrows-*-up', 0.6) + sides('eyebrows-*-extern-up', 0.4),
    'browDown': sides('eyebrows-*-down', 1),
    'browSad': sides('eyebrows-*-inner-up', 1),
    'smile': [('mouth-corner-puller', 1), ('mouth-elevation', 0.15)],
    'frown': [('mouth-depression', 1)],
    'open': [('mouth-open', 1)],
    'pucker': [('mouth-pursing', 1)],
}


def write_part(out, name, shapes, *, faces=False, morphs=(), skinned=True, sexes=('man', 'woman')):
    """shapes = benda untuk tiap jenis kelamin (atau satu untuk keduanya). Susunan titiknya harus sama."""
    first = shapes[sexes[0]]
    pairs = np.stack([first.faces.ravel(), first.uv_faces.ravel()], 1)
    unique, index = np.unique(pairs, axis=0, return_inverse=True)
    index = index.ravel()
    vert = unique[:, 0]
    bodies = {sex: {f: shapes[sex].place(b) for f, b in BODIES[sex].items()} for sex in sexes}
    face_count = 0
    if faces:
        # Titik yang berubah di wajah lain ditaruh di depan, supaya hanya itu yang perlu disimpan lagi.
        moves = np.zeros(len(vert))
        for places in bodies.values():
            for p in places.values():
                moves = np.maximum(moves, np.abs(p - places['base']).max(1)[vert])
        order = np.argsort(moves < 1e-3, kind='stable')
        face_count = int((moves >= 1e-3).sum())
        rank = np.empty_like(order)
        rank[order] = np.arange(len(order))
        unique, vert, index = unique[order], vert[order], rank[index]
    out.add(f'{name}.index', index.reshape(-1, 3), '<u2')
    out.add(f'{name}.uv', np.clip(first.uvs[unique[:, 1]], 0, 1) * 65535, '<u2')
    for sex, places in bodies.items():
        for face, p in places.items():
            if face != 'base' and not face_count:
                continue
            n = vertex_normals(p, shapes[sex].faces)[vert]
            count = len(vert) if face == 'base' else face_count
            out.add(f'{name}.{sex}.{face}.position', np.round(p[vert][:count] / STEP), '<i2')
            out.add(f'{name}.{sex}.{face}.normal', np.round(n[:count] * 127), 'i1')
    if skinned:
        w = first.weights()[vert]
        top = np.argsort(-w, 1)[:, :4]
        value = np.take_along_axis(w, top, 1)
        value = np.round(value / value.sum(1, keepdims=True) * 255)
        value[:, 0] += 255 - value.sum(1)
        out.add(f'{name}.bones', top, 'u1')
        out.add(f'{name}.weights', value, 'u1')
    for shape_name in morphs:
        move = first.move(units(*MORPHS[shape_name]))[vert]
        touched = np.nonzero(np.abs(move).max(1) > 2e-3)[0]
        out.add(f'{name}.{shape_name}.at', touched, '<u2')
        out.add(f'{name}.{shape_name}.move', np.round(move[touched] / STEP), '<i2')
    print(f'{name}: {len(vert)} titik, {len(index) // 3} segitiga')
    return len(vert)


# ---------------------------------------------------------------- tekstur

TEXTURES = SOURCE / 'textures'
to_linear = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
to_srgb = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - 0.055)

# Potongan kulit yang dipakai (piksel gambar asli 2048) -> letaknya di atlas 1024.
SKIN_TILES = [
    ((1264, 340, 2048, 1760), (0, 0, 560, 1014)),  # kepala
    ((730, 1600, 1580, 2048), (568, 0, 1024, 240)),  # tangan
    ((0, 0, 1560, 700), (568, 248, 1024, 453)),  # leher dan dada
    ((0, 1660, 730, 2048), (568, 461, 1024, 691)),  # kaki
    ((0, 700, 340, 1000), (568, 700, 690, 808)),  # bagian dalam mulut
    ((560, 1290, 900, 1700), (700, 700, 800, 820)),
    ((1530, 1740, 1920, 2048), (810, 700, 920, 787)),
]
WHITE = 0.55  # terang kulit rata-rata di tekstur, supaya bagian yang lebih terang masih punya ruang


def skin_atlas(shape):
    """Memindahkan UV kulit ke atlas yang hanya berisi bagian yang terlihat."""
    centers = shape.uvs[shape.uv_faces].mean(1) * [2048, -2048] + [0, 2048]
    corner_uv = shape.uvs[shape.uv_faces.ravel()] * [2048, -2048] + [0, 2048]
    tile = np.full(len(centers), -1)
    for i, ((x0, y0, x1, y1), _) in enumerate(SKIN_TILES):
        inside = (centers[:, 0] > x0) & (centers[:, 0] < x1) & (centers[:, 1] > y0) & (centers[:, 1] < y1)
        tile[inside & (tile < 0)] = i
    if (tile < 0).any():
        raise ValueError(f'UV di luar atlas: {centers[tile < 0][:5]}')
    moved = np.zeros_like(corner_uv)
    for i, (src, dst) in enumerate(SKIN_TILES):
        rows = np.repeat(tile == i, 3)
        ratio = [(dst[2] - dst[0]) / (src[2] - src[0]), (dst[3] - dst[1]) / (src[3] - src[1])]
        moved[rows] = (corner_uv[rows] - src[:2]) * ratio + dst[:2]
    unique, index = np.unique(np.round(moved, 3), axis=0, return_inverse=True)
    shape.uvs = unique / 1024 * [1, -1] + [0, 1]
    shape.uv_faces = index.reshape(-1, 3)


def compose(image):
    out = Image.new(image.mode, (1024, 1024))
    for src, dst in SKIN_TILES:
        out.paste(image.crop(src).resize((dst[2] - dst[0], dst[3] - dst[1]), Image.LANCZOS), dst[:2])
    return out


def blurred(gray, radius):
    return np.asarray(Image.fromarray((np.clip(gray, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(radius))) / 255


def normal_from(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * strength
    n = np.dstack([-dx, -dy, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).round().astype('u1'))


def save(image, name, quality=82, **more):
    path = OUT / f'{name}.webp'
    image.save(path, quality=quality, method=6, **more)
    print(f'{path.name}: {image.size}, {path.stat().st_size // 1024} KB')


def write_skin_textures():
    for sex, source in (('man', 'young_asian_male'), ('woman', 'young_asian_female')):
        photo = Image.open(TEXTURES / f'skin_{source}.jpg').convert('RGB')
        atlas = compose(photo)
        rgb = to_linear(np.asarray(atlas) / 255)
        face = rgb[330:680, 200:420].reshape(-1, 3)
        tone = rgb / np.median(face, 0)
        gray = tone.mean(2, keepdims=True)
        tone = gray + (tone - gray) * LIPS
        save(Image.fromarray((to_srgb(np.clip(tone * WHITE, 0, 1)) * 255).round().astype('u1')), f'skin-{sex}', 84)
        if sex == 'man':
            light = np.asarray(atlas.convert('L')) / 255
            detail = light - blurred(light, 5)
            grain = np.random.default_rng(3).random(light.shape)
            pores = blurred(grain, 0.9) - blurred(grain, 2.2)
            save(normal_from(detail * 0.8 + pores * 0.1, 5), 'skin-normal', 45)
            # Kulit berminyak di tempat yang terang dan halus, kusam di lipatan.
            rough = np.clip(0.56 - detail * 1.2 + pores * 0.4, 0.42, 0.8)
            save(Image.fromarray((rough * 255).astype('u1')).convert('RGB').resize((512, 512)), 'skin-rough', 70)


def cut(name, box, size, mode='RGB'):
    image = Image.open(TEXTURES / name).convert(mode)
    w, h = image.size
    left, low, right, high = box
    return image.crop((round(left * w), round((1 - high) * h), round(right * w), round((1 - low) * h))).resize(size, Image.LANCZOS)


# ---------------------------------------------------------------- penyesuaian topi dan pakaian


def head_radius(p, faces, center, rows, cols):
    """Jarak dari tengah kepala ke kulitnya untuk tiap arah."""
    d = p - center
    r = np.linalg.norm(d, axis=1)
    polar = np.arccos(np.clip(d[:, 1] / r, -1, 1)) / np.pi * (rows - 1)
    turn = (np.arctan2(d[:, 0], d[:, 2]) / (2 * np.pi) + 0.5) * cols
    grid = np.zeros((rows, cols))
    total = np.zeros((rows, cols))
    for i in range(rows):
        for j in range(cols):
            wide = 1 / max(0.12, np.sin(i / (rows - 1) * np.pi))
            across = (turn - j + cols / 2) % cols - cols / 2
            k = np.exp(-((polar - i) ** 2) / 0.6 - (across / wide) ** 2 / 0.6) + 1e-9
            grid[i, j] = (k * r).sum()
            total[i, j] = k.sum()
    return grid / total


def body_radius(p, turns, low, high, rows, cols):
    """Jarak dari sumbu badan ke baju untuk tiap ketinggian dan arah."""
    axis = p[:, [0, 2]] - [0, turns]
    r = np.linalg.norm(axis, axis=1)
    turn = (np.arctan2(axis[:, 0], axis[:, 1]) / (2 * np.pi) + 0.5) * cols
    level = (p[:, 1] - low) / (high - low) * (rows - 1)
    grid = np.zeros((rows, cols))
    for i in range(rows):
        for j in range(cols):
            across = (turn - j + cols / 2) % cols - cols / 2
            k = np.exp(-((level - i) ** 2) / 0.5 - across**2 / 0.5) + 1e-9
            grid[i, j] = (k * r).sum() / k.sum()
    return grid


def uv_centers(shape):
    return shape.uvs[shape.uv_faces].mean(1)


def pick(shape, wanted):
    return Shape(shape.refs, shape.share, shape.offsets, shape.scale, shape.faces[wanted], shape.uv_faces[wanted], shape.uvs)


def write_garment(out, name, garment, source, size=512, normal=None, tone='dye'):
    box = crop_uv(garment)
    save(cut(f'outfit_{source}_{tone}.jpg', box, (512, 512), 'L').convert('RGB'), name, 70)
    if normal is not None:
        save(normal_from(np.asarray(cut(f'outfit_{source}.jpg', box, (512, 512), 'L')) / 255, normal), f'{name}-normal', 70)
    elif (TEXTURES / f'outfit_{source}_normal.jpg').exists():
        save(cut(f'outfit_{source}_normal.jpg', box, (size, size)), f'{name}-normal', 76)
    write_part(out, name, {'man': garment, 'woman': garment})


def write_garments(out):
    man = RAW['man']
    hip = joint(man, 'upperleg01.L')[1]

    shirt = proxy('outfit_male_casualsuit01')
    # Celana jinsnya dibuang, lalu ujung kemejanya diturunkan dan dilonggarkan supaya menutupi pinggang celana.
    column = uv_centers(shirt)[:, 0]
    shirt = pick(shirt, (column < 0.35) | (column > 0.71))
    place = shirt.place(man)
    hem = smooth(hip + 1.2, hip + 0.6, place[:, 1])[:, None]
    shirt.offsets = shirt.offsets + hem * (vertex_normals(place, shirt.faces) * [0.14, 0, 0.14] - [0, 0.5, 0])
    write_garment(out, 'shirt', shirt, 'male_casualsuit01', 1024)

    crew = proxy('outfit_male_casualsuit02')
    group = islands(crew.faces, len(crew.refs))[crew.faces[:, 0]]
    height = crew.place(man)[crew.faces][:, :, 1].mean(1)
    upper = {g for g in set(group) if height[group == g].max() > hip + 2}
    is_top = np.isin(group, list(upper))
    write_garment(out, 'crew', pick(crew, is_top), 'male_casualsuit02', tone='solid')
    write_garment(out, 'trousers', pick(crew, ~is_top), 'male_casualsuit02', tone='solid')

    # Jas: kemeja dan dasinya dipisah menurut warna gambar aslinya, supaya bisa diwarnai sendiri.
    suit = proxy('outfit_male_elegantsuit01')
    height = suit.place(man)[suit.faces][:, :, 1].mean(1)
    suit = pick(suit, height > hip - 0.75)
    photo = np.asarray(Image.open(TEXTURES / 'outfit_male_elegantsuit01.jpg').convert('RGB')).astype(float) / 255
    centers = uv_centers(suit)
    rows = np.clip((1 - centers[:, 1]) * photo.shape[0], 0, photo.shape[0] - 1).astype(int)
    cols = np.clip(centers[:, 0] * photo.shape[1], 0, photo.shape[1] - 1).astype(int)
    color = photo[rows, cols]
    front = (centers[:, 0] > 0.34) & (centers[:, 0] < 0.5) & (centers[:, 1] > 0.8)
    slant = 0.385 + (centers[:, 1] - 0.83) * 0.35  # dasinya miring di gambar
    tie = front & (centers[:, 1] < 0.925) & (centers[:, 0] < slant)
    linen = (color.mean(1) > 0.45) & ~tie
    write_garment(out, 'suit', pick(suit, ~tie & ~linen), 'male_elegantsuit01', normal=5)
    write_garment(out, 'suitLinen', pick(suit, linen), 'male_elegantsuit01', normal=1)
    write_garment(out, 'suitTie', pick(suit, tie), 'male_elegantsuit01', normal=1)

    # Baju silat: atasan berkerah silang, pinggiran kerahnya memakai warna aksen.
    robe = proxy('outfit_mindfront_kimono')
    group = islands(robe.faces, len(robe.refs))
    place = robe.place(man)
    height = place[robe.faces][:, :, 1].mean(1)
    gown = group[robe.faces[:, 0]] == group[np.argmax(place[:, 1])]
    robe = pick(robe, gown & (height > hip - 0.9))
    centers = uv_centers(robe)
    trim = (centers[:, 0] > 0.57) & (centers[:, 0] < 0.61) | (centers[:, 1] > 0.955)
    write_garment(out, 'robe', pick(robe, ~trim), 'mindfront_kimono')
    write_garment(out, 'robeTrim', pick(robe, trim), 'mindfront_kimono', 256)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    out = Writer()

    # kulit: kepala, leher, tangan, dan kaki. Yang tertutup baju dibuang.
    skin = body_shape()
    p = RAW['man']
    center = p[skin.faces].mean(1)
    collar = joint(p, 'neck01')[1]
    wanted = (center[:, 1] > collar - 0.6) & (np.abs(center[:, 0]) < 1.0)
    wanted |= (center[:, 1] > collar - 2.6) & (np.abs(center[:, 0]) < 0.75) & (center[:, 2] > 0)
    # Kulit di bawah baju ditarik sedikit ke dalam supaya tidak menembus kainnya.
    torso = np.abs(p[:, 0]) < 1.3
    skin.offsets = skin.offsets - vertex_normals(p, skin.faces) * (smooth(collar - 0.1, collar - 0.5, p[:, 1]) * torso * 0.09 * SCALE['man'])[:, None]
    for side in 'LR':
        arm = joint(p, f'wrist.{side}') - joint(p, f'lowerarm02.{side}')
        along = (center - joint(p, f'wrist.{side}')) @ (arm / np.linalg.norm(arm))
        wanted |= (along > -0.75) & (np.linalg.norm(center - joint(p, f'wrist.{side}'), axis=1) < 3)
    feet = body_shape().keep(center[:, 1] < joint(p, 'foot.L')[1] + 0.9)
    skin.keep(wanted)
    skin_atlas(skin)
    skin_atlas(feet)
    write_part(out, 'feet', {'man': feet, 'woman': feet})
    write_part(out, 'skin', {'man': skin, 'woman': skin}, faces=True, morphs=MORPHS)

    # alis dan bulu mata dalam satu gambar: alis di kiri, bulu mata di kanan
    hairs = {}
    for sex, brow, lash in (('man', '010', '01'), ('woman', '012', '02')):
        a = proxy(f'eyebrows_eyebrow{brow}')
        b = proxy(f'eyelashes_eyelashes{lash}')
        a.uvs, b.uvs = a.uvs * [0.5, 1], b.uvs * [0.5, 1] + [0.5, 0]
        n, m = len(a.refs), len(a.uvs)
        both = Shape(
            np.vstack([a.refs, b.refs]), np.vstack([a.share, b.share]), np.vstack([a.offsets, b.offsets]), a.scale,
            np.vstack([a.faces, b.faces + n]), np.vstack([a.uv_faces, b.uv_faces + m]), np.vstack([a.uvs, b.uvs]),
        )
        hairs[sex] = both
        picture = Image.new('RGBA', (1024, 512))
        picture.paste(Image.open(TEXTURES / f'eyebrows_eyebrow{brow}.png').convert('RGBA').resize((512, 512)), (0, 0))
        picture.paste(Image.open(TEXTURES / f'eyelashes_eyelashes{lash}.png').convert('RGBA').resize((512, 512)), (512, 0))
        save(picture, f'brows-{sex}', 75)
    write_part(out, 'brows', hairs, faces=True, morphs=MORPHS)

    eyes = proxy('eyes_high-poly')
    group = islands(eyes.faces, len(eyes.refs))
    # Selaput bening di luar bola mata dibuang; kilapnya dibuat dari bahannya.
    sizes = {g: (group == g).sum() for g in set(group)}
    keep = [g for g in sizes if sizes[g] == max(sizes.values())]
    eyes.keep(np.isin(group[eyes.faces[:, 0]], keep))
    save(cut('eyes_darkbrown.png', crop_uv(eyes), (512, 512)), 'eyes', 82)
    write_part(out, 'eyes', {'man': eyes, 'woman': eyes}, faces=True)

    write_garments(out)

    for name, source in (
        ('hairShort', 'culturalibre_hair_02'), ('hairFlat', 'short04'), ('hairLong', 'long01'),
        ('hairTail', 'ponytail01'), ('hairBun', 'rehmanpolanski_hair_bun_brown'),
    ):
        hair = proxy(f'hair_{source}')
        box = crop_uv(hair)
        save(cut(f'hair_{source}_dye.png', box, (512, 512), 'RGBA'), name, 72, alpha_quality=80)
        write_part(out, name, {'man': hair, 'woman': hair}, skinned=False)

    write_skin_textures()

    meta = {'step': STEP, 'white': WHITE, 'bones': [[b[0], b[1]] for b in BONES], 'morphs': list(MORPHS), 'body': {}}
    shirt = proxy('outfit_male_casualsuit01')
    arms = [i for n, i in BONE.items() if n[:-1] in ('upperArm', 'foreArm', 'twist', 'hand')]
    torso = shirt.weights()[:, arms].sum(1) < 0.35
    for sex in SEXES:
        p = BODIES[sex]['base']
        eye = (joint(p, 'eye.L') + joint(p, 'eye.R')) / 2
        used = np.unique(body_shape().faces[(p[body_shape().faces].mean(1)[:, 1] > joint(p, 'neck02')[1])])
        skull = p[used]
        middle = np.array([0, eye[1] - 0.04, (skull[:, 2].max() + skull[:, 2].min()) / 2 - 0.03])
        cloth = shirt.place(p)[torso]
        neck = joint(p, 'neck01')
        spine = joint(p, 'spine02')
        meta['body'][sex] = {
            'joints': [np.round(joint(p, b[2]), 4).tolist() for b in BONES],
            'tips': {f'{f}{s}': np.round(joint(p, f'finger{i + 1}-3.{s}', 'tail'), 4).tolist() for s in 'LR' for i, f in enumerate(FINGERS)},
            'toes': np.round(joint(p, 'toe2-1.L', 'tail'), 4).tolist(),
            'headCenter': np.round(middle, 4).tolist(),
            'headRadius': np.round(head_radius(skull, None, middle, 25, 36), 4).tolist(),
            'neck': np.round(neck, 4).tolist(),
            'torsoRadius': np.round(body_radius(cloth, spine[2] + 0.12, -0.55, neck[1], 16, 24), 4).tolist(),
            'torsoAxis': round(float(spine[2] + 0.12), 4),
        }
    out.save(OUT / 'human.bin', meta)
    print('human.bin', (OUT / 'human.bin').stat().st_size // 1024, 'KB')


main()
