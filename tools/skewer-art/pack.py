# Gives every rendered sprite its dark outline and packs them into a few WebP atlases:  python3 pack.py renders outdir
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter
INK = (0x2b, 0x1a, 0x14)
def outlined(path, line):                                # a soft sticker edge all round, the same on every sprite
    im = Image.open(path).convert('RGBA')
    if not line: return im
    a = np.asarray(im).astype(np.float32)/255; al = a[..., 3]; r = int(np.ceil(line)); grow = np.zeros_like(al); p = np.pad(al, r+1)
    for dy in range(-r-1, r+2):
        for dx in range(-r-1, r+2):
            k = min(1, max(0, line+.5-(dx*dx+dy*dy)**.5))
            if k > 0: grow = np.maximum(grow, k*p[r+1+dy:r+1+dy+al.shape[0], r+1+dx:r+1+dx+al.shape[1]])
    o = np.maximum(grow, al); rgb = np.where(o[..., None] > 0, (a[..., :3]*al[..., None]+np.array(INK)/255*(o-al)[..., None])/np.maximum(o, 1e-4)[..., None], 0)
    return Image.fromarray((np.dstack([rgb, o])*255+.5).clip(0, 255).astype(np.uint8), 'RGBA')

def pack(src, out):
    meta = json.load(open(src+'/sprites.json')); atlases = {}; spots = {}; sizes = {}; os.makedirs(out, exist_ok=True)
    for n, m in meta.items(): atlases.setdefault(m['atlas'], []).append(n)
    for a, names in atlases.items():
        WIDE, GAP = 2052, 4; x = y = row = 0
        for n in sorted(names, key=lambda n: (-meta[n]['h'], n)):
            w, h = meta[n]['w'], meta[n]['h']
            if x+w > WIDE: x, y, row = 0, y+row+GAP, 0
            spots[n] = [a, x, y, w, h]; x += w+GAP; row = max(row, h)
        S = Image.new('RGBA', (WIDE, y+row)); sizes[a] = [WIDE, y+row]
        for n in names: S.paste(outlined(f'{src}/{n}.png', meta[n]['line']), tuple(spots[n][1:3]))
        S.save(f'{out}/{a}.webp', quality=90, alpha_quality=92, method=6); print(a, sizes[a], len(names), 'sprites', round(os.path.getsize(f'{out}/{a}.webp')/1024), 'KB')
    # the colours as they really came out of the lamps, for tools/colorblind.mjs
    want = json.load(open(sys.argv[3])); seen = {}
    for kind, names in (('FOOD', {k: k+'-0' for k in want['FOOD']}), ('SAUCE', {'sweet': 'sweet', 'spicy': 'spicy', 'plain': 'chicken-plain'})):
        seen[kind] = {}
        for k, n in names.items():
            px = np.asarray(Image.open(f'{src}/{n}.png').convert('RGBA')).reshape(-1, 4).astype(float); px = px[px[:, 3] > 250][:, :3]; c = np.array([int(want[kind][k][i:i+2], 16) for i in (1, 3, 5)])
            px = px[np.abs(px-c).max(1) < 70]; assert len(px) > 200, (k, 'does not look like its colour any more'); seen[kind][k] = '#%02x%02x%02x' % tuple(int(v+.5) for v in np.median(px, 0))
    js = '// Made by tools/skewer-art/build.sh: where each sprite sits in the pictures beside this file (picture, x, y, width, height). Do not edit.\n(function (root) {\n  const SEEN_FOOD = '+json.dumps(seen['FOOD'])+';   // the colours as rendered, for the colour check\n  const SEEN_SAUCE = '+json.dumps(seen['SAUCE'])+';\n  const api = { SEEN_FOOD, SEEN_SAUCE, size: '+json.dumps(sizes)+', at: {\n'+',\n'.join(f'    {json.dumps(n)}: {json.dumps(v)}' for n, v in spots.items())+' } };\n  if (typeof module === \'object\' && module.exports) module.exports = api; else root.SCSprites = api;\n})(typeof self !== \'undefined\' ? self : this);\n'
    open(out+'/sprites.js', 'w').write(js); print('seen', seen)
if __name__ == '__main__': pack(sys.argv[1], sys.argv[2])
