# The crew, the dog and the things on the field, built from the same shapes as Skewer Crew's (../skewer-art/kit.py).
# Facing the camera is facing -Y. A player is about 2 units tall. Colours come from home-run-crew/rules.js.
from kit import *
C = {}                                                   # CREW and INK, filled in by render.py
CREAM, WHITE, SHOE, WOOD, LEATHER = '#fff3dc', '#fffdf8', '#333c52', '#dba765', '#8a5532'

def star(n, r, inner=None, at=90):
    k = n*2 if inner else n
    return [((inner if inner and i % 2 else r)*math.cos(math.radians(at+i*360/k)), (inner if inner and i % 2 else r)*math.sin(math.radians(at+i*360/k))) for i in range(k)]
SHAPE = [star(28, .23), [(-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2)], [(-.27, -.2), (.27, -.2), (0, .28)], [(0, -.29), (.22, 0), (0, .29), (-.22, 0)], star(5, .29, .13), star(6, .25, at=0)]

def sign(outline, at, size, front, p):                  # a shape painted onto an egg: a slice of a slightly bigger egg, so it hugs the curve
    egg = ball(at, tuple(q*1.035 for q in size), p, detail=5); me = bpy.data.meshes.new('s'); n = len(outline); y0, y1 = sorted((at[1], at[1]+front*2))
    me.from_pydata([(at[0]+x, y, at[2]+z) for y in (y0, y1) for x, z in outline], [], [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)])
    c = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(c); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    m = egg.modifiers.new('b', 'BOOLEAN'); m.operation = 'INTERSECT'; m.object = c; bake(egg); bpy.data.objects.remove(c); return finish(egg, p)
def limb(a, b, c, r, p): tube([a, b, c], r, p)
def player(i, pose='idle', k=0, face=20):
    """pose: idle, run (k 0..1 through a stride), bat (k = frame 0..4), cheer, reach (glove up), ready (glove out)"""
    coat = paint(C['CREW'][i], rough=.55, shine=.35); ink = paint(C['INK'], rough=.25); cream = paint(CREAM, rough=.7, shine=.3); pale = paint(WHITE, rough=.7, shine=.3); shoe = paint(SHOE, rough=.5)
    s = math.sin(2*math.pi*k) if pose == 'run' else 0; c = math.cos(2*math.pi*k) if pose == 'run' else 0
    with new() as top:
        melt([ball((0, 0, .72), (.6, .52, .47), coat), ball((0, 0, 1.12), (.53, .47, .58), coat)], coat, .045, 8)
        logo = [(x*.95, z*.95) for x, z in SHAPE[i]]         # a big cream bib carries the player's shape, front and back
        for at, size, front in (((0, -.1, .69), (.47, .485, .385), -1), ((0, .1, .84), (.47, .47, .41), 1)): ball(at, size, cream, detail=5); sign(logo, at, size, front, ink)
        for x in (-.19, .19): ball((x, -.46, 1.19), (.074, .05, .115), ink); ball((x-.022, -.505, 1.23), (.022, .015, .026), paint('#ffffff', glow=.6))
        if pose in ('cheer', 'reach') or (pose == 'bat' and k == 4): ball((0, -.49, 1.03), (.1, .05, .07), '#6b2230')
        else: tube([(-.11, -.49, 1.07), (-.05, -.51, 1.03), (.05, -.51, 1.03), (.11, -.49, 1.07)], .024, ink)
        for x in (-.34, .34): ball((x, -.39, 1.06), (.085, .04, .055), paint('#ffb9a3', alpha=.55))
        dome = ball((0, .02, 1.36), (.555, .5, .42), pale); cut(dome, (0, 0, 1.4), (0, 0, -1), WHITE)
        ring((0, .02, 1.405), .515, .035, coat, size=(1.05, .95, 1)); ball((0, .02, 1.785), (.07, .07, .045), coat)
        ball((0, -.47, 1.455), (.4, .28, .05), coat, rot=(-9, 0, 0))
        # arms: shoulder, elbow, hand
        L, R, sh = (-.5, 0, .98), (.5, 0, .98), .11
        def arm(a, e, h): limb(a, e, h, sh, coat); ball(h, .15, pale)
        def glove(h, up=0):
            g = [ball((0, 0, .06), (.27, .12, .25), LEATHER)]+[ball((-.2+.13*n, 0, .27-.03*abs(n-1.5)), (.075, .09, .14), LEATHER) for n in range(4)]+[ball((.27, 0, .08), (.08, .09, .15), LEATHER, rot=(0, 35, 0)), ball((0, -.09, .06), (.17, .06, .16), '#b9794a')]
            turn(g, (up, 0, 0)); move(g, h)
        if pose == 'idle': arm(L, (-.68, -.08, .8), (-.62, -.24, .62)); arm(R, (.68, -.08, .8), (.62, -.24, .62))
        if pose == 'run': arm(L, (-.7, .12*s, .82), (-.56, -.42*s-.12, .86+.12*abs(s))); arm(R, (.7, -.12*s, .82), (.56, .42*s-.12, .86+.12*abs(s)))
        if pose == 'cheer': arm(L, (-.76, -.1, 1.2), (-.74, -.14, 1.62)); arm(R, (.76, -.1, 1.2), (.74, -.14, 1.62))
        if pose == 'reach': arm(L, (-.74, -.12, 1.1), (-.7, -.3, 1.36)); arm(R, (.74, -.16, 1.3), (.6, -.3, 1.74)); glove((.6, -.34, 1.8), -20)
        if pose == 'ready': arm(L, (-.7, -.2, .8), (-.46, -.52, .72)); arm(R, (.72, -.2, .82), (.56, -.56, .8)); glove((.56, -.62, .84), -35)
        if pose == 'bat':
            h, d = [((.34, -.42, 1.02), (.5, .5, 1)), ((.2, -.58, .92), (.95, -.1, .5)), ((-.02, -.66, .84), (.12, -1, .06)), ((-.34, -.52, .95), (-1, -.35, .3)), ((-.46, -.3, 1.16), (-.55, .5, .85))][k]; h, d = Vector(h), Vector(d).normalized()
            arm(L, (-.6, -.3, .86), tuple(h-d*.02)); arm(R, (.62, -.32, .9), tuple(h+d*.17)); wood = paint(WOOD, rough=.4)
            tube([tuple(h+d*q) for q in (-.14, .2, .55, .85, 1.12)], .1, wood, ends=[.5, .48, .8, 1.12, 1.1]); ball(tuple(h-d*.17), .075, wood)
    if pose == 'run': move(top.list, (0, 0, .07*abs(c))); turn(top.list, (11, 0, 6*s), (0, 0, .5))
    if pose == 'bat': turn(top.list, (0, 0, (-14, -4, 8, 20, 24)[k]))
    for side, q in ((-1, s), (1, -s)):                   # feet: forward is -Y
        if pose == 'run': f = (side*.24, -.5*q-.02, .1+.3*max(0, c*side)); kn = (side*.26, -.28*q-.1, .34)
        elif pose == 'bat': f = (side*.42, -.06+.05*side, .1); kn = (side*.34, -.08, .3)
        elif pose == 'ready': f = (side*.38, -.08, .1); kn = (side*.32, -.12, .3)
        else: f = (side*.25, -.08, .1); kn = (side*.25, -.03, .3)
        limb((side*.22, 0, .48), kn, (f[0], f[1]+.05, f[2]+.06), .13, coat); ball((f[0], f[1]-.05, f[2]), (.17, .25, .11), shoe)
    turn(everything(), (0, 0, face))

def dog(k=None, has_ball=False):                         # a fluffy white dog, seen from its right side
    w = paint('#fffaf0', rough=.9, shine=.15); ink = paint(C['INK'], rough=.2); s = math.sin(2*math.pi*(k or 0)); c = math.cos(2*math.pi*(k or 0)); up = 0 if k is None else .08*abs(c)
    body = [ball((0, 0, .72), (.6, .36, .38), w), ball((.36, 0, .82), (.38, .36, .4), w), ball((-.42, 0, .74), (.32, .33, .34), w)]; random.seed(4)
    for _ in range(26): a, b = random.uniform(-.6, .62), random.uniform(0, 6.28); body.append(ball((a, .27*math.cos(b), .73+.28*math.sin(b)), random.uniform(.1, .17), w, detail=2))
    body += [ball((.72, 0, 1.18), (.33, .3, .3), w), ball((.66, 0, 1.02), (.34, .33, .3), w), ball((1.02, 0, 1.09), (.2, .15, .14), w)]
    for y in (-.17, .17): body.append(rod((.66, y, 1.52), .13, .32, w, top=.03, rot=(y*50, -8, 0), round=.02, sides=16))
    body += [ball((-.72+.0, 0, 1.0), (.17, .16, .2), w), ball((-.68, 0, 1.2), (.2, .17, .2), w), ball((-.5, 0, 1.28), (.19, .16, .17), w), ball((-.34, 0, 1.2), (.14, .14, .13), w)]
    melt(body, w, .035, 5)
    for y in (-.13, .13): q = ball((.93, y*1.15, 1.24), (.045, .045, .06), ink)
    ball((1.2, 0, 1.15), (.075, .09, .06), ink); ring((.52, 0, .98), .31, .045, '#4a5a86', rot=(0, 62, 0))
    if has_ball: baseball((1.16, -.05, .94), .19)
    else: ball((1.08, 0, .98), (.07, .06, .07), '#e58c8c')
    move(everything(), (0, 0, up))
    for x, y, q in ((.38, -.17, s), (.42, .17, -s), (-.42, -.17, -s), (-.38, .17, s)): tube([(x, y, .6+up), (x+.12*q, y, .36), (x+.34*q, y, .1+.12*max(0, c*(1 if q == s else -1)) if k is not None else .1)], .105, w)
    turn(everything(), (0, 0, -24))

def baseball(at=(0, 0, 0), r=1):
    ball(at, r, paint('#ffffff', rough=.6, shine=.3)); seam = paint('#8b8f9c', rough=.8); o = Vector(at)
    for s in (-1, 1):
        line = [(s*(.98-.42*math.cos(t)), t) for t in [q*.2 for q in range(-6, 7)]]
        pts = []
        for x, t in line: z = math.sin(t)*.92; x = min(.95, abs(x)-.02)*s; y = -math.sqrt(max(0, 1-min(.999, x*x+z*z))); pts.append(tuple(o+Vector((x, y, z)).normalized()*r))
        tube(pts, .022*r, seam)
        for a, b in zip(pts[1:-1:1], pts[2:]):
            m = (Vector(a)+Vector(b))/2-o; d = Vector((s*.085*r, 0, .05*r)); tube([tuple(o+(m-d).normalized()*r), tuple(o+(m+d).normalized()*r)], .016*r, seam)

def machine():                                           # the pitching machine: it lobs, it smiles
    tin, dark = paint('#8b93a8', rough=.4, metal=.2), paint('#4b5470', rough=.5)
    for x in (-.55, .55): tube([(x*.5, 0, .9), (x, -.35, .06)], .07, dark); tube([(x*.5, 0, .9), (x, .4, .06)], .07, dark); ball((x, -.35, .06), .1, dark)
    box((0, 0, 1.15), (1.15, .75, .85), tin, round=.2, steps=5); rod((0, -.42, 1.0), .24, .3, dark, rot=(90, 0, 0), round=.04); rod((0, -.56, 1.0), .16, .06, '#232b3f', rot=(90, 0, 0), round=.01)
    for x in (-.25, .25): ball((x, -.37, 1.4), (.1, .06, .12), '#ffffff'); ball((x, -.42, 1.4), (.05, .04, .07), C['INK'])
    for x in (-.68, .68): rod((x, 0, 1.15), .33, .16, dark, rot=(0, 90, 0), round=.05); rod((x*1.13, 0, 1.15), .13, .06, tin, rot=(0, 90, 0), round=.02)
    rod((0, .05, 1.72), .18, .4, tin, top=.42, round=.03)
    for x, y in ((-.15, 0), (.16, .05), (0, -.12)): ball((x, y, 1.96), .17, '#ffffff')

def logo_ball(): baseball((0, 0, 0), 1)
