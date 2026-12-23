# The stall around the food: the street behind, the counter, the roof edge and posts, the work surfaces in the station panel, and the name.
from kit import *
import os
from things import front, HANDLE, WOOD, DARKW, IRON, steel
def street():                                            # a row of closed little stalls far away, quiet colours, warm windows
    random.seed(11); hill = [paint('#2c2458', rough=1), paint('#241c4a', rough=1)]
    for x, r, h, m in ((-5.5, 3.6, 1.0, 0), (0, 4.5, .5, 0), (5.2, 3.8, 1.2, 0), (-2.6, 4, .5, 1), (3, 4, .4, 1), (7, 3, .6, 1), (-7, 3, .4, 1)): ball((x, 9-m*2, 0), (r, 1, h), hill[m], detail=5)
    cloth, wall = ['#57406f', '#4b4674', '#5e4a63', '#454a6e'], ['#4a3350', '#3f3154', '#50384c']
    for i in range(9):
        x = -6.6+i*1.65; w = random.uniform(1.15, 1.4); h = random.uniform(1.25, 1.75); y = 3+(i % 2)*.9; k = paint(cloth[i % 4], rough=.95)
        box((x, y, h/2), (w, .9, h), paint(wall[i % 3], rough=1), round=.05); box((x, y-.46, h*.56), (w*.74, .05, h*.36), paint('#ffd68a', glow=.7), round=.02); box((x, y-.55, h*.34), (w*.98, .35, .09), '#6d4a45', round=.03)
        for s in (-.2, .18): box((x+s*w, y-.5, h*.56), (.05, .05, h*.36), '#5a3d4a', round=.01)
        if i % 3 == 0: o = rod((x, y, h+.32), w*.86, .75, k, top=.1, sides=4, round=.04, rot=(0, 0, 45)); o.data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Diagonal((1, .8, 1, 1)) @ Matrix.Translation((-x, -y, 0)))
        elif i % 3 == 1: box((x, y-.12, h+.1), (w*1.25, 1.2, .16), k, rot=(16, 0, 0), round=.06)
        else: o = rod((x, y, h), .55, w*1.2, k, rot=(0, 90, 0), round=.05); 
        ball((x+w*.42, y-.75, h*.86), (.11, .11, .13), paint('#ffe3ad', glow=.9))
    for x in (-4.9, 1.65, 6.0): rod((x, 4.6, .8), .09, 1.6, '#3a2a40'); [ball((x+a, 4.6, 1.75+b), c, '#3b4a55') for a, b, c in ((0, .1, .55), (-.4, -.15, .4), (.42, -.1, .42))]
    box((0, 3, -.6), (16, 8, 1.2), paint('#33264c', rough=1), round=.01)
def counter():                                           # seen flat, like a table tipped towards you: worktop, the belt, the front
    H = 4.24; at = lambda t: H/2-H*t                     # t = how far down, 0 to 1
    box((0, .3, at(.27)), (14.6, .4, H*.56), DARKW, round=.02); random.seed(5)
    for i in range(4): box((0, 0, at(.075+i*.135)), (14.6, .24, H*.13), ['#c48a58', '#bb8150', '#c08654', '#b67c4c'][i], round=.035)
    for i in range(9): box((random.uniform(-6.5, 6.5), -.125, at(.075+(i % 4)*.135)+random.uniform(-.1, .1)), (random.uniform(.5, 1.4), .01, .025), '#a06c40', round=.004)
    box((0, -.02, at(.012)), (14.6, .4, .1), '#e0ab70', round=.04); box((0, .2, at(.66)), (14.6, .3, H*.23), '#241a2e', round=.02)
    for i in range(48): rod((-7.05+i*.3, .02, at(.66)), .125, H*.185, paint('#5b4a66', rough=.5), round=.03, sides=16)
    for t in (.55, .772): box((0, -.12, at(t)), (14.6, .3, .13), HANDLE, round=.045)
    for i in range(15): box((-7+i*1.0, .05, at(.9)), (.97, .24, H*.225), ['#7f4a2e', '#77442a'][i % 2], round=.05)
    front(everything())
def roof():                                              # the wooden beam with a row of round tile ends hanging over it
    box((0, 0, -.14), (14.6, .3, .5), '#8a4f2c', round=.05); box((0, -.02, .3), (14.6, .5, .3), '#6d3b22', round=.06)
    for i in range(37): rod((-7.02+i*.39, -.28, .22), .19, .2, ['#7b7594', '#6b6585'][i % 2], rot=(90, 0, 0), round=.05); ball((-7.02+i*.39, -.4, .22), .06, '#a39dbb', detail=2)
    front(everything())
def post(): rod((0, 0, 0), .24, 7.4, '#8a4f2c', round=.02); [ring((0, 0, z), .24, .05, '#5b3019') for z in (-2.6, -2.45, 2.6, 2.45)]
def slab(w, h, c, edge=None, rim=.16, deep=.2):
    box((0, .1, 0), (w, .3, h), edge or c, round=.16, steps=4)
    if edge: box((0, -.0, 0), (w-rim*2, .2, h-rim*2), c, round=.1, steps=3)
def board():
    box((0, .1, 0), (4.7, .34, 3.26), '#8a5a34', round=.2, steps=5)
    for i, c in enumerate(('#ecd2a4', '#e6c997', '#edd5a9', '#e5c794')): box((0, -.04, 1.125-i*.75), (4.42, .18, .74), c, round=.03)
    front(everything())
def tray():
    box((0, .1, 0), (4.7, .3, 3.26), '#a9afc0', round=.22, steps=5); 
    for z in (1.5, -1.5): box((0, -.1, z), (4.66, .22, .2), '#c3c8d6', round=.09)
    for x in (2.22, -2.22): box((x, -.1, 0), (.2, .22, 3.2), '#c3c8d6', round=.09)
    box((0, -.03, 0), (4.3, .1, 2.86), '#efe6d6', round=.05); front(everything())
def dish():                                              # a serving plate, tall enough for three skewers
    p = paint('#f7f8ff', rough=.3); box((0, .1, 0), (2.9, .24, 3.26), p, round=.12, steps=5); box((0, -.06, 0), (2.66, .16, 3.02), '#d9def0', round=.08, steps=4); box((0, -.1, 0), (2.5, .16, 2.86), p, round=.08, steps=4); front(everything())
def coals():
    box((0, .7, 0), (4.4, .2, 4.4), '#1b151d', round=.01); random.seed(8)
    for i in range(150): r = random.uniform(.17, .3); ball((random.uniform(-2.1, 2.1), .45+random.uniform(-.1, .1), random.uniform(-2.1, 2.1)), (r, r*.8, r*.85), paint('#a83c22', glow=.45) if i % 4 == 0 else paint('#5b2a28', glow=.1) if i % 4 < 3 else paint('#2f2329', rough=.9), detail=2)
    for i in range(10): rod((-2+i*.44, -.15, 0), .075, 4.6, steel('#57525f'), sides=16)
    for z in (1.5, -1.5): rod((0, .02, z), .06, 4.6, steel('#4a4553'), rot=(0, 90, 0), sides=16)
    front(everything())
def stick():
    rod((0, 0, 0), .07, 9.2, '#f0cf98', rot=(0, 90, 0), round=.02, sides=16); rod((4.7, 0, 0), .07, .3, '#e2bb7c', rot=(0, 90, 0), top=.01, round=0, sides=16); ball((-4.6, 0, 0), .11, '#e2bb7c')
def short_stick():
    rod((-.05, 0, 0), .055, 1.55, '#f0cf98', rot=(0, 90, 0), round=.02, sides=16); rod((.8, 0, 0), .055, .16, '#e2bb7c', rot=(0, 90, 0), top=.01, round=0, sides=16)
def logo():                                              # wooden letter blocks threaded on two skewers
    font = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../fonts/grandstander.woff2'))
    def word(text, x0, z, off):
        rod((x0+(len(text)-1)*.83, 0, z), .1, len(text)*1.66+.9, '#f0cf98', rot=(0, 90, 0), round=.02, sides=20); rod((x0+(len(text)-1)*.83+(len(text)*1.66+.9)/2+.14, 0, z), .1, .3, '#e2bb7c', rot=(0, 90, 0), top=.01, round=0)
        for i, ch in enumerate(text):
            x, dz, lean = x0+i*1.66, .06*(-1)**i, 4*(-1)**i
            with new() as m:
                box((0, 0, 0), (1.52, .7, 1.6), ['#fff0d2', '#d9ab72'][(i+off) % 2], round=.3, steps=6)
                c = bpy.data.curves.new('g', 'FONT'); c.body = ch; c.font = font; c.size = 1.75; c.align_x = 'CENTER'; c.extrude = .05; c.bevel_depth = .05; c.bevel_resolution = 2; o = bpy.data.objects.new('g', c); bpy.context.collection.objects.link(o); only(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
                xs, ys = [v.co.x for v in o.data.vertices], [v.co.y for v in o.data.vertices]; o.data.transform(Matrix.Translation((0, -.37, 0)) @ Matrix.Rotation(math.pi/2, 4, 'X') @ Matrix.Translation((-(min(xs)+max(xs))/2, -(min(ys)+max(ys))/2, 0))); melt([o], '#2b1a14', .02, 3)
            turn(m.list, (0, lean, 0)); move(m.list, (x, 0, z+dz))
    word('SKEWER', -4.15, 1.12, 0); word('CREW', -1.7, -1.12, 1); front(everything())
