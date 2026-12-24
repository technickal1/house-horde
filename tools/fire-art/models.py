"""Fire Truck Crew's models, made of the shapes in kit.py. The truck drives toward +x; people face +z; the ground is y = 0."""
import math
from kit import *
INK = {'ink': '#26304a', 'red': '#c23a33', 'dred': '#8f2b28', 'cream': '#fff4e0', 'steel': '#cfd6de', 'grey': '#8a92a2', 'glass': '#4d6f8a', 'dark': '#2c3850', 'tyre': '#24262e', 'leaf': '#5da552', 'leaf2': '#79bd5c', 'fir': '#3f8a5a', 'fir2': '#57a268', 'wood': '#8d6243', 'stone': '#c4bcae', 'lamp': '#ffedb0',
  'gold': '#e8c65a', 'skin': '#d9a077', 'boot': '#33333f', 'pants': '#3a4260', 'white': '#ffffff', 'blush': '#e58a7c', 'blue': '#7fb8e0', 'terra': '#b5694c', 'pink': '#e08cbc', 'mail': '#4f7ba3', 'roof1': '#5b6d91', 'roof2': '#5b7f86', 'roof3': '#8a6a68', 'path': '#e6dccb', 'curb': '#c5bbaa', 'road': '#6b7180', 'line': '#e8e4d8', 'brickred': '#a86c58', 'curtain': '#f3e6d2', 'smile': '#7c3434', 'cloud': '#ffffff', 'far': '#ffffff', 'room': '#2b3550', 'f0': '#ee7f00', 'f1': '#ffc02e', 'f2': '#fff0b4',
  'paint': '#d04848', 'paint2': '#d04848', 'grass': '#86c65d', 'hill': '#79b866', 'wall0': '#d5cfe0', 'wall1': '#f1e6cf', 'wall2': '#b9d3b0', 'wall3': '#e3dcd2', 'wall4': '#d9c2de', 'shut0': '#5a7d9a', 'shut1': '#5f8f78', 'shut2': '#7a7494', 'shut3': '#54707a', 'shut4': '#6b7466'}

# ---- people ----
def face(y, z, r=1.0, brow='ink', lip=True, wide=.115, brows=True):
    for s in (1, -1):
        blob(.098 * r, .135 * r, .05, s * wide, y, z, 'ink', 'gloss', u=12, v=8); blob(.036 * r, .042 * r, .03, s * wide + .02, y + .032, z + .024, 'white', 'glow', u=8, v=5)
        blob(.115, .062, .03, s * (wide + .075), y - .115, z - .035, 'blush', 'skin', u=10, v=6, rot=(0, s * 25, 0))
        if brows: tube([(s * (wide - .05), y + .118, z + .005), (s * wide, y + .137, z + .003), (s * (wide + .05), y + .122, z - .02)], .0125, brow, seg=6)
    if lip: tube([(-.075, y - .145, z + .004), (-.04, y - .172, z + .014), (0, y - .181, z + .017), (.04, y - .172, z + .014), (.075, y - .145, z + .004)], .014, 'smile', seg=6)
def head(skin, y=1.2, ears=True):
    blob(.54, .52, .48, 0, y, 0, skin, 'skin', e=.86, u=22, v=14); blob(.075, .065, .07, 0, y - .025, .245, skin, 'skin', u=10, v=6)
    if ears:
        for s in (1, -1): blob(.075, .13, .09, s * .272, y - .01, -.01, skin, 'skin', u=10, v=6)
FOLK = [('skin0', '#f0c09a', '#5a3b2a', '#6b8f6a', 'short'), ('cat', '#8d8791', '#e9e4dc'), ('skin2', '#8a5a3b', '#2a2222', '#a08fd0', 'curly'), ('skin3', '#e4a97c', '#e6e6ee', '#4f9a86', 'bun'), ('dog', '#b98a5e', '#f1e2cc'), ('skin5', '#6e4630', '#2a2222', '#d9849c', 'puffs'),
  ('skin6', '#f3d0ae', '#b4713c', '#7386b8', 'bun'), ('cat', '#4a4550', '#f4f1ea'), ('skin8', '#b97a50', '#33261f', '#d8c98a', 'short'), ('dog', '#f4f1ea', '#cdbfa9'), ('skin10', '#8a5a3b', '#e6e6ee', '#8a7fc0', 'short'), ('skin11', '#f0c09a', '#33261f', '#8fb98a', 'puffs')]
def folk(i):
    f = FOLK[i]
    if f[0] in ('cat', 'dog'): return pet(i)
    a, h, t = f'a{i}', f'b{i}', f'c{i}'; INK.update({a: f[1], h: f[2], t: f[3]})
    for s in (1, -1):
        tube([(s * .125, .5, 0), (s * .13, .16, 0)], .105, 'pants', 'cloth', seg=12); blob(.21, .16, .34, s * .135, .08, .05, 'boot', 'gloss', e=.7, u=14, v=8, low=-.85); box(.2, .03, .33, s * .135, .02, .05, 'cream', bev=.01, seg=1)
    blob(.62, .62, .42, 0, .74, 0, t, 'cloth', e=.72, u=20, v=12, top=.86); blob(.6, .07, .42, 0, .49, 0, t, 'cloth', e=.6, u=18, v=5); tube([(-.14, .985, .06), (-.07, .945, .155), (0, .93, .18), (.07, .945, .155), (.14, .985, .06)], .032, 'cream', 'cloth', seg=8)
    for y in (.82, .7, .58): blob(.04, .04, .03, 0, y, .205, 'cream', 'gloss', u=8, v=5)
    tube([(-.27, .9, 0), (-.36, .72, .03), (-.36, .58, .08)], .082, t, 'cloth', seg=10, r2=.07); blob(.14, .15, .14, -.36, .5, .1, a, 'skin', u=12, v=8)
    head(a); face(1.22, .222, brow=h)
    if f[4] in ('short', 'curly', 'bun', 'puffs'):
        blob(.6, .5, .54, 0, 1.3, -.045, h, 'hair', e=.9, u=22, v=10, low=.02); blob(.58, .5, .34, 0, 1.24, -.13, h, 'hair', e=.9, u=20, v=10)
        for k in range(5): blob(.17, .13, .13, -.2 + k * .1, 1.405 + .02 * math.sin(k * 1.4), .185 - abs(k - 2) * .018, h, 'hair', u=10, v=6, rot=(0, 0, -20 + k * 10))
    if f[4] == 'curly':
        for k in range(26): b = k * 2.4; q = .15 + .85 * k / 26; blob(.18, .18, .18, math.cos(b) * .28 * math.sqrt(1 - (1 - q) ** 2 * .9), 1.32 + (1 - q) * .27, math.sin(b) * .25 * math.sqrt(1 - (1 - q) ** 2 * .9) - .05, h, 'hair', u=8, v=6)
    if f[4] == 'bun': blob(.29, .26, .29, 0, 1.63, -.06, h, 'hair', u=16, v=10); cyl(.085, .05, 0, 1.52, -.05, 'gold', seg=14)
    if f[4] == 'puffs':
        for s in (1, -1): leafy(.165, s * .34, 1.42, -.04, h, 2, .12, i + s, surf='hair'); blob(.1, .1, .1, s * .25, 1.38, -.02, 'gold', 'gloss', u=10, v=6)
    if i == 3:   # glasses
        for s in (1, -1): tube([(s * .115 + .085 * math.cos(k * math.pi / 6), 1.22 + .085 * math.sin(k * math.pi / 6), .262) for k in range(13)], .0105, 'gold', 'metal', seg=6, caps=False)
def pet(i):
    kind, fur, belly = FOLK[i]; a, c = f'a{i}', f'c{i}'; INK.update({a: fur, c: belly}); ear = c if belly == '#cdbfa9' else 'wood'
    blob(.5, .62, .42, 0, .34, -.02, a, 'fur', e=.9, u=20, v=12, top=.8); blob(.3, .42, .2, 0, .36, .13, c, 'fur', u=16, v=10)
    for s in (1, -1): blob(.17, .13, .24, s * .15, .07, .15, c, 'fur', u=12, v=7); blob(.2, .3, .28, s * .19, .16, -.02, a, 'fur', u=12, v=8)
    blob(.6, .52, .5, 0, .84, 0, a, 'fur', e=.88, u=22, v=14); blob(.3, .2, .18, 0, .745, .2, c, 'fur', u=16, v=8); blob(.095, .065, .06, 0, .795, .29, 'ink', 'gloss', u=10, v=6)
    face(.89, .215, 1.05, brows=False, lip=False, wide=.125); tube([(-.06, .725, .275), (-.03, .705, .288), (0, .725, .293), (.03, .705, .288), (.06, .725, .275)], .011, 'ink', seg=6)
    if kind == 'cat':
        for s in (1, -1):
            cyl(.115, .24, s * .175, 1.13, 0, a, 'fur', r2=.02, seg=12, bev=0, rot=(0, 0, -s * -14)); cyl(.065, .15, s * .172, 1.115, .055, 'pink', 'skin', r2=.012, seg=10, bev=0, rot=(-8, 0, s * 14))
        tube([(.2, .15, -.16), (.36, .22, -.2), (.4, .4, -.2), (.36, .52, -.18)], .06, a, 'fur', seg=10)
    else:
        for s in (1, -1): blob(.17, .42, .16, s * .315, .8, -.01, ear, 'fur', e=.9, u=14, v=10, rot=(0, 0, s * 12))
        tube([(.17, .2, -.18), (.32, .32, -.2), (.36, .44, -.18)], .055, a, 'fur', seg=10)
    cyl(.2, .06, 0, .6, .0, 'red' if kind == 'dog' else 'mail', seg=20); blob(.075, .075, .05, 0, .56, .2, 'gold', 'metal', u=10, v=6)
def arm(sleeve, hand, fur=False):   # turns about y = 0 and points up
    tube([(0, 0, 0), (0, .2, .01), (0, .36, .02)], .078, sleeve, 'fur' if fur else 'cloth', seg=10, r2=.068); blob(.15, .17, .13, 0, .47, .02, hand, 'fur' if fur else 'skin', u=12, v=8)
    if not fur: blob(.06, .12, .06, -.075, .47, .03, hand, 'skin', u=8, v=6, rot=(0, 0, 30))

def helmet(y, paint, trim, s=1.0):
    blob(.58 * s, .52 * s, .6 * s, 0, y, -.02, paint, 'gloss', e=.95, u=24, v=9, low=0); blob(.76 * s, .07, .92 * s, 0, y + .01, -.07, trim, 'gloss', e=.85, u=26, v=6)
    for a in (-32, 0, 32): tube([(math.sin(math.radians(a)) * r * .285 * s, y + math.sqrt(max(0, 1 - r * r)) * .262 * s + .004, -.02 + math.cos(math.radians(a)) * r * .3 * s) for r in (.9, .7, .45, .15, -.15, -.45, -.7, -.9)], .022, trim, 'gloss', seg=8)
    prism([(-.095, -.1), (0, -.15), (.095, -.1), (.1, .09), (0, .13), (-.1, .09)], .05, 0, y + .15 * s, .285 * s, 'gold', 'metal', bev=.012, rot=(-14, 0, 0)); blob(.075, .085, .03, 0, y + .15, .325 * s, 'cream', 'gloss', u=10, v=6)
def crew():
    blob(.68, .72, .5, 0, .8, 0, 'paint', 'cloth', e=.7, u=24, v=14, top=.84)
    for y, w, d in ((.58, .69, .51), (.86, .655, .485)): cyl(.5, .085, 0, y, 0, 'cream', seg=24, bev=.012); sc = parts[-1][0]; sc.transform(P(0, 0, 0) and Matrix.Translation(P(0, y, 0)) @ Matrix.Diagonal((w, d, 1, 1)) @ Matrix.Translation(-P(0, y, 0)))
    box(.05, .5, .03, 0, .77, .235, 'steel', 'metal', bev=.012); cyl(.2, .1, 0, 1.0, 0, 'paint2', 'cloth', seg=20, bev=.03)
    head('skin', 1.25); face(1.24, .222); helmet(1.4, 'paint', 'paint2')
    for s in (1, -1): cyl(.105, .46, s * .115, .86, -.3, 'gold', 'gloss', seg=16, bev=.05); tube([(s * .2, .98, -.2), (s * .22, 1.06, 0), (s * .2, .96, .2), (s * .2, .7, .24)], .03, 'ink', 'cloth', seg=6)
    box(.34, .1, .12, 0, .78, -.27, 'ink', bev=.02); cyl(.04, .1, 0, 1.12, -.3, 'steel', 'metal', seg=10)
    for s in (1, -1): tube([(s * .3, .98, .02), (s * .4, .84, .16), (s * .27, .8, .36), (s * .1, .83, .5 - s * .08)], .092, 'paint', 'cloth', seg=12, r2=.08); tube([(s * .2, .81, .42 - s * .03), (s * .16, .82, .45 - s * .05)], .094, 'cream', 'cloth', seg=12); blob(.17, .17, .19, s * .08, .84, .52 - s * .08, 'gold', 'cloth', e=.8, u=12, v=8)
    cyl(.052, .42, 0, .84, .55, 'ink', axis='z', seg=14); cyl(.075, .1, 0, .84, .4, 'steel', 'metal', axis='z', seg=16); cyl(.095, .16, 0, .84, .78, 'steel', 'metal', axis='z', r2=.062, seg=18); cyl(.1, .035, 0, .84, .855, 'gold', 'metal', axis='z', seg=18)
    tube([(0, .8, .36), (.08, .62, .32), (.24, .5, .1), (.3, .46, -.2), (.2, .5, -.36)], .045, 'cream', 'cloth', seg=8)
def boot():
    tube([(0, -.02, 0), (0, -.32, 0)], .125, 'pants', 'cloth', seg=12, r2=.12); cyl(.137, .07, 0, -.2, 0, 'cream', seg=16, bev=.012); cyl(.135, .15, 0, -.34, 0, 'boot', 'gloss', seg=16, bev=.03); blob(.27, .2, .42, 0, -.42, .055, 'boot', 'gloss', e=.72, u=16, v=9, low=-.8)

# ---- the truck ----
def wheel(x, z, r=.35):
    s = 1 if z > 0 else -1; cyl(r, .27, x, r - .02, z, 'tyre', axis='z', seg=30, bev=.07); cyl(r * .63, .04, x, r - .02, z + s * .135, 'steel', 'metal', axis='z', seg=26, bev=.015); cyl(r * .5, .03, x, r - .02, z + s * .155, 'grey', 'metal', axis='z', seg=24, bev=.01); cyl(r * .23, .09, x, r - .02, z + s * .16, 'red', 'gloss', axis='z', seg=16, bev=.02)
    for k in range(6): a = k * math.pi / 3; cyl(.024, .03, x + math.cos(a) * r * .37, r - .02 + math.sin(a) * r * .37, z + s * .175, 'steel', 'metal', axis='z', seg=8, bev=.006)
def truck():
    box(4.0, .2, 1.05, 0, .42, 0, 'ink', bev=.04)                                               # frame
    # body, with round arches over the wheels
    def side(x0, x1, y0, y1, wx, r, cut=0):
        o = [(x0, y0)]; a = [(wx + math.cos(t) * r, .33 + math.sin(t) * r) for t in (math.pi - k * math.pi / 14 for k in range(15))]; o += [(max(x0, min(x1, p)), max(y0, q)) for p, q in a] + [(x1, y0), (x1, y1 - cut), (x1 - cut * .75, y1), (x0, y1)]
        return [p for i, p in enumerate(o) if i == 0 or abs(p[0] - o[i - 1][0]) + abs(p[1] - o[i - 1][1]) > 1e-3]
    prism(side(-1.93, .66, .44, 1.33, -1.25, .46), 1.38, 0, 0, 0, 'red', 'gloss', bev=.045); prism(side(.72, 2.0, .44, 1.84, 1.2, .46, .3), 1.42, 0, 0, 0, 'red', 'gloss', bev=.08)
    for x in (-1.25, 1.2):
        for s in (1, -1): tube([(x + math.cos(t) * .475, .33 + math.sin(t) * .475, s * .7) for t in (math.pi * .98 - k * math.pi * .96 / 12 for k in range(13))], .035, 'steel', 'metal', seg=8)
    for s in (1, -1):
        box(1.0, .11, .03, -.28, .62, s * .698, 'cream', 'gloss', bev=.01); box(.17, .11, .03, .56, .62, s * .698, 'cream', 'gloss', bev=.01); box(.18, .11, .03, -1.82, .62, s * .698, 'cream', 'gloss', bev=.01); box(.2, .11, .03, 1.82, .62, s * .718, 'cream', 'gloss', bev=.01)
        for x, w in ((-1.5, .66), (-.77, .66), (-.04, .66)):
            y, h = (1.05, .36) if x < -1 else (1.0, .5); box(w + .06, h + .06, .03, x, y, s * .69, 'dred', 'gloss', bev=.015); box(w, h, .035, x, y, s * .7, 'steel', 'roller', bev=.015); box(.2, .035, .04, x, y - h / 2 + .06, s * .72, 'ink', bev=.012)
        box(.22, .62, .03, .5, .98, s * .69, 'dred', 'gloss', bev=.015); cyl(.075, .05, .5, 1.12, s * .71, 'gold', 'metal', axis='z', seg=16); cyl(.05, .05, .5, .9, s * .71, 'steel', 'metal', axis='z', seg=14); cyl(.05, .05, .5, .76, s * .71, 'steel', 'metal', axis='z', seg=14)
        # cab door, window, handle, badge, mirror
        prism([(-.32, -.23), (.34, -.23), (.2, .23), (-.32, .23)], .03, 1.42, 1.47, s * .705, 'ink', bev=.02); prism([(-.285, -.195), (.29, -.195), (.175, .195), (-.285, .195)], .03, 1.42, 1.47, s * .715, 'glass', 'glass', bev=.015); box(.28, .39, .03, .93, 1.47, s * .705, 'ink', bev=.02); box(.22, .33, .03, .93, 1.47, s * .715, 'glass', 'glass', bev=.015)
        box(.014, .68, .012, 1.09, 1.05, s * .713, 'dred', bev=0, seg=0); box(.014, .44, .012, 1.74, 1.05, s * .713, 'dred', bev=0, seg=0); box(.13, .035, .04, 1.2, 1.17, s * .73, 'steel', 'metal', bev=.012); cyl(.13, .02, 1.44, 1.02, s * .713, 'gold', 'metal', axis='z', seg=26, bev=.008); cyl(.1, .024, 1.44, 1.02, s * .716, 'cream', 'gloss', axis='z', seg=24, bev=.006); blob(.09, .12, .02, 1.44, 1.02, s * .73, 'red', 'gloss', u=12, v=8, top=.4)
        tube([(1.82, 1.4, s * .7), (1.92, 1.42, s * .82), (1.92, 1.36, s * .84)], .016, 'steel', 'metal', seg=6); box(.05, .22, .13, 1.93, 1.32, s * .85, 'ink', bev=.025)
        tube([(-1.96, .6, s * .56), (-1.99, .9, s * .56), (-1.96, 1.24, s * .56)], .02, 'steel', 'metal', seg=6); cyl(.06, .04, -1.945, .95, s * .4, 'red', 'glow', axis='x', seg=14)
    # front: windscreen, grille, lights, bumper
    box(.035, .4, 1.12, 1.905, 1.545, 0, 'ink', bev=.02, rot=(0, 0, 37)); box(.035, .34, 1.02, 1.918, 1.55, 0, 'glass', 'glass', bev=.02, rot=(0, 0, 37)); box(.05, .34, .74, 2.0, .98, 0, 'steel', 'metal', bev=.03); box(.04, .26, .64, 2.015, .98, 0, 'ink', bev=.02)
    for k in range(4): box(.04, .025, .62, 2.03, .885 + k * .063, 0, 'steel', 'metal', bev=.01, seg=1)
    for s in (1, -1): cyl(.115, .06, 2.0, .98, s * .52, 'steel', 'metal', axis='x', seg=20); cyl(.088, .05, 2.02, .98, s * .52, 'lamp', 'glow', axis='x', seg=18); box(.04, .05, .15, 2.01, .8, s * .54, 'gold', 'glow', bev=.012)
    box(.2, .2, 1.46, 2.07, .5, 0, 'steel', 'metal', bev=.06, seg=3); box(.03, .1, .36, 2.175, .5, 0, 'cream', bev=.01); box(.16, .1, 1.3, -2.0, .48, 0, 'steel', 'metal', bev=.03)
    # roof: light bar (pale, always on), deck, ladder, reel, hose basket
    box(.34, .06, 1.06, 1.25, 1.87, 0, 'ink', bev=.02)
    for s in (1, -1): blob(.28, .2, .4, 1.25, 1.95, s * .3, 'blue', 'glow', e=.5, u=16, v=8, low=-.6)
    blob(.24, .18, .18, 1.25, 1.94, 0, 'cream', 'gloss', e=.5, u=14, v=8, low=-.6); box(2.5, .06, 1.2, -.62, 1.34, 0, 'steel', 'roller', bev=.02)
    for s in (1, -1): tube([(-1.85, 1.36, s * .64), (-1.85, 1.5, s * .64), (.55, 1.5, s * .64), (.55, 1.36, s * .64)], .024, 'steel', 'metal', seg=6); tube([(-.9, 1.62, .3 + s * .17), (1.02, 1.62 + .0, .3 + s * .17)], .034, 'steel', 'metal', seg=8)
    for k in range(9): tube([(-.8 + k * .21, 1.62, .13), (-.8 + k * .21, 1.62, .47)], .02, 'steel', 'metal', seg=6)
    for x in (-.6, .45): box(.07, .25, .5, x, 1.48, .3, 'ink', bev=.015)
    cyl(.2, .4, .15, 1.55, -.33, 'cream', 'cloth', axis='z', seg=22); cyl(.24, .04, .15, 1.55, -.13, 'gold', 'metal', axis='z', seg=22); cyl(.24, .04, .15, 1.55, -.53, 'gold', 'metal', axis='z', seg=22)
    for r in (.2,): tube([(.15 + math.cos(k * .55) * (r + .01), 1.55 + math.sin(k * .55) * (r + .01), -.18 - k * .0125) for k in range(26)], .024, 'cream', 'cloth', seg=6)
    cyl(.43, .1, -1.35, 1.42, .1, 'steel', 'metal', seg=26); cyl(.06, .85, -1.35, 1.82, -.1, 'ink', seg=14); cyl(.1, .1, -1.35, 2.2, -.1, 'steel', 'metal', seg=16)
    # the hose person
    blob(.5, .62, .38, -1.35, 1.74, .32, 'gold', 'cloth', e=.7, u=20, v=12, top=.85); cyl(.5, .07, -1.35, 1.66, .32, 'cream', seg=22, bev=.01); parts[-1][0].transform(Matrix.Translation(P(-1.35, 1.66, .32)) @ Matrix.Diagonal((.51, .39, 1, 1)) @ Matrix.Translation(-P(-1.35, 1.66, .32)))
    k = len(parts); head('skin', 0); face(.0, .222); helmet(.16, 'gold', 'ink', .98)
    for b in parts[k:]: b[0].transform(Matrix.Translation(P(-1.35, 2.18, .32)) @ Matrix.Diagonal((.84, .84, .84, 1)))
    tube([(-1.55, 1.92, .3), (-1.66, 1.98, .12), (-1.46, 2.16, -.05)], .07, 'gold', 'cloth', seg=10); blob(.12, .12, .12, -1.43, 2.19, -.06, 'ink', 'cloth', u=10, v=7)
def gunarm(): arm('gold', 'ink')
def nozzle():
    cyl(.085, .66, 0, 0, .16, 'ink', axis='z', seg=18); cyl(.13, .12, 0, 0, -.1, 'steel', 'metal', axis='z', seg=20); cyl(.105, .07, 0, 0, .2, 'gold', 'metal', axis='z', seg=20); cyl(.15, .22, 0, 0, .56, 'steel', 'metal', axis='z', r2=.095, seg=22); cyl(.155, .05, 0, 0, .665, 'gold', 'metal', axis='z', seg=22)

# ---- green things and clouds ----
def tree():
    tube([(0, -.05, 0), (.03, .45, 0), (-.02, .95, .02), (0, 1.3, 0)], .15, 'wood', 'wood', seg=10, r2=.09); tube([(0, .8, 0), (.25, 1.15, .1)], .06, 'wood', 'wood', seg=8); tube([(0, .7, 0), (-.28, 1.1, .05)], .06, 'wood', 'wood', seg=8)
    for k, (r, x, y, z, c) in enumerate([(.72, 0, 1.75, 0, 'leaf'), (.52, -.55, 1.45, .2, 'leaf'), (.54, .55, 1.5, .1, 'leaf'), (.5, .1, 2.3, -.05, 'leaf2'), (.42, -.32, 2.05, .35, 'leaf2'), (.42, .38, 1.95, .42, 'leaf2'), (.4, 0, 1.35, .5, 'leaf')]): leafy(r, x, y, z, c, 3 if r > .6 else 2, .2, k, .9)
def tall():
    cyl(.12, .6, 0, .25, 0, 'wood', 'wood', seg=10)
    for k in range(5):
        y, r = .55 + k * .5, .78 - k * .145; bm = bmesh.new(); rows = []; n = 18
        for h, q in ((0, 1), (.1, .96), (.4, .52), (.75, .12)): rows.append([bm.verts.new(P(math.cos(a) * r * q * (1 + (.1 * (j % 2) if q > .9 else 0)), h - (.09 * (j % 2) if q > .9 else 0), math.sin(a) * r * q * (1 + (.1 * (j % 2) if q > .9 else 0)))) for j, a in ((j, 2 * math.pi * j / n + k) for j in range(n))])
        for a, b in zip(rows, rows[1:]):
            for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); add(bm, 'fir2' if k % 2 else 'fir', 'leaf', place(0, y, 0, (0, 0, 0)))
def planter(x=0, y=0, z=0, s=1.0):
    box(1.12 * s, .3 * s, .36 * s, x, y + .15 * s, z, 'terra', 'stucco', bev=.03 * s); box(1.2 * s, .08 * s, .43 * s, x, y + .3 * s, z, 'terra', bev=.025 * s)
    for k in range(5): leafy(.17 * s, x + (k - 2) * .23 * s, y + (.42 + .04 * (k % 2)) * s, z, 'leaf' if k % 2 else 'leaf2', 2, .22, k)
    for k in range(6):
        fx, fy, fz = x + (k - 2.5) * .19 * s, y + (.58 + .07 * (k % 2)) * s, z + (.1 if k % 2 else .02) * s; c = ('cream', 'pink')[k % 2]
        for j in range(5): a = j * 2 * math.pi / 5; blob(.085 * s, .085 * s, .04 * s, fx + math.cos(a) * .055 * s, fy + math.sin(a) * .055 * s, fz + .06 * s, c, u=8, v=5)
        blob(.06 * s, .06 * s, .05 * s, fx, fy, fz + .08 * s, 'gold', u=8, v=5)
def cloud():
    for k, (r, x, y) in enumerate([(1, 0, 0), (.75, -1.1, -.15), (.8, 1.1, -.1), (.55, 1.9, -.3), (.5, -1.9, -.32), (.7, .4, .5)]): blob(r * 2, r * 1.7, r * 1.5, x, y, 0, 'cloud', 'skin', u=20, v=12)

# ---- a street of five houses. The front walls are at z = 0 ----
GAP, FLOOR, BASE = 3.7, 1.65, 2.05
def window(x, y, shut):
    box(1.32, 1.06, .05, x, y, .03, 'glass', 'glass', bev=0, seg=0)
    for s in (1, -1): prism([(s * -.64, -.52), (s * -.42, -.52), (s * -.5, -.08), (s * -.26, .52), (s * -.64, .52)], .02, x, y, .065, 'curtain', 'cloth', bev=0)
    box(.055, 1.04, .06, x, y, .1, 'cream', bev=.012, seg=1); box(1.3, .055, .06, x, y + .02, .1, 'cream', bev=.012, seg=1)
    for s in (1, -1): box(.13, 1.3, .17, x + s * .71, y, .1, 'cream', bev=.025); box(.4, 1.22, .07, x + s * 1.0, y, .045, shut, bev=.02); box(.29, .5, .03, x + s * 1.0, y + .29, .085, shut, 'louver', bev=.008, seg=1); box(.29, .5, .03, x + s * 1.0, y - .28, .085, shut, 'louver', bev=.008, seg=1)
    box(1.6, .15, .2, x, y + .59, .1, 'cream', bev=.025); box(1.72, .09, .26, x, y + .7, .12, 'cream', bev=.03); box(1.8, .12, .36, x, y - .66, .17, 'cream', bev=.035)
    for s in (1, -1): box(.11, .16, .2, x + s * .72, y - .77, .1, 'cream', bev=.03)
def door(x, wall, shut):
    box(.98, 1.16, .1, x, .63, .03, 'cream', bev=.03); box(.74, 1.02, .08, x, .57, .07, shut, 'gloss', bev=.02)
    for s in (1, -1): box(.25, .34, .04, x + s * .165, .33, .11, shut, 'gloss', bev=.02)
    box(.54, .3, .04, x, .82, .11, 'ink', bev=.015); box(.48, .24, .045, x, .82, .115, 'glass', 'glass', bev=.01); blob(.075, .075, .075, x + .28, .56, .16, 'gold', 'metal', u=10, v=7); box(.2, .035, .03, x, .58, .12, 'gold', 'metal', bev=.01)
    box(1.05, .1, .56, x, .05, .3, 'stone', bev=.03); box(1.25, .05, .8, x, .02, .38, 'stone', bev=.02); prism([(-.6, 0), (.6, 0), (.6, .06), (0, .3), (-.6, .06)], .5, x, 1.2, .23, 'cream', bev=.025)
    for s in (1, -1): tube([(x + s * .5, .95, .04), (x + s * .5, 1.02, .28), (x + s * .5, 1.19, .42)], .03, 'cream', seg=6); 
    tube([(x + .64, 1.04, .03), (x + .64, 1.06, .14)], .015, 'ink', seg=6); cyl(.055, .17, x + .64, .93, .15, 'lamp', 'glow', seg=10); cyl(.075, .05, x + .64, 1.03, .15, 'ink', seg=10, r2=.02, bev=0); cyl(.06, .03, x + .64, .84, .15, 'ink', seg=10, bev=0)
def chimney(x, y, z, h=.9):
    box(.44, h, .44, x, y + h / 2, z, 'brickred', 'brick', bev=.015); box(.56, .1, .56, x, y + h, z, 'stone', bev=.03); cyl(.11, .22, x, y + h + .14, z, 'terra', r2=.09, seg=14)
def house(c, n):
    x = (c - 2) * GAP; wall, shut = f'wall{c}', f'shut{(c + n) % 5}'; kind = (c + n) % 3; skin = ('siding', 'brick', 'siding')[kind]; top = 1.23 + n * FLOOR
    box(3.3, top, 2.4, x, top / 2, -1.2, wall, skin, bev=.02, seg=1); box(3.4, .24, 2.5, x, .12, -1.18, 'stone', 'stone', bev=.03)
    for s in (1, -1): box(.17, top - .24, .12, x + s * 1.6, .24 + (top - .24) / 2, -.0, 'cream', bev=.025); box(.1, top - .24, .17, x + s * 1.645, .24 + (top - .24) / 2, -.06, 'cream', bev=.02)
    box(3.44, .11, .16, x, 1.24, .03, 'cream', bev=.03)
    door(x - .85, wall, shut)
    for f in range(n): window(x, BASE + f * FLOOR, shut)
    if kind == 0:   # long roof with a chimney and a gutter
        box(3.6, .14, .3, x, top + .02, .03, 'cream', bev=.04); tube([(x - 1.82, top + .1, .22), (x + 1.82, top + .1, .22)], .06, 'cream', seg=8)
        prism([(.3, 0), (-1.2, 1.02), (-2.6, 0), (-2.6, -.1), (.3, -.1)], 3.62, x, top + .14, 0, 'roof1', 'shingle', bev=.02, axis='x'); tube([(x - 1.82, top + 1.18, -1.2), (x + 1.82, top + 1.18, -1.2)], .075, 'roof1', seg=8); chimney(x + .98, top + .62, -.85, .8)
        for s in (1, -1): tube([(x + s * 1.82, top + .08, .32), (x + s * 1.82, top + 1.12, -1.2)], .06, 'cream', seg=6)
    elif kind == 1:   # brick front with a stepped top
        box(3.5, .16, .36, x, top + .02, .06, 'cream', bev=.04); box(3.3, .5, .3, x, top + .3, -.1, wall, skin, bev=.02, seg=1); box(1.9, .46, .3, x, top + .74, -.1, wall, skin, bev=.02, seg=1); box(3.42, .1, .42, x, top + .56, -.1, 'cream', bev=.035); box(2.04, .1, .42, x, top + 1.0, -.1, 'cream', bev=.035); prism([(-.75, 0), (.75, 0), (.5, .2), (0, .34), (-.5, .2)], .3, x, top + 1.05, -.1, 'cream', bev=.035)
        cyl(.25, .06, x, top + .7, .07, 'cream', axis='z', seg=26); cyl(.19, .07, x, top + .7, .08, 'glass', 'glass', axis='z', seg=24, bev=.01); box(3.3, .3, 2.1, x, top + .15, -1.35, 'roof3', 'stucco', bev=.03)
        for k in range(8): box(.1, .17, .22, x - 1.4 + k * .4, top - .11, .07, 'cream', bev=.025)
        chimney(x - 1.1, top + .2, -1.4, .85)
    else:   # a gable to the street
        g = [(-1.86, -.08), (-1.76, -.14), (0, 1.24), (1.76, -.14), (1.86, -.08), (1.86, .06), (0, 1.46), (-1.86, .06)]; prism([(-1.64, 0), (1.64, 0), (0, 1.26)], .2, x, top - .02, -.1, wall, 'shingle', bev=.01)
        prism(g, 2.6, x, top, -1.12, 'roof2', 'shingle', bev=.015); prism([(a * 1.01, b + .01) for a, b in g], .1, x, top, .2, 'cream', bev=.02); box(3.5, .12, .2, x, top - .02, .05, 'cream', bev=.035)
        cyl(.33, .08, x, top + .48, .04, 'cream', axis='z', seg=28); cyl(.25, .09, x, top + .48, .05, 'glass', 'glass', axis='z', seg=26, bev=.01); box(.04, .5, .04, x, top + .48, .1, 'cream', bev=0, seg=0); box(.5, .04, .04, x, top + .48, .1, 'cream', bev=0, seg=0); chimney(x - 1.0, top + .3, -1.5, 1.0)
    if c % 2: planter(x + .75, .05, .5, .95)
    else:
        for k in range(4): leafy(.27, x + .28 + k * .32, .27 + .03 * (k % 2), .42, 'leaf' if k % 2 else 'leaf2', 2, .16, k + c)
def lamp(x, z):
    cyl(.17, .14, x, .12, z, 'ink', seg=16, bev=.04); cyl(.1, .24, x, .26, z, 'ink', r2=.055, seg=14); cyl(.045, 2.2, x, 1.4, z, 'ink', seg=12, bev=0); cyl(.08, .06, x, 2.4, z, 'ink', seg=14); cyl(.1, .06, x, 2.55, z, 'ink', seg=14); cyl(.12, .34, x, 2.76, z, 'lamp', 'glow', r2=.17, seg=14, bev=0); cyl(.22, .14, x, 3.0, z, 'ink', r2=.05, seg=16, bev=0); blob(.09, .1, .09, x, 3.1, z, 'gold', 'metal', u=10, v=6)
    tube([(x - .22, 2.5, z), (x + .22, 2.5, z)], .02, 'ink', seg=6)
def props():
    lamp(-2.5 * GAP - .4, 1.6); lamp(2.5 * GAP + .4, 1.6)
    x, z = -.5 * GAP, 1.7; cyl(.19, .08, x, .09, z, 'gold', 'gloss', seg=18); cyl(.13, .44, x, .32, z, 'gold', 'gloss', seg=18); blob(.32, .3, .32, x, .54, z, 'gold', 'gloss', u=18, v=6, low=0); cyl(.17, .05, x, .54, z, 'gold', 'gloss', seg=18); cyl(.045, .07, x, .71, z, 'steel', 'metal', seg=8); cyl(.075, .4, x, .4, z, 'steel', 'metal', axis='x', seg=12); cyl(.085, .1, x, .38, z + .14, 'steel', 'metal', axis='z', seg=14)
    x, z = 1.5 * GAP, 1.5; cyl(.05, .62, x, .33, z, 'wood', 'wood', seg=10); box(.34, .22, .5, x, .74, z, 'mail', 'gloss', bev=.03); cyl(.17, .5, x, .85, z, 'mail', 'gloss', axis='z', seg=20); box(.02, .16, .05, x + .185, .95, z + .1, 'red', bev=.005); box(.18, .03, .02, x, .86, z + .26, 'cream', bev=.005)
def ground():
    from mathutils import noise
    def sheet(x0, x1, z0, z1, nx, nz, ink, surf, h):
        bm = bmesh.new(); g = [[bm.verts.new(P(x0 + (x1 - x0) * i / nx, h(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz), z0 + (z1 - z0) * j / nz)) for i in range(nx + 1)] for j in range(nz + 1)]
        for j in range(nz):
            for i in range(nx): bm.faces.new((g[j + 1][i], g[j + 1][i + 1], g[j][i + 1], g[j][i]))
        add(bm, ink, surf)
    swell = lambda x, k: noise.noise(Vector((x * .06, k, 2))) + .5 * noise.noise(Vector((x * .15, k, 5)))
    def hills(x, z):   # flat behind the houses, then a ridge that drops away, so that sky shows above it
        a = max(0, min(1, (-z - 11) / 11)); a = a * a * (3 - 2 * a); b = max(0, (-z - 22) / 8); return a * (.8 + 1.3 * swell(x, 1)) - 5 * b * b
    flat = lambda y: lambda x, z: y; edges = [(-70, -26, 'far')] + [(-26 + 13 * k, -13 + 13 * k, 'ground') for k in range(4)] + [(26, 70, 'far')]
    for x0, x1, g in edges:
        group[0] = g; w = x1 - x0; m = (x0 + x1) / 2
        sheet(x0, x1, -11, .3, 1, 1, 'grass', 'grass', flat(0)); sheet(x0, x1, 6.6, 12, 1, 1, 'grass', 'grass', flat(.03)); sheet(x0, x1, 2.3, 6.55, 1, 1, 'road', 'road', flat(-.05))
        sheet(x0, x1, .27, 2.2, 1, 1, 'path', 'slab', flat(.05)); box(w + .08, .2, .16, m, -.04, 2.27, 'curb', 'stone', bev=.03); box(w + .08, .2, .16, m, -.04, 6.6, 'curb', 'stone', bev=.03)
        group[0] = 'far'; sheet(x0, x1, 12, 60, 1, 1, 'grass', 'grass', flat(.03)); sheet(x0, x1, -30, -11, int(w / 1.6), 10, 'grass', 'grass', hills)
        sheet(x0, x1, -46, -34, int(w / 1.6), 5, 'far', 'skin', lambda x, z: -1.1 + 1.9 * swell(x, 7) - max(0, z + 45) * .5)
    group[0] = 'ground'
    for k in range(-10, 11): box(1.2, .012, .11, k * 2.6, -.045, 4.5, 'line', 'stucco', bev=0, seg=0)
    group[0] = 'main'
def street(n):
    for c in range(5): house(c, n)
    props(); ground(); group[0] = 'tree'
    for x, z, kind, size, turned in TREES:
        k = len(parts); (tree if kind == 'tree' else tall)()
        for p in parts[k:]: p[0].transform(Matrix.Translation(P(x, 0, z)) @ turn(0, turned, 0) @ Matrix.Diagonal((size, size, size, 1)))
    group[0] = 'main'
def room():   # an open window with a dark room behind it: goes over a closed one
    box(1.3, 1.04, .02, 0, 0, 0, 'room', 'skin', bev=0, seg=0); box(1.3, .3, .03, 0, .37, .02, 'glass', 'glass', bev=0, seg=0)
    for y in (.23, .5): box(1.3, .05, .05, 0, y, .03, 'cream', bev=.012, seg=1)
    box(.05, .3, .05, 0, .37, .03, 'cream', bev=.012, seg=1)
def flame():   # curling tongues: orange outside, yellow, then pale in the middle and nearest
    def lick(x, z, w, h, bend, ink):
        n, s, bm, rows = 11, 12, bmesh.new(), []
        for i in range(n + 1):
            t = i / n; r = w * (max(0, math.sin(math.pi * min(1, t * 1.02 + .13) ** .72)) ** .85) * (1 - .25 * t); cx = x + bend * math.sin(t * 2.6) * t * h; rows.append([bm.verts.new(P(cx + math.cos(a) * max(r, .004), t * h, z + math.sin(a) * max(r, .004) * .55)) for a in (2 * math.pi * k / s for k in range(s))])
        for a, b in zip(rows, rows[1:]):
            for k in range(s): bm.faces.new((a[k], b[k], b[(k + 1) % s], a[(k + 1) % s]))
        bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); add(bm, ink, 'skin')
    for q, z, ink in ((1, 0, 'f0'), (.66, .16, 'f1'), (.34, .3, 'f2')):
        for x, w, h, bend in ((0, .42, 1.75, .13), (-.42, .26, 1.1, -.2), (.42, .27, 1.25, .2), (-.2, .24, 1.4, -.12) if q == 1 else (.2, .2, .9, .1)): lick(x * (.6 + .4 * q), z, w * q, h * (.25 + .75 * q), bend, ink)
def steam():
    for x, y, z, r in ((0, 0, 0, .5), (-.42, -.1, .05, .36), (.44, -.06, 0, .38), (-.16, .32, .02, .36), (.24, .3, -.04, .33), (.05, -.2, .24, .34)): blob(r * 2, r * 2, r * 1.8, x, y, z, 'cloud', 'skin', u=16, v=10)
TREES = [(s * (11.6 + i * 2.7), -.7 - ((i + (s > 0)) % 3), 'tall' if i % 3 == (1 if s < 0 else 2) else 'tree', 1 + ((i + (s > 0)) % 2) * .3, i * 73 % 360) for i in range(9) for s in (-1, 1)] + [(-15.5 + i * 3.1, -6.2 - (i * 7 % 5) * .5, 'tree' if i % 3 else 'tall', 1.25 + (i * 5 % 4) * .12, i * 101 % 360) for i in range(11)]
