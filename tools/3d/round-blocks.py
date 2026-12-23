# Rounds a blocky model: every cube in a Blockbench .glb gets soft edges and corners, and keeps its paint, bones and clips.
# Run: blender -b --factory-startup --python round-blocks.py -- in.glb out.glb [out.blend] [radius in metres, default .018]
# 'one' keeps every cube, however big, to a single flat strip along each edge (44 triangles a cube).
# 'big=.2' leaves cubes thinner than that sharp.
# One small radius for every cube, like a border radius. 'soft' in place of the radius gives big, toy-like curves that grow with each cube.
import bpy, math, sys
from mathutils import Vector
SRC, DST, *MORE = sys.argv[sys.argv.index('--')+1:]
WANT = next((m for m in MORE if not m.endswith('.blend') and m != 'one' and not m.startswith('big=')), '.018'); SOFT = WANT == 'soft'; ONE = 'one' in MORE; BIG = next((float(m[4:]) for m in MORE if m.startswith('big=')), 0); MORE = [m for m in MORE if m != 'one' and not m.startswith('big=')]; BLEND = next((m for m in MORE if m.endswith('.blend')), None)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = 60
bpy.ops.import_scene.gltf(filepath=SRC)
rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = next(o for o in bpy.data.objects if o.type == 'MESH' and o.vertex_groups)
me = ob.data; uv = me.uv_layers[0].data; names = [g.name for g in ob.vertex_groups]
key = lambda v: tuple(round(c, 5) for c in v)

# ---- the triangles come in pairs (a painted side), and the sides in sixes (a cube) ----
sides = []
polys = list(me.polygons)
for a, b in zip(polys[::2], polys[1::2]):
    c = {}
    for p in (a, b):
        for li in p.loop_indices: v = me.loops[li].vertex_index; c.setdefault(key(me.vertices[v].co), (me.vertices[v].co.copy(), uv[li].uv.copy(), v))
    assert len(c) == 4 and a.material_index == b.material_index, 'not made of whole cube sides'
    c = list(c.values()); o = c[0]; far = max(c[1:], key=lambda q: (q[0]-o[0]).length); s = [q for q in c[1:] if q is not far]
    if (s[0][0]-o[0]).cross(s[1][0]-o[0]).dot(a.normal) < 0: s.reverse()
    w = max(me.vertices[o[2]].groups, key=lambda g: g.weight)
    sides.append(dict(o=o[0], a=s[0][0]-o[0], b=s[1][0]-o[0], uo=o[1], ua=s[0][1]-o[1], ub=s[1][1]-o[1], n=a.normal.copy(), mat=a.material_index, bone=names[w.group], pts={key(q[0]) for q in c}))
cubes = []
for s in sides:
    if cubes and len(cubes[-1]) < 6 and cubes[-1][0]['bone'] == s['bone'] and len(set().union(*(q['pts'] for q in cubes[-1]), s['pts'])) <= 8: cubes[-1].append(s)
    else: cubes.append([s])
print('CUBES', sum(len(c) == 6 for c in cubes), 'LONE SIDES', sum(len(c) for c in cubes if len(c) < 6))

V, F, UV, N, M, W = [], [], [], [], [], []
def face(pts, uvs, ns, s, fs=None):
    o = len(V); V.extend(pts); W.extend([s['bone']]*len(pts)); UV.extend(uvs); N.extend(ns)
    for f in fs or [range(len(pts))]: F.append([o+k for k in f]); M.append(s['mat'])
TEX = [next((n.image.size[0] for n in m.node_tree.nodes if n.type == 'TEX_IMAGE'), 64) for m in me.materials]
def paint(s, x, y):                                      # a hair inside the side's own pixels, so its neighbours on the sheet never show
    i = .06/TEX[s['mat']]; f = lambda t, u: min(1-i/max(i*2.01, u.length), max(i/max(i*2.01, u.length), t)); return s['uo']+s['ua']*f(x, s['ua'])+s['ub']*f(y, s['ub'])
for c in cubes:
    if len(c) < 6 or min(s[k].length for s in c for k in 'ab') < BIG:
        for s in c: face([s['o'], s['o']+s['a'], s['o']+s['a']+s['b'], s['o']+s['b']], [s['uo'], s['uo']+s['ua'], s['uo']+s['ua']+s['ub'], s['uo']+s['ub']], [s['n']]*4, s)
        continue
    pts = [Vector(p) for p in set().union(*(s['pts'] for s in c))]; mid = sum(pts, Vector())/8
    size = sorted({round(s[k].length, 5) for s in c for k in 'ab'}); thin, big = size[0], size[-1]
    if SOFT: r = thin*(.43 if thin < .1 else .31); steps = 2 if thin > .3 else 1 if big > .2 and thin > .05 or thin > .12 else 0
    else: r = min(float(WANT), thin*.3); steps = 1 if thin > .3 and not ONE else 0
    if not steps:                                        # small cubes: one flat strip along each edge, shaded round
        far = {}
        for n, s in enumerate(c):
            la, lb, en = s['a'].length, s['b'].length, s['n'].normalized(); q = []
            for x, y in ((0, 0), (1, 0), (1, 1), (0, 1)):
                ax, ay = r/la, r/lb; p = s['o']+s['a']*(ax if x == 0 else 1-ax)+s['b']*(ay if y == 0 else 1-ay); q.append(p); far.setdefault(key(s['o']+s['a']*x+s['b']*y), {})[n] = (p, en, paint(s, x, y))
            face(q, [paint(s, *t) for t in ((r/la, r/lb), (1-r/la, r/lb), (1-r/la, 1-r/lb), (r/la, 1-r/lb))], [en]*4, s)
        def bridge(pts, uvs, ns, s):
            if (pts[1]-pts[0]).cross(pts[2]-pts[0]).dot(sum(ns, Vector())) < 0: pts, uvs, ns = pts[::-1], uvs[::-1], ns[::-1]
            face(pts, uvs, ns, s)
        for q in far.values(): v = list(q.items()); u = v[0][1][2]; bridge([k[1][0] for k in v], [u]*3, [k[1][1] for k in v], c[v[0][0]])
        cs = list(far.values())
        for a in range(8):
            for b in range(a):
                both = sorted(set(cs[a]) & set(cs[b]))
                if len(both) == 2: m, n = both; g = [cs[a][m], cs[b][m], cs[b][n], cs[a][n]]; bridge([k[0] for k in g], [g[0][2], g[1][2], g[1][2], g[0][2]], [k[1] for k in g], c[m])
        continue
    # each side is cut into strips that follow the curve up to the middle of the edge, so its paint never spills on to the next side
    def cuts(L): e = [r*(1-math.tan(math.pi/4*k/steps)) for k in range(steps, -1, -1)]; q = e+[L-x for x in e[::-1]]; return [x for i, x in enumerate(q) if i == 0 or x-q[i-1] > 1e-6]
    for s in c:
        la, lb = s['a'].length, s['b'].length; ea, eb, en = s['a']/la, s['b']/lb, s['n'].normalized(); A, B = cuts(la), cuts(lb); pts = []; uvs = []; ns = []; fs = []
        for x in A:
            for y in B: p = s['o']+ea*x+eb*y; q = s['o']+ea*min(la-r, max(r, x))+eb*min(lb-r, max(r, y))-en*r; d = (p-q).normalized(); pts.append(q+d*r); ns.append(d); uvs.append(paint(s, x/la, y/lb))
        for i in range(len(A)-1):
            for j in range(len(B)-1):
                m = len(B); g = [i*m+j, (i+1)*m+j, (i+1)*m+j+1, i*m+j+1]; fs.append(g[1:]+g[:1] if (A[i]+A[i+1] < la) == (B[j]+B[j+1] < lb) else g)  # split the corner squares along the curve
        face(pts, uvs, ns, s, fs)

new = bpy.data.meshes.new('Rounded'); new.from_pydata(V, [], F)
for m in me.materials: new.materials.append(m)
lay = new.uv_layers.new(name='UVMap')
for p in new.polygons:
    p.material_index = M[p.index]; p.use_smooth = True
    for li in p.loop_indices: lay.data[li].uv = UV[new.loops[li].vertex_index]
new.normals_split_custom_set_from_vertices(N)
nob = bpy.data.objects.new('Rounded', new); bpy.context.scene.collection.objects.link(nob); nob.matrix_world = ob.matrix_world
for b in sorted(set(W)): nob.vertex_groups.new(name=b).add([i for i, w in enumerate(W) if w == b], 1, 'REPLACE')
nob.parent = rig; nob.modifiers.new('Rig', 'ARMATURE').object = rig
for o in list(bpy.data.objects):
    if o not in (rig, nob): bpy.data.objects.remove(o)
new.calc_loop_triangles(); print('TRIS', len(new.loop_triangles))
if BLEND: bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=True)
bpy.ops.export_scene.gltf(filepath=DST, export_format='GLB', export_yup=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
  export_optimize_animation_size=True, export_skins=True, export_influence_nb=4, export_rest_position_armature=True)
