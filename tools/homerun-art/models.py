# Builds every 3D model of Home Run Crew and writes home-run-crew/models.js:  blender -b --factory-startup --python models.py -- colors.json out.js
# The crew are puppets: a body for each player, and hands, feet, limbs, gloves and bats that the game moves (park.js).
# A little shade is worked out for every corner here, so the game needs no costly light. X right, Y away from the plate, Z up; a body faces -Y.
import sys, os, json, base64
here = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [here, os.path.join(here, '../skewer-art')]; sys.dont_write_bytecode = True
import numpy as np, kit, crew
from kit import *
from mathutils.bvhtree import BVHTree
colors, out = sys.argv[sys.argv.index('--')+1:][:2]; crew.C.update(json.load(open(colors))); INK = crew.C['INK']; MODELS = {}; HUE = {}
def paint(c, **_):                                       # a plain colour, remembered by name: that is all the game needs
    m = bpy.data.materials.get(c) or bpy.data.materials.new(c); HUE[c] = [int(c[i:i+2], 16) for i in (1, 3, 5)]; return m
kit.paint = crew.paint = paint
def thin(o, faces):                                      # fewer triangles, same shape
    n = sum(len(f.vertices)-2 for f in o.data.polygons)
    if n > faces: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces/n; bake(o)
    return o
def mix(a, b, k): return '#'+''.join('%02x' % round(int(a[i:i+2], 16)*(1-k)+int(b[i:i+2], 16)*k) for i in (1, 3, 5))
def pipe(points, r, p, sides=6, ends=None):              # a light tube: straight pieces, round enough at this size
    me = bpy.data.meshes.new('t'); v, f = [], []; pts = [Vector(q) for q in points]
    for j, q in enumerate(pts):
        d = (pts[min(j+1, len(pts)-1)]-pts[max(j-1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a); s = r*(ends[j] if ends else 1)
        v += [q+a*s*math.cos(i*2*math.pi/sides)+b*s*math.sin(i*2*math.pi/sides) for i in range(sides)]
    for j in range(len(pts)-1): f += [(j*sides+i, j*sides+(i+1) % sides, (j+1)*sides+(i+1) % sides, (j+1)*sides+i) for i in range(sides)]
    f += [tuple(range(sides-1, -1, -1)), tuple(range((len(pts)-1)*sides, len(pts)*sides))]; me.from_pydata(v, [], f); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o); return finish(o, p)

def model(name, build, shade=.55, flat=False, reach=1.2):
    """shade = how dark a hidden corner gets; flat = ground that never catches shade"""
    bpy.ops.wm.read_factory_settings(use_empty=True); build(); bpy.context.view_layer.update(); objs = everything(); P, N, C, F = [], [], [], []; base = 0
    for o in objs:
        me = o.data; me.calc_loop_triangles(); nor = me.corner_normals; seen = {}
        for t in me.loop_triangles:
            col = HUE[me.materials[me.polygons[t.polygon_index].material_index].name]; tri = []
            for l in t.loops:
                v = me.loops[l].vertex_index; n = nor[l].vector; key = (v, *(round(q*100) for q in n), *col)
                if key not in seen: seen[key] = len(P); P.append(tuple(me.vertices[v].co)); N.append(tuple(n)); C.append(col)
                tri.append(seen[key])
            F.append(tri)
    P, N, C = np.array(P), np.array(N), np.array(C, float)
    if not flat:
        tree = BVHTree.FromPolygons([tuple(p) for p in P], F); random.seed(1); rays = []
        while len(rays) < 90:
            q = Vector([random.uniform(-1, 1) for _ in range(3)])
            if .1 < q.length < 1: rays.append(q.normalized())
        for i in range(len(P)):
            p, n = Vector(P[i]), Vector(N[i]); hits = total = 0
            for q in rays:
                k = q.dot(n)
                if k <= .05: continue
                total += k; at = tree.ray_cast(p+n*.03+q*.004, q, reach)
                if at[0] is not None: hits += k*(1-at[3]/reach)
            C[i] *= 1-shade*(hits/max(total, .01))
    size = np.abs(P).max(); pack = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); F = np.array(F)
    assert len(P) < 65536, name
    MODELS[name] = dict(size=round(float(size), 4), p=pack(np.round(P/size*32767), '<i2'), n=pack(np.round(N*127), 'i1'), c=pack(np.round(C), 'u1'), i=pack(F, '<u2')); print('MODEL', name, len(F), flush=True)

soft = box
def box(at, size, p, rot=(0, 0, 0), round=0, steps=1):   # sharp unless asked: twelve triangles
    if round: return soft(at, size, p, rot, round, steps)
    bpy.ops.mesh.primitive_cube_add(size=1); return finish(apply(put(bpy.context.object, at, rot, size)), p, False)
CREAM, WHITE, SHOE = crew.CREAM, crew.WHITE, crew.SHOE
def sign(outline, at, size, front):                      # crew.sign, from a lighter egg
    egg = ball(at, tuple(q*1.035 for q in size), INK, detail=3); me = bpy.data.meshes.new('s'); n = len(outline); y0, y1 = sorted((at[1], at[1]+front*2))
    me.from_pydata([(at[0]+x, y, at[2]+z) for y in (y0, y1) for x, z in outline], [], [tuple(range(n)), tuple(range(2*n-1, n-1, -1))]+[(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)])
    c = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(c); b = bmesh.new(); b.from_mesh(me); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    m = egg.modifiers.new('b', 'BOOLEAN'); m.operation = 'INTERSECT'; m.object = c; bake(egg); bpy.data.objects.remove(c)
    egg.data.materials.clear(); finish(egg, INK); return egg
def half(o, front):                                      # only the side of the bib that shows
    b = bmesh.new(); b.from_mesh(o.data); mid = sum(v.co.y for v in b.verts)/len(b.verts); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.calc_center_median().y-mid)*front < .12], context='FACES'); b.to_mesh(o.data); b.free()
def body(i):
    coat = crew.C['CREW'][i]; thin(melt([ball((0, 0, .72), (.6, .52, .47), coat), ball((0, 0, 1.12), (.53, .47, .58), coat)], coat, .045, 8), 1300)
    logo = [(x*.95, z*.95) for x, z in crew.SHAPE[i]]
    for at, size, front in (((0, -.1, .69), (.47, .485, .385), -1), ((0, .1, .84), (.47, .47, .41), 1)): half(ball(at, size, CREAM, detail=4), front); sign(logo, at, size, front)
    for x in (-.2, .2): ball((x, -.455, 1.19), (.089, .055, .138), INK, detail=3); ball((x-.026, -.512, 1.24), (.027, .014, .033), '#ffffff', detail=2)
    pipe([(-.12, -.487, 1.065), (-.06, -.512, 1.025), (0, -.518, 1.012), (.06, -.512, 1.025), (.12, -.487, 1.065)], .022, INK)
    for x in (-.35, .35): ball((x, -.385, 1.06), (.09, .04, .058), mix(coat, '#ffa88e', .62), detail=2)
    dome = ball((0, .02, 1.36), (.555, .5, .42), WHITE, detail=4); cut(dome, (0, 0, 1.4), (0, 0, -1), WHITE); thin(dome, 260)
    bpy.ops.mesh.primitive_torus_add(major_radius=.515, minor_radius=.036, major_segments=26, minor_segments=5); finish(apply(put(bpy.context.object, (0, .02, 1.405), size=(1.05, .95, 1))), coat)
    ball((0, .02, 1.785), (.08, .08, .05), coat, detail=2); ball((0, -.47, 1.455), (.4, .28, .05), coat, rot=(-9, 0, 0), detail=3)
def glove():
    ball((0, 0, .1), (.38, .16, .35), crew.LEATHER, detail=2); ball((.36, 0, .1), (.11, .12, .2), crew.LEATHER, rot=(0, 35, 0), detail=2); ball((0, -.12, .1), (.24, .08, .23), '#c98a58', detail=2)
    for n in range(4): ball((-.27+.175*n, 0, .4-.04*abs(n-1.5)), (.1, .12, .19), crew.LEATHER, detail=2)
def bat():                                               # the hands hold it at 0, and it points up
    pipe([(0, 0, -.2), (0, 0, .15), (0, 0, .5), (0, 0, .85), (0, 0, 1.18), (0, 0, 1.28), (0, 0, 1.32)], .165, crew.WOOD, 14, [.38, .36, .55, .85, 1, .86, .5]); ball((0, 0, -.2), (.1, .1, .06), crew.WOOD, detail=2)
    pipe([(0, 0, -.12), (0, 0, .2)], .069, '#6b4a3a', 10)
def dog():
    w = '#fffaf0'; parts = [ball((0, 0, .72), (.6, .36, .38), w), ball((.36, 0, .82), (.38, .36, .4), w), ball((-.42, 0, .74), (.32, .33, .34), w)]; random.seed(4)
    for _ in range(26): a, b = random.uniform(-.6, .62), random.uniform(0, 6.28); parts.append(ball((a, .27*math.cos(b), .73+.28*math.sin(b)), random.uniform(.1, .17), w, detail=2))
    parts += [ball((.72, 0, 1.18), (.33, .3, .3), w), ball((.66, 0, 1.02), (.34, .33, .3), w), ball((1.02, 0, 1.09), (.2, .15, .14), w)]+[rod((.66, y, 1.52), .13, .32, w, top=.03, rot=(y*50, -8, 0), round=.02, sides=16) for y in (-.17, .17)]
    parts += [ball((-.72, 0, 1.0), (.17, .16, .2), w), ball((-.68, 0, 1.2), (.2, .17, .2), w), ball((-.5, 0, 1.28), (.19, .16, .17), w), ball((-.34, 0, 1.2), (.14, .14, .13), w)]
    thin(melt(parts, w, .035, 5), 1300)
    for y in (-.15, .15): ball((.93, y, 1.24), (.05, .05, .066), INK, detail=2)
    ball((1.2, 0, 1.15), (.08, .095, .066), INK, detail=2); ball((1.08, 0, .98), (.07, .06, .07), '#e58c8c', detail=2)
    bpy.ops.mesh.primitive_torus_add(major_radius=.31, minor_radius=.05, major_segments=24, minor_segments=6); finish(apply(put(bpy.context.object, (.52, 0, .98), (0, 62, 0))), '#4a5a86')
    turn(everything(), (0, 0, -90))                      # it faces -Y, like the crew
def machine():
    tin, dark = '#8b93a8', '#4b5470'
    for x in (-.55, .55):
        for y in (-.35, .4): pipe([(x*.5, 0, .9), (x, y, .06)], .08, dark, 8); ball((x, y, .07), .11, dark, detail=2)
    box((0, 0, 1.15), (1.15, .75, .85), tin, round=.2, steps=3); rod((0, -.42, 1.0), .28, .3, dark, rot=(90, 0, 0), round=0, sides=20); rod((0, -.575, 1.0), .2, .02, '#232b3f', rot=(90, 0, 0), round=0, sides=20)
    for x in (-.25, .25): ball((x, -.37, 1.4), (.12, .06, .14), '#ffffff', detail=3); ball((x, -.42, 1.4), (.06, .04, .085), INK, detail=2)
    for x in (-.68, .68): rod((x, 0, 1.15), .33, .16, dark, rot=(0, 90, 0), round=0, sides=20); rod((x*1.13, 0, 1.15), .13, .06, tin, rot=(0, 90, 0), round=0, sides=12)
    rod((0, .05, 1.72), .18, .4, tin, top=.42, round=0, sides=20)
    for x, y in ((-.15, 0), (.16, .05), (0, -.12)): ball((x, y, 1.96), .18, '#ffffff', detail=2)
def baseball():
    ball((0, 0, 0), 1, '#ffffff', detail=3); o = Vector()
    for s in (-1, 1):
        pts = []
        for q in range(-6, 7): t = q*.2; z = math.sin(t)*.92; x = min(.95, .96-.42*math.cos(t))*s; y = -math.sqrt(max(0, 1-min(.999, x*x+z*z))); pts.append(tuple(Vector((x, y, z)).normalized()*1.0))
        pipe(pts, .045, '#b3423c', 4)
        for a, b in zip(pts[1:-1:1], pts[2:]): m = (Vector(a)+Vector(b))/2; d = Vector((s*.1, 0, .06)); pipe([tuple((m-d).normalized()), tuple((m+d).normalized())], .032, '#b3423c', 3)
def fan():                                               # somebody on the stands; the game gives each one a quiet colour
    ball((0, 0, .62), (.52, .44, .62), '#ffffff', detail=3); thin(everything()[0], 90); c = ball((0, 0, 1.02), (.5, .43, .32), '#fff6e6', detail=3); cut(c, (0, 0, 1.0), (0, 0, -1), '#fff6e6'); thin(c, 34)
    for x in (-.17, .17): ball((x, -.4, .8), (.075, .05, .11), '#30394a', detail=1)
    pipe([(-.09, -.43, .64), (0, -.45, .59), (.09, -.43, .64)], .025, '#30394a', 3)
    for x in (-.5, .5): ball((x, -.1, .62), (.13, .13, .15), '#efe6da', detail=1)

# ---------- the ballpark. Home plate is 0, 0. ----------
def fence(a): return 26.5-6.5*min(1.3, abs(a)/50)**2     # how far away the fence is, by angle from the middle
def polar(a, r): return (r*math.sin(math.radians(a)), r*math.cos(math.radians(a)))
def ground():                                            # painted in this order, one on top of the other
    def slab(points, c): me = bpy.data.meshes.new('s'); me.from_pydata([(x, y, 0) for x, y in points], [], [tuple(range(len(points)))]); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); return finish(o, c, False)
    def disc(x, y, r, c, ry=None, n=48): return slab([(x+r*math.cos(a*2*math.pi/n), y+(ry or r)*math.sin(a*2*math.pi/n)) for a in range(n)], c)
    def path(a, b, w): d = (Vector(b)-Vector(a)).normalized(); n = Vector((-d.y, d.x))*w; return [tuple(Vector(a)+n), tuple(Vector(a)-n), tuple(Vector(b)-n), tuple(Vector(b)+n)]
    B = json.loads(os.environ['BASES']); dirt, chalk = '#d8b48a', '#fffaf0'; slab([(-90, -40), (90, -40), (90, 90), (-90, 90)], '#5f9c54')
    ring_ = [polar(a, fence(a)) for a in range(-64, 65, 4)]; slab([(0, -9)]+[(-30, -9)]+ring_+[(30, -9)], '#c9a67c')
    inside = [polar(a, fence(a)-1.5) for a in range(-62, 63, 4)]; slab([(0, -8)]+[(-24, -8)]+inside+[(24, -8)], '#6fae5e')
    lawn = lambda x: next((r for r in [fence(math.degrees(math.atan2(x, 20)))-1.6]), 20)
    for i in range(-6, 6): x0, x1 = i*3.4, i*3.4+1.7; top = lambda x: math.sqrt(max(4, lawn(x)**2-x*x)); slab([(x0, -7.9), (x1, -7.9), (x1, top(x1)), (x0, top(x0))], '#64a257')
    for i in range(4): slab(path(B[i], B[(i+1) % 4], .78), dirt)
    for i in range(1, 4): disc(*B[i], 1.5, dirt)
    disc(0, -.1, 3.3, dirt, 2.7); disc(0, 5, 1.75, '#cfa97e'); disc(0, 5, 1.5, dirt)
    for i in (1, 3): d = Vector(B[i]).normalized(); slab(path(tuple(d*.9), tuple(d*20.2), .06), chalk)
    for s in (-1, 1): [slab(path(a, b, .05), chalk) for a, b in ((((s*.75), -1.1), (s*.75, 1.3)), ((s*2.3, -1.1), (s*2.3, 1.3)), ((s*.7, -1.1), (s*2.35, -1.1)), ((s*.7, 1.3), (s*2.35, 1.3)))]
def yard():
    B = json.loads(os.environ['BASES'])
    for x, y in B[1:4]: box((x, y, .07), (.95, .95, .16), '#ffffff', rot=(0, 0, 45), round=.05, steps=1)
    o = flat([(-.5, .3), (.5, .3), (.5, -.1), (0, -.5), (-.5, -.1)], .08, '#ffffff', round=.02); o.data.transform(Matrix.Translation((0, 0, .04)) @ Matrix.Rotation(-math.pi/2, 4, 'X'))
    a = -58.0
    while a <= 58: r = fence(a); x, y = polar(a, r); box((x, y, .62), (.44, .1, 1.24), '#fbf3e6', rot=(0, 0, -a)); a += .62/r*57.3
    for z in (.36, .92): pipe([(*polar(q, fence(q)+.13), z) for q in range(-58, 59, 4)], .07, '#e3d6cc', 4)
    # two stands behind the fence, with a gap in the middle
    for s in (-1, 1):
        for row in range(3):
            for part in range(3):
                q = s*(13+part*10.5+5); r = fence(q)+1.7+row*1.25; x, y = polar(q, r); h = 1.0+row*.75; box((x, y, h/2), (r*math.radians(10.6), 1.25, h), ('#ddcfb8', '#d3c4ac')[row % 2], rot=(0, 0, -q)); box((*polar(q, r-.6), h+.02), (r*math.radians(10.6), .1, .1), '#c2b294', rot=(0, 0, -q))
    random.seed(9); hedge = ['#4b7f50', '#417348', '#568b58']
    for n, q in enumerate(range(-60, 61, 5)):
        if abs(q) < 12 or abs(q) > 46: x, y = polar(q, fence(q)+1.2); ball((x, y, .6), (random.uniform(1.2, 1.6), 1, random.uniform(1.0, 1.5)), hedge[n % 3], detail=2 if abs(q) > 46 else 3)
    def house(x, y, w, h, wall, roof, a):
        with new() as m:
            box((0, 0, h/2), (w, 3.4, h), wall); r = rod((0, 0, h+.95), w*.8, 2.0, roof, top=w*.1, sides=4, rot=(0, 0, 45)); r.data.transform(Matrix.Diagonal((1, .8, 1, 1))); finish(r, roof, False)
            for q in (-.28, .28): box((q*w, -1.72, h*.6), (w*.24, .06, h*.38), '#f4ead9'); box((q*w, -1.76, h*.6), (w*.19, .06, h*.3), '#ffdf9c'); box((q*w, -1.8, h*.6), (.07, .04, h*.3), '#f4ead9')
            box((0, -1.72, h*.3), (w*.15, .1, h*.58), '#6f5560'); box((w*.27, .2, h+1.4), (.45, .45, 1.5), '#a08688')
        turn(m.list, (0, 0, a)); move(m.list, (x, y, 0))
    house(-14, 35, 8, 4.2, '#c7b4c4', '#7d6684', 14); house(.5, 38, 7.4, 4.0, '#d6c0b4', '#8c6f72', 0); house(15.5, 35.5, 8.4, 4.4, '#bdb6cc', '#6d6488', -14); house(-30, 27, 8, 4.2, '#d2bfb6', '#85696e', 38); house(31, 27, 8, 4.2, '#cbb8c0', '#7b6680', -38)
    def tree(x, y, s, c):
        rod((x, y, 1.6*s), .3*s, 3.2*s, '#5d4a4c', top=.2*s, round=0, sides=8); random.seed(int(x*7+y))
        thin(melt([ball((x+random.uniform(-1.1, 1.1)*s, y+random.uniform(-.8, .8)*s, (3.9+random.uniform(-.7, 1.4))*s), random.uniform(1.05, 1.45)*s, c, detail=3) for _ in range(8)], c, .2*s, 3), 420)
    for x, y, s, c in ((-21.5, 30, 1.25, '#4f8a57'), (-6.8, 33, 1.2, '#5a9560'), (8.2, 33.5, 1.25, '#4b8453'), (23, 30, 1.3, '#579160'), (-27, 16, 1.2, '#4b8453'), (27, 16, 1.2, '#4f8a57'), (-37, 20, 1.5, '#5a9560'), (37, 20, 1.5, '#4b8453')): tree(x, y, s, c)
    for x, y, w, h, c in ((-40, 72, 40, 9, '#84b183'), (5, 78, 46, 7.5, '#8dba8b'), (48, 72, 40, 10, '#7fab80')): ball((x, y, -1), (w, 9, h), c, detail=3)
def cloud():
    c = '#ffffff'; thin(melt([ball((x, 0, z), r, c, detail=3) for x, z, r in ((-2, 0, 1.1), (-.8, .5, 1.5), (.9, .7, 1.7), (2.3, .1, 1.2), (.2, -.2, 1.3))], c, .22, 4), 300)

for i in range(6): model(f'body{i}', lambda: body(i), .5, reach=.5)
model('hand', lambda: ball((0, 0, 0), .17, WHITE, detail=3)); model('foot', lambda: ball((0, -.07, 0), (.225, .32, .145), SHOE, detail=2)); model('glove', glove); model('bat', bat)
model('dog', dog, reach=.6); model('machine', machine); model('ball', baseball, 0); model('fan', fan, .3); model('cloud', cloud, .3); model('ground', ground, flat=True); model('yard', yard, .6, reach=3)
open(out, 'w').write('// Made by tools/homerun-art/build.sh from our own Blender models. Do not edit.\n// p: corners as whole numbers of size/32767, n: normals of 1/127, c: sRGB colours, i: triangles; all base64.\nexport const MODELS = '+json.dumps(MODELS, separators=(',', ':'))+';\n'); print('SIZE', os.path.getsize(out)//1024, 'KB')
