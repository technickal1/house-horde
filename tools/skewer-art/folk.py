# The customers: eight animals from one mould. Everyone shares the body, the eyes, the paws and the faces; ears, noses and hats tell them apart.
# Coats are quiet greys and browns on purpose: a bright coat would look as if it meant something.
from kit import *
EYE, MOUTH, TONGUE, CHEEK = '#1c1420', '#5a2230', '#e58c8c', '#e8a596'
FOLK = {                                                 # fur, muzzle and tummy, coat
    'bunny': ('#efe6de', '#fffaf2', '#7d7690'), 'bear': ('#a97c5a', '#e9cfae', '#6b6478'), 'cat': ('#8f95a6', '#e9ebf2', '#8a7a6c'), 'frog': ('#8fb573', '#dfe8bd', '#75696f'),
    'hedgehog': ('#e3c39c', '#f7e6cb', '#6f7a78'), 'penguin': ('#454b66', '#f7f5ef', '#8b8078'), 'mouse': ('#c3b4bb', '#f3e9ea', '#6c6a7d'), 'sheep': ('#8b7b7a', '#cdbdb3', '#837b8f'),
}
def who(kind, mood=2, pose='rest'):                      # mood: 2 big smile, 1 small smile, 0 flat   pose: rest, wave, shrug
    fur, pale, coat = [paint(c, rough=.7, shine=.3) for c in FOLK[kind]]; Z = .95
    ball((0, .05, -.6), (.78, .5, 1.12), coat); ring((0, -.02, .36), .4, .11, pale, size=(1, .9, 1))
    head = [ball((0, 0, Z), (.8, .64, .7), fur)]
    if kind in ('bear', 'bunny', 'cat', 'mouse', 'hedgehog'): head.append(ball((0, -.3, Z-.24), (.46, .42, .34), pale))
    if kind == 'penguin': head += [ball((-.26, -.2, Z+.02), (.38, .47, .46), pale), ball((.26, -.2, Z+.02), (.38, .47, .46), pale), ball((0, -.22, Z-.22), (.5, .47, .38), pale)]
    if kind == 'frog': head[0].data.transform(Matrix.Translation((0, 0, Z)) @ Matrix.Diagonal((1.14, 1, .9, 1)) @ Matrix.Translation((0, 0, -Z))); head.append(ball((0, -.12, Z-.28), (.72, .56, .36), pale))
    if kind == 'sheep': head[0].data.transform(Matrix.Translation((0, -.1, Z)) @ Matrix.Diagonal((.82, 1, .96, 1)) @ Matrix.Translation((0, 0, -Z))); head.append(ball((0, -.36, Z-.24), (.44, .4, .32), pale))
    EARS[kind](fur, pale, Z)
    # the face: big, simple and the same on everyone, so the three smiles are easy to compare
    ink = paint(EYE, rough=.15); eyes = .36 if kind != 'frog' else .42; ez = Z+.12 if kind != 'frog' else Z+.62
    for s in (-1, 1):
        if mood == 2:                                    # eyes closed with joy
            a = [touch(s*eyes+dx, ez+dz, -.01)[0] for dx, dz in ((-.15, -.05), (-.09, .07), (0, .11), (.09, .07), (.15, -.05))]; tube(a, .05, ink)
        else:
            q, _ = touch(s*eyes, ez); ball(q, (.125, .07, .155), ink); ball(q+Vector((-.035, -.07, .055)), (.045, .02, .045), paint('#ffffff', glow=.6))
            if mood == 0 and kind != 'frog': tube([touch(s*(eyes-.11), ez+.27, -.02)[0], touch(s*(eyes+.12), ez+.22, -.02)[0]], .032, ink)   # a patient, slightly raised brow, never a frown
        if mood and kind != 'penguin': q, n = touch(s*.55, Z-.14); o = ball((0, 0, 0), (.13, .09, .025), CHEEK); o.data.transform(Matrix.Translation(q) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    if kind == 'penguin':
        b = paint('#d99a3c'); o = ball((0, -.66, Z-.02), (.17, .22, .1), b)
    elif kind == 'frog':
        for s in (-1, 1): ball(touch(s*.09, Z+.1)[0], .03, ink)
    else: ball(touch(0, Z-.05)[0], (.12, .09, .085), paint('#3a2630', rough=.2) if kind != 'bunny' else '#d98a92')
    mz = Z-.3
    if mood == 2:                                        # a wide open laugh
        top = [(x*.34, mz+.09) for x in (-1, -.5, 0, .5, 1)]; pts = top+[(.34*math.cos(a), mz+.09-.34*math.sin(a)) for a in (.5, .9, 1.3, 1.57, 1.85, 2.25, 2.65)]; shade(pts, MOUTH, .0, .035); shade([(.17*math.cos(a), mz-.13+.09*math.sin(a)) for a in [k*math.pi/6 for k in range(12)]], TONGUE, -.045, .02)
        box(touch(0, mz+.05, -.06)[0], (.36, .05, .07), '#ffffff', round=.02)
    elif mood == 1: tube([touch(x, mz+dz, -.01)[0] for x, dz in ((-.3, .1), (-.18, -.05), (0, -.11), (.18, -.05), (.3, .1))], .05, ink)
    else: tube([touch(x, mz-.02, -.01)[0] for x in (-.2, 0, .2)], .045, ink)
    # paws
    paw = pale if kind in ('hedgehog', 'penguin') else fur
    if kind == 'penguin': paw = fur
    if pose == 'rest':
        for s in (-1, 1): tube([(s*.6, -.05, .1), (s*.66, -.35, -.25), (s*.45, -.62, -.28)], .16, coat); ball((s*.42, -.68, -.25), (.2, .17, .17), paw)
    if pose == 'wave':
        tube([(-.6, -.05, .1), (-.66, -.35, -.25), (-.45, -.62, -.28)], .16, coat); ball((-.42, -.68, -.25), (.2, .17, .17), paw)
        tube([(.55, -.1, .05), (.95, -.25, .1), (1.04, -.32, .5)], .17, coat); open_paw(1.08, .84, paw, pale, 12)
    if pose == 'shrug':
        for s in (-1, 1): tube([(s*.55, -.1, .05), (s*.92, -.3, -.2), (s*1.04, -.4, .1)], .17, coat); open_paw(s*1.1, .32, paw, pale, s*38)
    if pose == 'shrug': turn([o for o in everything() if max(v.co.z for v in o.data.vertices) > 1.0 or min(v.co.z for v in o.data.vertices) > .42 and max(abs(v.co.x) for v in o.data.vertices) < .95], (0, 9, 0), (0, 0, .4))
def shade(pts, colour, back, thick):                     # a patch lying on the face
    at = [touch(x, z)[0] for x, z in pts]; mid = sum(at, Vector())/len(at); me = bpy.data.meshes.new('m'); n = len(at); push = Vector((0, back-.012, 0))
    rings = [[mid+(a-mid)*k for a in at] for k in (1, .66, .33)]; rings = [[(touch(p.x, p.z)[0] if False else p)+push+Vector((0, -.03*(1-k), 0)) for p in r] for r, k in zip(rings, (1, .66, .33))]
    v = [p for r in rings for p in r]+[mid+push+Vector((0, -.03, 0))]; f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(2) for i in range(n)]+[(2*n+i, 2*n+(i+1) % n, 3*n) for i in range(n)]
    me.from_pydata([tuple(p) for p in v], [], f); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; bake(o); finish(o, paint(colour, rough=.5), False)
    tube(at+[at[0]], .03, paint(EYE)) if colour == MOUTH else None
def open_paw(x, z, paw, pale, lean):
    with new() as m:
        ball((0, 0, 0), (.25, .14, .24), paw)
        for i in range(4): a = math.radians(-54+i*36); ball((.25*math.sin(a), 0, .24*math.cos(a)), .1, paw)
        ball((0, -.1, -.02), (.13, .07, .12), pale)
    turn(m.list, (0, lean, 0)); move(m.list, (x, -.4, z))

# ---------- what tells them apart ----------
def bunny(fur, pale, Z):
    for s, bend in ((-1, 0), (1, 1)):
        tube([(s*.3, .05, Z+.45), (s*.36, .05, Z+.95), (s*(.4+.28*bend), 0, Z+1.35-.12*bend)]+([(1.0, -.08, Z+1.12)] if bend else []), .2, fur, ends=[.95, 1.1, .8]+([.75] if bend else [])); tube([(s*.31, -.14, Z+.6), (s*.36, -.17, Z+.95), (s*(.39+.1*bend), -.16, Z+1.2)], .1, '#e8b7b7')
def bear(fur, pale, Z):
    for s in (-1, 1): ball((s*.6, .05, Z+.55), (.27, .2, .27), fur); ball((s*.6, -.12, Z+.55), (.15, .1, .15), pale)
    flat_cap(Z)
def flat_cap(Z):                                         # a cook's folded hat
    for x, z in ((-.2, .98), (.2, .98), (0, 1.06)): ball((x, 0, Z+z), (.27, .27, .22), '#f7f1e4')
    rod((0, 0, Z+.74), .33, .34, '#fffaf0', round=.05)
def cat(fur, pale, Z):
    for s in (-1, 1): o = rod((s*.5, .02, Z+.68), .3, .55, fur, rot=(0, s*16, 0), top=.03, round=.03, sides=4); melt([o], fur, .03, 6); ball((s*.5, -.16, Z+.6), (.12, .06, .2), '#e8b7b7', rot=(0, s*16, 0))
    for s in (-1, 1):
        for k in (0, 1): tube([(s*.42, -.6, Z-.17-k*.13), (s*.95, -.5, Z-.1-k*.2)], .022, '#f4f1ea')
    for k in (-1, 0, 1): tube([touch(k*.16, Z+.62, .02)[0], touch(k*.15, Z+.42, -.005)[0]], .045, '#5f6577')
def frog(fur, pale, Z):
    for s in (-1, 1): ball((s*.42, -.12, Z+.56), (.32, .32, .32), fur); ball((s*.42, -.24, Z+.6), (.25, .24, .25), '#fbfaf0')
def hedgehog(fur, pale, Z):
    d = paint('#6b5648', rough=.7); ball((0, .28, Z+.08), (.98, .62, .86), d); random.seed(2)
    for i in range(130):
        t = math.acos(1-1.75*(i+.5)/130); a = i*2.39996; v = Vector((math.sin(t)*math.cos(a), math.sin(t)*math.sin(a), math.cos(t)))
        if v.y < -.32 and v.z < .62: continue
        at = Vector((v.x*.96, .28+v.y*.6, Z+.08+v.z*.84)); o = rod((0, 0, 0), .11, .42, d if i % 3 else '#a58a72', top=.01, round=0, sides=8); o.data.transform(Matrix.Translation(at) @ (v+Vector((0, .1, .25))).to_track_quat('Z', 'Y').to_matrix().to_4x4())
    for s in (-1, 1): ball((s*.62, -.22, Z+.42), (.15, .1, .15), fur)
def penguin(fur, pale, Z):                               # a woolly hat with a bobble
    w = paint('#cfc4b2', rough=.9); o = cut(ball((0, 0, Z+.2), (.8, .7, .72), w), (0, 0, Z+.4), (0, 0, -1), w); ring((0, .02, Z+.44), .62, .15, '#9b8f80', size=(1.08, .96, 1)); ball((0, 0, Z+1.0), .22, '#f4eee2')
def mouse(fur, pale, Z):
    for s in (-1, 1): ball((s*.82, .08, Z+.52), (.5, .16, .5), fur, rot=(0, 0, s*-14)); ball((s*.81, -.04, Z+.52), (.34, .1, .34), '#e8b7b7', rot=(0, 0, s*-14))
def sheep(fur, pale, Z):
    w = paint('#f3ecdd', rough=.9)
    for i in range(13): a = math.pi*(i/12*1.36-.18); ball((.78*math.cos(a), .12, Z+.16+.62*math.sin(a)), .29, w, detail=3)
    for x, z in ((-.35, .56), (0, .66), (.35, .56), (-.16, .45), (.18, .46)): ball((x, -.28, Z+z), .23, w, detail=3)
    for s in (-1, 1): ball((s*.88, -.18, Z+.02), (.28, .1, .14), fur, rot=(0, s*24, 0))
EARS = dict(bunny=bunny, bear=bear, cat=cat, frog=frog, hedgehog=hedgehog, penguin=penguin, mouse=mouse, sheep=sheep)
