# Trims and packs what render.py made:  python3 pack.py <renders> ../../tinsel-time/art     Needs Pillow and NumPy.
import sys, os
import numpy as np
from PIL import Image
R, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); load = lambda n: Image.open(f'{R}/{n}.png')
for n in ('tree-off', 'tree-on'): load(n).convert('RGBA').resize((704, 992), Image.LANCZOS).save(f'{OUT}/{n}.webp', quality=84, method=6)
for n in ('star-off', 'star-on'): load(n).convert('RGBA').resize((160, 160), Image.LANCZOS).save(f'{OUT}/{n}.webp', quality=88, method=6)
load('wreath').convert('RGBA').resize((600, 640), Image.LANCZOS).save(f'{OUT}/wreath.webp', quality=86, method=6)
load('night').convert('RGB').resize((1600, 900), Image.LANCZOS).save(f'{OUT}/night.webp', quality=80, method=6)
# A white ball becomes a see-through layer: its shade is dark over the color below, its brightest parts white.
b = np.asarray(load('ball').convert('RGBA')).astype(float)/255; v = b[..., :3].mean(-1); mid = .78; a = np.where(v < mid, (mid-v)/mid*.9, (v-mid)/(1-mid)*.75)*b[..., 3]; rgb = np.where(v[..., None] < mid, np.array([.06, .05, .2]), 1.0)
shade = Image.fromarray((np.dstack([rgb, a])*255).round().astype('uint8'), 'RGBA'); cap = load('cap').convert('RGBA'); shade.alpha_composite(cap); shade.resize((160, 190), Image.LANCZOS).save(f'{OUT}/ball.webp', quality=90, method=6)
cap.resize((160, 190), Image.LANCZOS).crop((40, 0, 120, 40)).save(f'{OUT}/cap.webp', quality=90, method=6)
I = f'{OUT}/../icons'; os.makedirs(I, exist_ok=True)
for s in (192, 512): load('icon').convert('RGB').resize((s, s), Image.LANCZOS).quantize(256).save(f'{I}/icon-{s}.png')
