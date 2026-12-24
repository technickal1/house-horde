# Gives the sprites their thin dark edge and packs them:  python3 sheet.py renders outdir
import sys, json, os
from PIL import Image
sys.dont_write_bytecode = True; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../skewer-art'))
import pack as skewer
skewer.INK = (0x1f, 0x2a, 0x3a); src, out = sys.argv[1:3]; meta = json.load(open(src+'/sprites.json')); os.makedirs(out, exist_ok=True)
WIDE, GAP = 2048, 4; x = y = row = 0; spots = {}; cut = {}
for n in sorted(meta, key=lambda n: (-meta[n]['h'], n)):     # only the painted part is kept; the numbers say where the feet are
    m = meta[n]; im = skewer.outlined(f'{src}/{n}.png', m['line']*.5); l, t, r, b = im.getbbox(); cut[n] = im.crop((l, t, r, b)); w, h = r-l, b-t
    if x+w > WIDE: x, y, row = 0, y+row+GAP, 0
    unit = m['w']/m['width'] if m['h'] <= m['w'] else m['w']/m['width']; footx = m['w']/2-m['mid'][0]*unit; footy = m['h']/2+m['mid'][1]*unit*.891   # cos of the camera's tilt
    spots[n] = [x, y, w, h, round((footx-l)/unit, 3), round((footy-t)/unit, 3), round(w/unit, 3), round(h/unit, 3)]; x += w+GAP; row = max(row, h)
sheet = Image.new('RGBA', (WIDE, y+row))
for n, im in cut.items(): sheet.paste(im, tuple(spots[n][:2]))
sheet.save(out+'/crew.webp', quality=88, alpha_quality=92, method=6)
for n in ('wide', 'tall'): Image.open(f'{src}/{n}.png').convert('RGB').save(f'{out}/{n}.webp', quality=84, method=6)
cams = json.load(open(src+'/cameras.json'))
open(out+'/sprites.js', 'w').write('// Made by tools/homerun-art/build.sh. SPOTS: x, y, width, height in crew.webp, then where the feet are and the size, in field units.\n// CAMERAS: where each field picture was seen from, so the page can place everybody on it. Do not edit.\nconst SPOTS = '+json.dumps(spots, separators=(',', ':'))+';\nconst CAMERAS = '+json.dumps(cams, separators=(',', ':'))+';\n')
print(sheet.size, len(spots), 'sprites', {f: os.path.getsize(f'{out}/{f}')//1024 for f in os.listdir(out)}, 'KB')
