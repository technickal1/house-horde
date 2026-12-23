# A contact sheet to look at: python3 sheet.py renders out.png [names...]   (each sprite on the night and on paper, at 48, 100 and full pixels)
import sys, json
from PIL import Image, ImageDraw
sys.path.insert(0, __file__.rsplit('/', 1)[0]); from pack import outlined
src, out, *names = sys.argv[1:]; meta = json.load(open(src+'/sprites.json')); import os
names = [n for n in (names or meta) if os.path.exists(f'{src}/{n}.png')]; col = 5 if len(names) > 12 else 4
W, H = 380, 236; S = Image.new('RGB', (W*col, H*-(-len(names)//col)), '#1a1238'); d = ImageDraw.Draw(S)
for i, n in enumerate(names):
    x, y = i % col*W, i//col*H; im = outlined(f'{src}/{n}.png', meta[n]['line']); d.rectangle((x+W//2+40, y, x+W-1, y+H-1), fill='#fff0d2')
    def put(size, at): t = im.copy(); t.thumbnail((size, size), Image.LANCZOS); S.paste(t, at, t)
    put(210, (x+4, y+18)); put(100, (x+W//2+46, y+20)); put(48, (x+W//2+52, y+140)); put(34, (x+W//2+110, y+146)); d.text((x+4, y+2), n, fill='#fff')
S.save(out)
