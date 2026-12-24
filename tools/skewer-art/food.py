# The three foods in every state, and the sauces. 1 unit here is 40 of the page's food units (art.js), so four pieces fit a stick 6 units long.
from kit import *
C = {}                                                   # FOOD, SAUCE, INK: filled in by render.py from skewer-crew/art.js
# The lamps shift a colour a little. This is what each one looked like when it was painted plainly, so mixed() can lean the other way and
# the picture comes out in the colour that is written down (pack.py measures it, tools/colorblind.mjs checks it).
CAME_OUT = {'chicken': '#e19b7d', 'corn': '#ffd757', 'mushroom': '#936d5f', 'sweet': '#c36c37', 'spicy': '#9d373e'}
def mixed(name):
    want = {**C['FOOD'], **C['SAUCE']}[name]
    if name not in CAME_OUT: return want
    a, b = lin(want), lin(CAME_OUT[name]); f = lambda v: 12.92*v if v <= .0031308 else 1.055*v**(1/2.4)-.055
    return '#%02x%02x%02x' % tuple(int(255*min(1, f(min(1, x*x/max(y, 1e-4))))+.5) for x, y in list(zip(a, b))[:3])
STICK, BONE = '#f0cf98', '#fff6e2'
INSIDE = {'chicken': '#ffd9c2', 'corn': '#fff6cf', 'mushroom': '#fff1d8'}
LEAF, STALK = '#4f8a34', '#7cae4a'
BARS = {0: None, 1: [(24, .36, .1, .13)], 2: [(24, .46, .1, .13), (-32, .46, .085, .02)]}  # one side grilled = stripes, both sides = a lattice

def stick(length, at=0, point=True):
    rod((at, 0, 0), .055, length, STICK, rot=(0, 90, 0), round=.02, sides=16)

def kernels(x0, x1, r, colour, rows=13, size=None, shape=lambda t: 1):
    n = max(1, round((x1-x0)/(size or .23))); step = (x1-x0)/n; out = []
    first = box((0, 0, 0), (step*.98, 2*math.pi*r/rows*.98, .2), colour, round=.075)
    for i in range(n):
        x = x0+step*(i+.5); k = shape((x-x0)/(x1-x0))
        for j in range(rows):
            a = 2*math.pi*(j+(i % 2)*.0)/rows; o = copy(first); o.data.transform(Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, 0, r*k-.05)) @ Matrix.Diagonal((1, k, 1, 1))); out.append(o)
    bpy.data.objects.remove(first); return out

# ---------- one piece on the stick ----------
def piece(kind, grilled=0, sauce=None):
    p = paint(mixed(kind), rough=.42, bars=BARS[grilled])
    if kind == 'chicken':                                # a little drumette: plump, with its bone sticking out below
        body = melt([ball((-.02, 0, .1), (.47, .4, .43), p, rot=(0, 12, 0)), ball((.12, 0, -.2), (.27, .25, .3), p)], p, .03, 5)
        bone = rod((.235, -.02, -.5), .1, .34, BONE, rot=(0, -22, 0), round=.03); ball((.2, -.03, -.68), .115, BONE); ball((.38, -.03, -.62), .115, BONE); move(everything(), (-.02, 0, .13), .92); body = everything()[0]
    elif kind == 'corn':                                 # a short wheel of cob: rows of kernels, pale at the cut ends
        with new() as m:
            rod((0, 0, 0), .4, .8, INSIDE['corn'], rot=(0, 90, 0), round=.04); ks = kernels(-.43, .43, .44, p, rows=12, size=.29); body = join(ks); ring((.4, 0, 0), .2, .03, '#e8c878', rot=(0, 90, 0))
        turn(m.list, (0, 0, -24))
    else:                                                # a button mushroom
        rod((0, 0, -.32), .2, .5, BONE, top=.17, round=.07)
        cap = ball((0, 0, 0), (.53, .47, .5), p); cap = cut(cap, (0, 0, -.08), (0, 0, -1), INSIDE['mushroom']); move([cap], (0, 0, .02)); body = melt([cap], p, .03, 5)
    if sauce: SAUCE[sauce](body)

def honey(body):                                         # runs down in fat drips
    p = paint(mixed('sweet'), rough=.16, shine=.3); top = copy(body); lo, hi = [min(v.co.z for v in top.data.vertices), max(v.co.z for v in top.data.vertices)]
    mid = lo+(hi-lo)*.6; bits = []
    for x, z, r in ((-.36, mid-.16, .085), (-.12, mid-.44, .105), (.12, mid-.2, .085), (.33, mid-.36, .095)):
        a, b = body_touch(body, x, mid+.12), body_touch(body, x*.98, max(z, lo+.12)); bits += [('t', a, b, r)]
    m = Matrix.Translation((0, -.01, .02)) @ Matrix.Diagonal((1.09, 1.12, 1.07, 1)); top.data.transform(m); cut(top, (0, 0, mid), (0, 0, -1), p)
    made = [top]
    for _, a, b, r in bits:
        with new() as q: tube([a+Vector((0, -.0, 0)), (a+b)/2+Vector((0, -.04, 0)), b+Vector((0, -.02, 0))], r, p, ends=[1.25, .8, 1.15])
        made += q.list
    melt(made, p, .024, 4)
def chilli(body):                                        # one thick zigzag of sauce over a pale one, so the line shows on dark food too
    xs = [-.4, -.27, -.13, .01, .15, .28, .38]; pts = [(x, .3 if i % 2 else -.11) for i, x in enumerate(xs)]
    for r, c, out in ((.085, '#ffe6cf', 0), (.058, paint(mixed('spicy'), rough=.2, shine=.12), -.055)):
        line = []
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            for k in range(7): t = k/7; line.append((x0+(x1-x0)*t, z0+(z1-z0)*t))
        line.append(pts[-1]); at = [body_touch(body, x, z)+Vector((0, out, 0)) for x, z in line]
        tube(at, r, c)
def body_touch(body, x, z):                              # like touch(), but only against the food, not the sauce already on it
    for k in (1, .94, .88, .8, .7):
        hit, at, *_ = body.ray_cast(Vector((x*k, -20, z*k+.03)), Vector((0, 1, 0)))
        if hit: return at
    return Vector((x, 0, z))
def salt(body):                                          # big square grains
    random.seed(4)
    for x, z in ((-.3, .2), (-.08, .36), (.17, .3), (.33, .1), (-.16, .06), (.08, .05), (-.33, -.1), (.02, -.2), (.25, -.15)):
        at = body_touch(body, x, z); r = random.uniform(-25, 25); box(at+Vector((0, -.03, 0)), (.165, .165, .165), paint('#8c8494'), rot=(0, r, 8), round=.02); box(at+Vector((0, -.07, 0)), (.125, .125, .125), paint(C['SAUCE']['plain'], glow=.25), rot=(0, r, 8), round=.02)
SAUCE = {'sweet': honey, 'spicy': chilli, 'plain': salt}

# ---------- the whole one on the board, before and after the knife ----------
CUTS = (-1.05, .05, 1.15)                                # where the three cuts go (x), the same as CUT_X in art.js
def m_now(m): return [o for o in bpy.context.scene.objects if o.name not in m.was and o.type == 'MESH']
def whole(kind, cuts=(0, 0, 0)):
    c = paint(mixed(kind), rough=.42); inside = INSIDE[kind]
    with new() as m:
        if kind == 'chicken':
            melt([ball((-.95, 0, 0), (1.15, .66, .68), c), ball((-.1, 0, -.02), (1.1, .54, .55), c), ball((.8, 0, -.04), (.8, .33, .34), c)], c, .05, 8)
            rod((1.75, 0, -.05), .16, 1.2, BONE, rot=(0, 90, 0), round=.05); ball((2.38, 0, .11), .2, BONE); ball((2.38, 0, -.2), .2, BONE)
        elif kind == 'corn':
            prof = lambda t: (1-max(0, abs(t-.45)-.3)**2*2.4); rod((-.1, 0, 0), .5, 4.1, inside, rot=(0, 90, 0), round=.2)
            kernels(-2.2, 2.25, .57, c, rows=13, size=.29, shape=prof); ball((2.2, 0, 0), (.24, .4, .4), c)
            for a, l in ((0, 1.7), (72, 1.5), (144, 1.6), (216, 1.6), (288, 1.5)):
                o = ball((0, 0, 0), (l/2, .07, .36), LEAF if a % 144 else STALK); o.data.transform(Matrix.Translation((-2.35, 0, 0)) @ Matrix.Rotation(math.radians(a), 4, 'X') @ Matrix.Translation((l*.22, 0, .5)) @ Matrix.Rotation(math.radians(-13), 4, 'Y'))
            rod((-2.75, 0, 0), .16, .5, STALK, rot=(0, 90, 0))
        else:
            cap = ball((0, 0, 0), (2.55, .95, 1.08), c); cap = cut(cap, (0, 0, -.12), (0, 0, -1), inside); move([cap], (.05, 0, -.28)); melt([cap], c, .05, 6)   # a wide one, sitting upright on the board
            ball((.05, 0, -.36), (2.2, .85, .14), inside); rod((.05, 0, -.72), .5, .8, BONE, top=.42, round=.12); move(m_now(m), (0, 0, .2))
    parts = m.list; edges = [-9]+[x for x, on in zip(CUTS, cuts) if on]+[9]; n = len(edges)-1
    if n > 1:                                            # each run between two cuts is its own piece, moved a little apart
        for o in parts:
            colour = inside if o.data.materials[0].name != as_paint(BONE).name else BONE
            for i in range(n):
                q = copy(o); xs = [v.co.x for v in q.data.vertices]
                if max(xs) <= edges[i] or min(xs) >= edges[i+1]: bpy.data.objects.remove(q); continue
                if min(xs) < edges[i]: cut(q, (edges[i], 0, 0), (-1, 0, 0), colour)
                if max(xs) > edges[i+1]: cut(q, (edges[i+1], 0, 0), (1, 0, 0), colour)
                if not q.data.vertices: bpy.data.objects.remove(q); continue
                gaps = sum(cuts[k]*(1 if CUTS[k] < edges[i]+.01 else -1) for k in range(3)); q.data.transform(Matrix.Translation((gaps*.14, 0, 0)))
            bpy.data.objects.remove(o)
    turn(everything(), (0, 0, -16))

# ---------- the same food as a small picture ----------
def raw(kind):
    if kind == 'mushroom':                               # upright and round, with pale spots
        piece(kind); p = everything()[0]
        for x, z, q in ((-.24, .22, .075), (.06, .34, .09), (.27, .14, .065), (-.02, .1, .06)): ball(body_touch(p, x, z), (q, .03, q), '#c6a18c')
        return move(everything(), (0, 0, .12), 1.75)
    whole(kind); turn(everything(), (0, 0, 16)); a = everything()
    if kind == 'chicken': turn(a, (0, 130, 0)); move(a, (.05, 0, 0), .6)   # the meat up, the bone down
    if kind == 'corn':
        turn(a, (0, -90+18, 0)); move(a, (-.02, 0, .1), .46)

# ---------- what the sauces come in ----------
def honey_pot():
    pot = paint('#f6dfae', rough=.35); h = paint(mixed('sweet'), rough=.16, shine=.3)
    lathe([(0, -.75), (.5, -.75), (.72, -.45), (.76, -.05), (.62, .3), (.56, .36), (.62, .42), (.62, .5), (.5, .5), (.48, .3), (0, .3)], pot); lathe([(0, .43), (.5, .43), (.5, .3), (0, .3)], h)
    made = []
    for x, z, r in ((-.28, -.12, .12), (.02, -.42, .14), (.3, .02, .11)):
        with new() as q: tube([touch(x, .47)[0], touch(x, .2, -.03)[0], touch(x, z, -.02)[0]], r, h, ends=[1.1, .8, 1.15])
        made += q.list
    with new() as q: ring((0, 0, .47), .56, .09, h)
    melt(made+q.list, h, .025, 3); tube([(.05, 0, .4), (.42, 0, 1.0)], .06, '#a8703c')
    for k in range(4): ring((.36+k*.075, 0, .9+k*.12), .12-abs(k-1.5)*.02, .06, '#c98d52', rot=(0, 32, 0))
def chilli_pepper():
    r = paint(mixed('spicy'), rough=.2, shine=.12); body = [tube([(.42, 0, .55), (.5, 0, .1), (.15, 0, -.45), (-.38, 0, -.72), (-.8, 0, -.72)], .3, r, ends=[1.05, 1.1, .85, .5, .1])]; melt(everything(), r, .03, 4)
    ball((.41, 0, .63), (.3, .3, .16), LEAF, rot=(0, 10, 0)); tube([(.4, 0, .65), (.42, 0, .9), (.62, 0, 1.02)], .075, LEAF, ends=[1.2, .9, 1.1])
def salt_shaker():
    lathe([(0, -.8), (.52, -.8), (.55, -.72), (.42, .3), (.42, .34), (0, .34)], paint('#f4f6fb', rough=.25)); lathe([(.47, .28), (.47, .44), (.42, .62), (.25, .76), (0, .8), (0, .28)], paint('#8d93a6', rough=.3, metal=.3))
    for x, z in ((-.16, .6), (.02, .62), (.19, .6), (-.07, .7), (.11, .7)): ball(touch(x, z)[0], (.04, .03, .04), C['INK'])
    flat([(-.2, -.2), (.2, -.2), (.2, .06), (-.2, .06)], .06, '#8d93a6', at=(0, -.5, -.2), round=.02)

# ---------- left on the grill too long ----------
CHAR, ASH = '#625a68', '#ddd6dc'
def burnt(kind):                                         # shrunken, lumpy and black, with pale cracks and curled bits sticking up: no kind of cooked food has that edge
    piece(kind); p = paint(CHAR, rough=.95, shine=.1); random.seed({'chicken': 3, 'corn': 5, 'mushroom': 8}[kind]); objs = everything()
    o = melt(objs, p, .045, 1); move([o], (0, 0, -.03), .88)
    for v in o.data.vertices:                            # crusty: every spot is pushed in or out a little
        q = v.co; k = math.sin(q.x*17+1)*math.sin(q.z*15+q.y*9)*.035; v.co = q+q.normalized()*k
    for x, z, a, l in ((-.36, .3, -34, .3), (-.1, .42, -8, .36), (.16, .4, 14, .3), (.37, .24, 42, .28)): # curls along the top
        r = math.radians(a); at = body_touch(o, x*.8, z*.62); tube([at+Vector((0, .1, -.06)), at+Vector((math.sin(r)*l*.6, .08, math.cos(r)*l*.6)), at+Vector((math.sin(r)*l+.07, .08, math.cos(r)*l*.9))], .055, p, ends=[1.3, .9, .3])
    for line in ([(-.3, .2), (-.17, .08), (-.24, -.06), (-.1, -.16)], [(.02, .3), (.1, .14), (.02, .02), (.14, -.12)], [(.3, .16), (.24, .03), (.33, -.06)]): # ash in the cracks
        tube([body_touch(o, x, z)+Vector((0, .008, 0)) for x, z in line], .03, paint(ASH, rough=.95, shine=.1), ends=[.5]+[1.1]*(len(line)-2)+[.5])
def smoke():                                             # one curl of dark smoke
    p = paint('#8b8392', rough=1, shine=0, glow=.12)
    melt([ball((.05, 0, -.62), (.2, .17, .2), p), ball((-.16, 0, -.3), (.3, .24, .28), p), ball((.16, 0, .02), (.36, .28, .32), p), ball((-.1, 0, .4), (.3, .24, .28), p), ball((.18, 0, .7), (.2, .17, .18), p), tube([(.05, 0, -.62), (-.14, 0, -.3), (.14, 0, .02), (-.08, 0, .4), (.18, 0, .7)], .24, p, ends=[.7, 1, 1.15, 1, .6])], p, .03, 45)
