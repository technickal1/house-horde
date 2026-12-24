"""Turns what bake.py made into the game's files.  python3 pack.py <bake folder> <game folder>"""
import sys, json, glob, os, numpy as np
from PIL import Image
src, out = sys.argv[1:]; BRIGHT = 1.6; os.makedirs(out + '/art', exist_ok=True); models = {}
for f in sorted(glob.glob(src + '/*.npy')):
    name = os.path.basename(f)[:-4]; a = np.load(f).astype('f4'); on = a[..., 3] > 0; rgb = np.clip(np.nan_to_num(a[..., :3]) / BRIGHT, 0, 1); mean = rgb[on].mean(0)
    for _ in range(6):   # spread colors into the gaps, so that shrinking the picture for a small screen brings in no dark edges
        near = np.zeros_like(rgb); n = np.zeros(on.shape, 'f4')
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): k = np.roll(on, d, ax); near += np.roll(rgb, d, ax) * k[..., None]; n += k
        new = ~on & (n > 0); rgb[new] = near[new] / n[new][:, None]; on = on | new
    rgb[~on] = mean; rgb = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055)
    Image.fromarray((rgb * 255 + .5).astype('u1')).save(f'{out}/art/{name}.webp', quality=84, method=6); models.update(json.load(open(f'{src}/{name}.json'))); print(name, os.path.getsize(f'{out}/art/{name}.webp') // 1024, 'KB')
with open(out + '/models.js', 'w') as f:
    f.write('// Made by tools/fire-art/build.sh from Blender models. Do not edit by hand.\n// name: [corners, triangle corners, scale, colors the game fills in, has normals, data]\nexport const MODELS = {\n' + ''.join(f'  {k}: {json.dumps(v)},\n' for k, v in models.items()) + '};\n')
print('models.js', os.path.getsize(out + '/models.js') // 1024, 'KB')
