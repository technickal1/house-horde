# Tools, crockery, coins, stars, the moon, lanterns, the robot, the hands and the button pictures.
from kit import *
import food
STEEL, HANDLE, WOOD, DARKW = '#c9d0de', '#6a3a20', '#d9ab72', '#a8703c'
PLATE, GLOVE, GOLD, IRON = '#f7f8ff', '#fff3dd', '#ffcf3f', '#4a4654'
steel = lambda c=STEEL: paint(c, rough=.28, metal=.25)
def front(objs, by=TILT): turn(objs, (-math.degrees(by), 0, 0))    # lean back so the camera sees it straight on

def knife():
    flat([(-.42, -1.0+.15), (.42, -.85), (.42, 1.15), (.2, 1.5), (-.1, 1.6), (-.42, 1.55)][::-1], .12, steel(), round=.04); flat([(-.42, -.8), (-.3, -.8), (-.3, 1.5), (-.42, 1.52)][::-1], .14, steel('#f3f6fd'), round=.03)
    box((.12, 0, -1.4), (.36, .3, 1.15), HANDLE, round=.13); ball((.12, -.16, -1.15), .06, GOLD); ball((.12, -.16, -1.6), .06, GOLD); box((.12, 0, -.86), (.44, .3, .14), steel('#8d93a6'), round=.05)
    front(everything()); turn(everything(), (0, 34, 0))
def brush():
    tube([(0, 0, 1.75), (0, 0, .9), (0, 0, .2)], .17, DARKW, ends=[1.15, .75, 1]); box((0, 0, 0), (.92, .3, .5), steel('#8d93a6'), round=.08)
    for i in range(7): x = -.36+i*.12; tube([(x, 0, -.15), (x*1.12, 0, -.7), (x*1.05, -.02, -1.15+abs(i-3)*.05)], .1, '#f1dcae' if i % 2 else '#e2c487', ends=[1, 1.1, .75])
    front(everything()); turn(everything(), (0, 28, 0))
def flame():
    o, y = paint('#f07a2a', glow=.25), paint('#ffd95e', glow=.4)
    melt([ball((0, 0, -.45), (.78, .5, .72), o), tube([(-.1, 0, 0), (-.28, 0, .7), (.12, 0, 1.4)], .42, o, ends=[1.4, .95, .12]), tube([(.45, 0, -.2), (.62, 0, .3), (.5, 0, .72)], .26, o, ends=[1.2, .8, .15]), tube([(-.5, 0, -.2), (-.72, 0, .12), (-.66, 0, .5)], .22, o, ends=[1.2, .8, .15])], o, .04, 4)
    melt([ball((0, -.45, -.6), (.42, .3, .42), y), tube([(0, -.45, -.4), (-.1, -.45, .1), (.06, -.42, .5)], .27, y, ends=[1.2, .75, .12])], y, .035, 4)
def cloche():
    lathe([(0, -.62), (1.25, -.62), (1.32, -.5), (1.2, -.44), (0, -.44)], paint(PLATE, rough=.3)); o = ball((0, 0, 0), (1.02, 1.02, 1.0), steel('#aeb7cb')); o = cut(o, (0, 0, 0), (0, 0, -1), STEEL); move([o], (0, 0, -.42)); ring((0, 0, -.38), 1.02, .07, steel('#eef1fa')); ball((0, 0, .7), .17, GOLD)
def plate():
    lathe([(0, -.1), (.6, -.1), (1.12, .1), (1.2, .16), (1.12, .19), (.72, .04), (0, .02)], paint(PLATE, rough=.25)); ring((0, 0, .075), .8, .025, '#aeb8dc'); turn(everything(), (42, 0, 0))
def coin():
    rod((0, 0, 0), 1, .26, paint('#f2b632', rough=.3), rot=(90, 0, 0), round=.07); ring((0, -.13, 0), .8, .07, paint('#ffe28a', rough=.25), rot=(90, 0, 0))
    flat(star_points(.52, .26), .12, paint('#ffe9a8', rough=.25), at=(0, -.15, 0), round=.04); front(everything()); turn(everything(), (0, 0, 24))
def star_points(r, q, n=5): return [((r if i % 2 == 0 else q)*math.sin(math.pi*i/n), (r if i % 2 == 0 else q)*math.cos(math.pi*i/n)) for i in range(2*n)][::-1]
def star(on=True):
    if on: flat(star_points(.92, .5), .62, paint('#ffcb30', rough=.28, glow=.08), round=.2); flat(star_points(.45, .24), .2, paint('#ffe88f', rough=.3, glow=.15), at=(0, -.32, 0), round=.08)
    else: flat(star_points(.92, .5), .3, paint('#4b4470', rough=.7), round=.12); flat(star_points(.7, .38), .3, paint('#241c45', rough=.9), at=(0, -.08, 0), round=.02) # an empty socket, not just a grey star
    front(everything())
def sparkle(): flat(star_points(1, .3, 4), .4, paint('#fff6d2', glow=.3), round=.12); flat([(x*.36+.78, z*.36+.72) for x, z in star_points(1, .3, 4)], .2, paint('#fff6d2', glow=.3), round=.05); front(everything())
def moon():
    b = ball((0, 0, 0), 1, paint('#f6f1dc', rough=.8, glow=.35), detail=5)
    for x, z, r in ((.3, .38, .24), (-.35, -.25, .18), (.1, -.5, .13), (-.3, .5, .11), (.58, -.15, .12)): at, n = touch(x, z); o = ball((0, 0, 0), (r, r, .05), paint('#cfc6a6', rough=.9, glow=.2)); o.data.transform(Matrix.Translation(at) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def lantern():
    rod((0, 0, 1.35), .05, .7, '#3d1f12'); g = paint('#ffe3ad', rough=.6, glow=.5)
    lathe([(0, -.72)]+[(.42+.55*math.sin(math.pi*t/24)+(.03 if t % 4 else -.02), -.72+1.44*t/24) for t in range(25)]+[(0, .72)], g)
    for z in (-.78, .78): rod((0, 0, z), .5, .2, HANDLE, round=.06)
    for i in range(3): tube([((i-1)*.12, 0, -.85), ((i-1)*.17, 0, -1.5)], .055, '#dcbf92')
    ball((0, 0, -.95), .13, HANDLE)
def bulb(): ball((0, 0, -.1), (.6, .6, .7), paint('#fff0c4', glow=.7)); rod((0, 0, .7), .3, .4, '#3d1f12')
def cuttingboard():
    box((0, 0, 0), (2.7, .22, 1.9), WOOD, round=.12)
    for z in (-.55, .05, .6): box((0, -.115, z), (2.3, .02, .03), DARKW, round=.005)
    rod((1.08, -.1, .7), .13, .1, HANDLE, rot=(90, 0, 0)); turn(everything(), (-48, 0, 0))
def grill(hot=True):
    box((0, 0, 0), (3.1, 2.1, .7), paint(IRON, rough=.45), round=.16); box((0, 0, .32), (2.75, 1.75, .12), '#201a22', round=.05); random.seed(3)
    for i in range(46): ball((random.uniform(-1.25, 1.25), random.uniform(-.75, .75), .36), random.uniform(.12, .2), paint('#d8622e', glow=.9) if i % 3 else paint('#3a2a2c', rough=.9), detail=2)
    for i in range(9): rod((-1.2+i*.3, 0, .56), .05, 1.9, steel('#6f6b7a'), rot=(90, 0, 0), sides=12)
    for s in (-1, 1): box((0, s*.93, .52), (2.9, .12, .14), steel('#5a5664'), round=.04)
    for s in (-1, 1): tube([(s*1.55, -.4, .1), (s*1.85, -.4, .15), (s*1.85, .4, .15), (s*1.55, .4, .1)], .08, HANDLE)
    turn(everything(), (26, 0, 0))
def saucetray():
    box((0, 0, 0), (2.6, 1.6, .16), paint('#efe6d6', rough=.4), round=.07); 
    for s in (-1, 1): box((0, s*.76, .1), (2.6, .12, .16), '#cbb994', round=.05); box((s*1.26, 0, .1), (.12, 1.6, .16), '#cbb994', round=.05)
    turn(everything(), (38, 0, 0))
def jar(level):                                          # how full it is, 0 to 5
    g = paint('#cfe6ff', rough=.08, alpha=.1, shine=.9); random.seed(7); n = [0, 9, 24, 42, 62, 84][level]; rim = paint('#eaf4ff', rough=.1)
    for i in range(n):
        z = -1.08+1.75*i/84; a = i*2.4; r = (.68 if z < .4 else .5)*(i*.37 % 1)**.5; rod((r*math.cos(a), r*math.sin(a), z), .27, .1, paint('#e89a00' if i % 3 else '#ffc21f', rough=.35, glow=.12), rot=(random.uniform(-30, 30)+25, random.uniform(-25, 25), 0), round=.03, sides=24)
    lathe([(0, -1.25), (.8, -1.25), (.98, -1.1), (1, -.9), (1, .5), (.92, .75), (.72, .92), (.72, 1.12)], g); ring((0, 0, 1.12), .75, .1, rim); ring((0, 0, -1.17), .86, .06, rim)
    for s in (-1, 1): tube([(s*x, 0, z) for x, z in ((.86, -1.17), (.98, -1.05), (1.01, -.85), (1.02, -.2), (1.01, .45), (.95, .7), (.84, .86), (.75, .96), (.74, 1.1))], .045, rim)   # the edge of the glass, all the way up
    tube([(-.62, -.72, .45), (-.68, -.74, -.1), (-.66, -.74, -.7)], .06, paint('#ffffff', glow=.5))
def bell():
    lathe([(0, -.55), (1.05, -.55), (1.05, -.38), (0, -.38)], HANDLE); o = cut(ball((0, 0, 0), .92, paint('#e9edf7', rough=.2, metal=.2)), (0, 0, 0), (0, 0, -1), STEEL); move([o], (0, 0, -.34)); rod((0, 0, .68), .1, .3, steel('#8d93a6')); ball((0, 0, .82), (.24, .24, .13), steel('#8d93a6'))
    for s in (-1, 1): 
        for k in (0, 1): tube([(s*(1.12+k*.24), 0, .15-k*.05), (s*(1.2+k*.27), 0, .45), (s*(1.1+k*.24), 0, .78+k*.05)], .055, GLOVE)
def arrows():                                            # turn it over
    p = paint('#fff0d2', rough=.4)
    for s in (0, 180):
        with new() as m:
            pts = [(.82*math.cos(math.radians(a)), 0, .82*math.sin(math.radians(a))) for a in range(30, 156, 12)]; tube(pts, .17, p); a = pts[0]; flat([(-.42, .08), (.42, .08), (0, -.5)][::-1], .34, p, at=(a[0], 0, a[2]), rot=(0, 30, 0), round=.07)
        turn(m.list, (0, s, 0))
    front(everything())
def speaker(on):
    p = paint('#fff0d2', rough=.4); flat([(-1.05, -.35), (-.6, -.35), (-.05, -.85), (-.05, .85), (-.6, .35), (-1.05, .35)], .5, p, round=.1)
    if on:
        for r in (.45, .85): tube([(.0+r*math.cos(math.radians(a)), 0, r*math.sin(math.radians(a))) for a in range(-48, 49, 12)], .1, p)
    else: tube([(.25, 0, .38), (.95, 0, -.38)], .13, p); tube([(.95, 0, .38), (.25, 0, -.38)], .13, p)
    front(everything())
def question():
    p = paint('#fff0d2', rough=.4); tube([(-.5, 0, .5), (-.42, 0, 1.02), (.1, 0, 1.18), (.58, 0, .8), (.45, 0, .35), (.02, 0, .12), (0, 0, -.32)], .22, p); ball((0, 0, -.85), .27, p); front(everything())

# ---------- hands (cream gloves) ----------
def pointer():
    p = paint(GLOVE, rough=.5); f = [ball((0, 0, -.5), (.62, .42, .6), p), tube([(-.3, 0, -.2), (-.3, 0, .5), (-.3, 0, 1.15)], .22, p)]
    for i, (x, h) in enumerate(((.05, .12), (.34, .02), (.58, -.12))): f.append(ball((x, -.12, h), (.2, .34, .3), p))
    f.append(tube([(-.55, -.1, -.6), (-.85, -.2, -.25), (-.78, -.25, .05)], .19, p)); melt(f, p, .035, 3); lathe([(.5, -1.45), (.58, -1.4), (.58, -1.05), (.5, -1.0), (0, -1.0)], '#dcbf92')
    for x in (.2, .46): tube([(x, -.47, -.1), (x, -.5, .16)], .025, '#b99a6a')
    front(everything()); turn(everything(), (0, -16, 0))
def wave():
    p = paint(GLOVE, rough=.5); f = [ball((0, 0, -.35), (.68, .32, .62), p)]
    for a, l, x in ((-24, 1.0, -.45), (-8, 1.2, -.16), (8, 1.18, .14), (24, .98, .43)): r = math.radians(a); f.append(tube([(x, 0, .0), (x+math.sin(r)*l*.5, 0, l*.5), (x+math.sin(r)*l, 0, l*.95)], .185, p))
    f.append(tube([(.45, 0, -.45), (.85, 0, -.2), (1.12, 0, .12)], .19, p)); melt(f, p, .035, 3); lathe([(.42, -1.4), (.5, -1.35), (.5, -1.0), (.42, -.95), (0, -.95)], '#dcbf92'); front(everything()); turn(everything(), (0, 14, 0))
def tick(): tube([(-.7, 0, .05), (-.2, 0, -.5)], .22, '#2b1a14'); tube([(-.2, 0, -.5), (.75, 0, .7)], .22, '#2b1a14'); front(everything())

# ---------- the helper ----------
def robot(helping=False):
    b, d, l = paint('#d7dbe6', rough=.35), paint('#7c8296', rough=.4), paint('#20263c', rough=.2); y = .0
    box((0, 0, .55), (1.5, 1.1, 1.12), b, round=.3, steps=5); box((0, -.52, .55), (1.18, .12, .72), l, round=.2 if 0 else .055)
    for s in (-1, 1): 
        ball((s*.28, -.6, .6), (.12, .05, .16), paint('#fff6d2', glow=1)); rod((s*.8, 0, .55), .2, .16, d, rot=(0, 90, 0))
    tube([(-.16, -.6, .36), (0, -.61, .29), (.16, -.6, .36)], .035, paint('#fff6d2', glow=1)); rod((0, 0, 1.25), .05, .4, d); ball((0, 0, 1.5), .15, '#fff0d2')
    if not helping: return move(everything(), (0, 0, -.72))
    box((0, 0, -.55), (1.15, .85, .85), b, round=.22, steps=4); box((0, -.42, -.5), (.6, .06, .36), d, round=.03); ball((0, 0, -.08), (.3, .3, .14), d)
    tube([(.6, 0, -.4), (1.0, -.15, -.5), (1.12, -.3, -.1)], .1, d); ball((1.12, -.32, .08), .2, b); tube([(1.1, -.36, .1), (1.08, -.38, .44)], .09, b)   # thumbs up
    tube([(-.6, 0, -.4), (-.95, -.1, -.65), (-.82, -.3, -.85)], .1, d); ball((-.8, -.32, -.88), .19, b)
def bin_(): # where burnt food goes: a small steel pail with its lid leaning on it
    z = steel('#8d93a6'); lathe([(0, -.8), (.62, -.8), (.66, -.74), (.8, .42), (.7, .42), (.56, -.6), (0, -.6)], z); ring((0, 0, .42), .78, .06, steel('#c9d0de'))
    for h in (-.45, .08): ring((0, 0, h), .69+h*.11, .035, steel('#6d7386'))
    rod((0, 0, .3), .7, .04, paint('#241c2c', rough=.95), round=0)
    with new() as m: lathe([(0, 0), (.8, 0), (.84, .05), (.5, .2), (0, .25)], steel('#aeb7cb')); ring((0, 0, .3), .14, .045, steel('#6d7386'), rot=(90, 0, 0))
    turn(m.list, (0, 62, 0)); move(m.list, (.98, .1, -.02))
