"""Makes crosswalk-crew/models.js from KayKit's City Builder Bits (CC0, by Kay Lousberg).

The pack paints its models from one small picture of colour bands. The game draws a whole street as one mesh with a
colour on every corner, so this reads the picture once at each corner and keeps only the colour. Car paint is kept as a
shade of grey and marked, so art.js can give each car a quiet colour of its own.

    python3 tools/crosswalk-models.py <pack>/addons/kaykit_city_builder_bits/Assets/gltf
The pack: https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0  (needs numpy and pillow)
"""
import base64, json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'crosswalk-crew', 'models.js')
TEX = np.asarray(Image.open(os.path.join(SRC, 'citybits_texture.png')).convert('RGB'))
CELL = 128  # the picture is 8 bands across, each 128 wide and 256 tall
# name in the game: file, scale, and for cars the band (column, row) that is paint
MODELS = {
    'sedan': ('car_sedan', 1.9, (2, 1)), 'hatch': ('car_hatchback', 1.9, (4, 1)), 'wagon': ('car_stationwagon', 1.9, (2, 2)),
    **{'shop' + k: ('building_%s_withoutBase' % k, 1.1, None) for k in 'ABCDEFG'},
    'bush': ('bush', 2.6, None), 'lamp': ('streetlight', 2.1, None), 'hydrant': ('firehydrant', 2.1, None), 'bench': ('bench', 2.3, None),
}
KINDS = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}


def load(name):
    g = json.load(open(os.path.join(SRC, name + '.gltf')))
    raw = open(os.path.join(SRC, name + '.bin'), 'rb').read()

    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(raw, KINDS[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)

    pos, nor, uv, idx, base = [], [], [], [], 0
    for n in g['nodes']:
        if 'mesh' not in n: continue
        assert 'rotation' not in n and 'scale' not in n and 'matrix' not in n, name
        for p in g['meshes'][n['mesh']]['primitives']:
            A = p['attributes']; P = read(A['POSITION'])
            pos.append(P + np.array(n.get('translation', [0, 0, 0]))); nor.append(read(A['NORMAL'])); uv.append(read(A['TEXCOORD_0']))
            idx.append(read(p['indices']).ravel().astype(int) + base); base += len(P)
    return map(np.concatenate, (pos, nor, uv, idx))


out, total = {}, 0
for key, (name, scale, paint) in MODELS.items():
    pos, nor, uv, idx = load(name)
    if not paint and pos[:, 1].min() > 0.05: pos[:, 1] -= pos[:, 1].min()      # the buildings stood on a base we don't use
    if paint:                                                                  # cars: wheels on the ground, nose toward +x
        pos[:, 1] -= pos[:, 1].min(); pos = pos[:, [2, 1, 0]] * [1, 1, -1]; nor = nor[:, [2, 1, 0]] * [1, 1, -1]
    # colours come from the middle of each triangle's own band, a little inside it, so an edge never picks up the band next door
    tri = idx.reshape(-1, 3); mid = uv[tri].mean(1, keepdims=True); at = mid + (uv[tri] - mid) * 0.98
    px = np.clip((at * 1024).astype(int), 0, 1023); col = TEX[px[..., 1], px[..., 0]].astype(int); flag = np.zeros(col.shape[:2], int)
    if paint:
        c = (mid[:, 0] * 1024 // CELL).astype(int); on = (c[:, 0] == paint[0]) & (c[:, 1] // 2 == paint[1])
        lum = col[on] @ [0.3, 0.59, 0.11]; col[on] = np.clip(lum / lum.max() * 255, 150, 255)[..., None]; flag[on] = 1
    rows = np.concatenate([np.round(pos[tri] * scale * 1000), np.round(nor[tri] * 127), col, flag[..., None]], -1).reshape(-1, 10).astype(int)
    uniq, inv = np.unique(rows, axis=0, return_inverse=True); inv = inv.reshape(-1); total += len(tri)
    buf = uniq[:, :3].astype('<i2').tobytes() + inv.astype('<u2').tobytes() + uniq[:, 3:6].astype('i1').tobytes() + uniq[:, 6:].astype('u1').tobytes()
    out[key] = [len(uniq), len(inv), base64.b64encode(buf).decode()]
    print('%-9s %5d triangles  %5d corners  %s' % (key, len(tri), len(uniq), np.ptp(pos * scale, axis=0).round(2)))

with open(OUT, 'w') as f:
    f.write('// Made by tools/crosswalk-models.py from KayKit City Builder Bits (CC0, Kay Lousberg). Do not edit by hand.\n'
            '// name: [corners, indices, base64 of positions (int16, thousandths), indices (uint16), normals (int8), colours and a paint mark (uint8)]\n'
            'export const MODELS = {\n' + ''.join("  %s: [%d, %d, '%s'],\n" % (k, *v) for k, v in out.items()) + '};\n')
print(total, 'triangles,', os.path.getsize(OUT) // 1024, 'KB')
