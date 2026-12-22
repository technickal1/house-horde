#!/usr/bin/env python3
"""Fence Hoppers: packs a few CC0 models into fence-hoppers/kit.js (positions, normals, colours, no textures).

python3 -I tools/fence-kit.py <kenney city-builder/models> <kaykit city gltf> <kaykit halloween gltf> <kaykit restaurant gltf>
Needs numpy and Pillow. Sources and licences: fence-hoppers/CREDITS.txt.
"""
import base64, colorsys, io, json, os, struct, sys
import numpy as np
from PIL import Image

KENNEY, CITY, HALL, FOOD = sys.argv[1:5]
# name: file, target size of the longest side of [x, y, z] (any may be None), cut away everything below this height, colour lift
WANT = {
    'shopA': (KENNEY, 'building-small-a.glb', (6.4, None, None), None),
    'shopB': (KENNEY, 'building-small-b.glb', (5.6, None, None), None),
    'shopD': (KENNEY, 'building-small-d.glb', (6.4, None, None), None),
    'garage': (KENNEY, 'building-garage.glb', (6.0, None, None), None),
    'pines': (KENNEY, 'grass-trees.glb', (8.0, None, None), 0.02),
    'pinesTall': (KENNEY, 'grass-trees-tall.glb', (8.0, None, None), 0.02),
    'fountain': (KENNEY, 'pavement-fountain.glb', (4.6, None, None), 0.02),
    'wagon': (CITY, 'car_stationwagon.gltf', (None, None, 4.4), None),
    'giantPumpkin': (HALL, 'pumpkin_orange.gltf', (2.15, 2.2, 2.0), None),
    'lamp': (HALL, 'post_lantern.gltf', (None, 4.2, None), None),
    'jack': (HALL, 'pumpkin_orange_jackolantern.gltf', (1.5, None, None), None),
    'bareTree': (HALL, 'tree_dead_medium.gltf', (None, 4.6, None), None),
    'autumn': (HALL, 'tree_pine_orange_medium.gltf', (None, 5.6, None), None),
    'crateCarrots': (FOOD, 'crate_carrots.gltf', (1.7, None, None), None),
    'burger': (FOOD, 'food_burger.gltf', (2.2, 2.3, 2.2), None),
    'roundTable': (FOOD, 'table_round_B.gltf', (2.6, None, None), None),
    'chair': (FOOD, 'chair_A.gltf', (None, 1.5, None), None),
}
TYPES = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def beside(folder, uri):
    p = os.path.realpath(os.path.join(folder, uri))
    assert p.startswith(os.path.realpath(folder) + os.sep), uri
    return p


def load(path):
    folder = os.path.dirname(path)
    if path.endswith('.gltf'):
        j = json.load(open(path))
        uri = j['buffers'][0]['uri']
        return j, base64.b64decode(uri.split(',')[1]) if uri.startswith('data:') else open(beside(folder, uri), 'rb').read(), folder
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    return json.loads(b[20:20 + n]), b[28 + n:], folder


def accessor(j, blob, i):
    a = j['accessors'][i]
    v = j['bufferViews'][a['bufferView']]
    t, k = np.dtype(TYPES[a['componentType']]), WIDTH[a['type']]
    start, stride = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', 0) or t.itemsize * k
    r = np.array([np.frombuffer(blob, t, k, start + q * stride) for q in range(a['count'])])
    return r.astype(float) / np.iinfo(t).max if a.get('normalized') else r


def matrix(n):
    if 'matrix' in n:
        return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    m = np.eye(4)
    m[:3, :3] = r * np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0])
    return m


def flatten(path):
    j, blob, folder = load(path)
    images = []
    for im in j.get('images', []):
        if 'bufferView' in im:
            v = j['bufferViews'][im['bufferView']]
            o = v.get('byteOffset', 0)
            images.append(np.array(Image.open(io.BytesIO(blob[o:o + v['byteLength']])).convert('RGB')))
        else:
            images.append(np.array(Image.open(beside(folder, im['uri'])).convert('RGB')))
    P, N, C, I, base = [], [], [], [], 0

    def walk(i, m):
        nonlocal base
        n = j['nodes'][i]
        m = m @ matrix(n)
        for p in j['meshes'][n['mesh']]['primitives'] if 'mesh' in n else []:
            pos, nor = accessor(j, blob, p['attributes']['POSITION']), accessor(j, blob, p['attributes']['NORMAL'])
            idx = accessor(j, blob, p['indices'])[:, 0].astype(int) if 'indices' in p else np.arange(len(pos))
            pos = (m[:3, :3] @ pos.T).T + m[:3, 3]
            nor = (np.linalg.inv(m[:3, :3]).T @ nor.T).T
            look = j['materials'][p['material']].get('pbrMetallicRoughness', {}) if 'material' in p else {}
            f = np.array(look.get('baseColorFactor', [1, 1, 1, 1])[:3])
            f = np.where(f <= .0031308, f * 12.92, 1.055 * np.maximum(f, 1e-9) ** (1 / 2.4) - .055)
            col = np.tile(f * 255, (len(pos), 1))
            if 'baseColorTexture' in look and 'TEXCOORD_0' in p['attributes']:
                uv = accessor(j, blob, p['attributes']['TEXCOORD_0'])
                im = images[j['textures'][look['baseColorTexture']['index']]['source']]
                h, w = im.shape[:2]
                col = im[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)] * f
            P.append(pos), N.append(nor), C.append(col), I.append(idx + base)
            base += len(pos)
        for c in n.get('children', []):
            walk(c, m)

    for i in j['scenes'][j.get('scene', 0)]['nodes']:
        walk(i, np.eye(4))
    N = np.concatenate(N)
    return np.concatenate(P), N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9), np.concatenate(C), np.concatenate(I)


def lift(c, paint):  # a bit brighter and richer, to sit with the rest of the yard
    h, s, v = colorsys.rgb_to_hsv(*(c / 255))
    if paint and s > 0.5 and 0.3 < h < 0.5:  # the car's green paint goes white, so the game can tint it
        s, v = 0, min(1, v ** 0.3)
    return np.array(colorsys.hsv_to_rgb(h, min(1, s * 1.12), min(1, v ** 0.72))) * 255


out, report = {}, []
for name, (folder, file, size, cut) in WANT.items():
    P, N, C, I = flatten(os.path.join(folder, file))
    T = I.reshape(-1, 3)
    if cut is not None:
        T = T[P[T][:, :, 1].max(axis=1) > cut + P[:, 1].min() + 1e-4 + 0.05]
    used = np.unique(T)
    lo, hi = P[used].min(0), P[used].max(0)
    want = [s / d if s else None for s, d in zip(size, hi - lo)]
    one = next(s for s in want if s)
    k = np.array([s or one for s in want])
    P = (P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) * k
    N = N / k
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    C = np.array([lift(c, name == 'wagon') for c in C])
    if name == 'jack':  # the face shines yellow, and only the stalk stays dull
        C[(np.ptp(C, axis=1) < 60) & (P[:, 1] < 0.95)] = (255, 214, 84)
    # weld vertices that come out the same, then pack
    keys, order, tris = {}, [], []
    for i in T.flatten():
        q = (tuple(np.round(P[i] * 500).astype(int)), tuple(np.round(N[i] * 20).astype(int)), tuple((C[i] / 6).astype(int)))
        if q not in keys:
            keys[q] = len(order)
            order.append(i)
        tris.append(keys[q])
    tris = [t for a in range(0, len(tris), 3) for t in (tris[a:a + 3] if len(set(tris[a:a + 3])) == 3 else [])]
    top = float(np.abs(P[order]).max())
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    out[name] = {'k': round(top / 32767, 9), 'p': b(np.round(P[order] / top * 32767).astype('<i2')), 'n': b(np.round(N[order] * 127).astype('i1')), 'c': b(np.clip(C[order], 0, 255).astype('u1')), 'i': b(np.array(tris, '<u2'))}
    report.append(f'{name}: {len(order)} points, {len(tris) // 3} triangles, {(P[order].max(0) - P[order].min(0)).round(2).tolist()}')
dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fence-hoppers', 'kit.js')
with open(dest, 'w') as f:
    f.write('// Made by tools/fence-kit.py from CC0 models by Kenney and Kay Lousberg (see CREDITS.txt). Do not edit by hand.\nexport const KIT = {\n')
    for k, v in out.items():
        f.write(f"  {k}: {json.dumps(v, separators=(',', ':'))},\n")
    f.write('};\n')
print('\n'.join(report), '\n', os.path.getsize(dest) // 1024, 'KB')
