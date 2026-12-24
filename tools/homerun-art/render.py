# Renders everything:  blender -b --factory-startup --python render.py -- colors.json outdir [names or name beginnings*]
import sys, os, json, time
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [here, os.path.join(here, '../skewer-art')]; sys.dont_write_bytecode = True
import kit, crew, field
from kit import *
from functools import partial as go
colors, out, *want = sys.argv[sys.argv.index('--')+1:]; quick = float(os.environ.get('QUICK', 1)); crew.C.update(json.load(open(colors))); os.makedirs(out, exist_ok=True)
kit.TILT = math.radians(27); S = {}
def add(name, size, width, mid, line, build): S[name] = (*(size if hasattr(size, '__len__') else (size, size)), width, mid, line, build)
for i in range(6):
    p = lambda n, *a: add(f'{n}-{i}', (208, 208), 2.9, (0, .98), 4, go(crew.player, i, *a))
    p('idle', 'idle', 0, 16); p('cheer', 'cheer', 0, 10); p('reach', 'reach', 0, 10); p('ready', 'ready', 0, 0); p('back', 'idle', 0, 160)
    for k in range(6): p(f'front{k}', 'run', k/6, 52); p(f'away{k}', 'run', k/6, 126)
    for k in range(5): add(f'bat{k}-{i}', (300, 260), 4.18, (0, 1.2), 4, go(crew.player, i, 'bat', k, 48))
for k in range(6): add(f'dog{k}', (208, 160), 2.9, (.12, .82), 4, go(crew.dog, k/6)); add(f'fetch{k}', (208, 160), 2.9, (.12, .82), 4, go(crew.dog, k/6, True))
add('dog', (208, 160), 2.9, (.12, .82), 4, crew.dog); add('ball', 320, 2.1, (0, 0), 7, crew.logo_ball); add('machine', 240, 2.9, (0, 1.1), 4, crew.machine)
hit = lambda n: not want or any(n == w or (w.endswith('*') and n.startswith(w[:-1])) for w in want)
json.dump({n: dict(w=v[0], h=v[1], width=v[2], mid=v[3], line=v[4]) for n, v in S.items()}, open(out+'/sprites.json', 'w')); t = time.time()
for n in [n for n in S if hit(n)]:
    w, h, width, mid, line, build = S[n]; kit._paint.clear(); s = studio(24); build(); s.render.resolution_percentage = 100
    # width counts across the picture, so a wide one keeps its scale
    cam = s.camera; shoot(s, f'{out}/{n}.png', w, h, width, mid); print('SPRITE', n, round(time.time()-t, 1), flush=True)
cams = json.load(open(out+'/cameras.json')) if os.path.exists(out+'/cameras.json') else {}
for n in field.CAMERAS:
    if hit(n): kit._paint.clear(); s = studio(48 if quick == 1 else 16); field.light(s); field.yard(); cams[n] = field.shoot_field(s, n, f'{out}/{n}.png', quick); print('SPRITE', n, round(time.time()-t, 1), flush=True)
json.dump(cams, open(out+'/cameras.json', 'w'))
