# Renders every sprite:  blender -b --factory-startup --python render.py -- colors.json outdir [names or name beginnings]
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import kit, food
from kit import *
colors, out, *want = sys.argv[sys.argv.index('--')+1:]; food.C.update(json.load(open(colors))); os.makedirs(out, exist_ok=True)
SPRITES = {}                                             # name: (atlas, wide px, high px, units across, middle (x, z), outline px, build)
def sprite(name, atlas, size, width, mid, line, build): SPRITES[name] = (atlas, *(size if hasattr(size, '__len__') else (size, size)), width, mid, line, build)
import list as catalogue; catalogue.fill(sprite)
todo = [n for n in SPRITES if not want or any(n == w or (w.endswith('*') and n.startswith(w[:-1])) for w in want)]
meta = {n: dict(atlas=v[0], w=v[1], h=v[2], line=v[5]) for n, v in SPRITES.items()}; json.dump(meta, open(out+'/sprites.json', 'w'))
t = time.time()
for n in todo:
    atlas, w, h, width, mid, line, build = SPRITES[n]; kit._paint.clear(); s = studio(); build(); shoot(s, f'{out}/{n}.png', w, h, width, mid); print('SPRITE', n, round(time.time()-t, 1), flush=True)
