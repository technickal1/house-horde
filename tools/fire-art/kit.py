"""Shapes and surfaces for Fire Truck Crew's models. Everything is measured the way the game does it: x right, y up, z toward the viewer.
A part is a smooth or bevelled shape with a color name and a surface (paint, brick, shingle ...). build() joins parts into one Blender object."""
import bpy, bmesh, math
from mathutils import Matrix, Vector
P = lambda x, y, z: Vector((x, -z, y))          # game space to Blender space
AX = {'x': 'X', 'y': 'Z', 'z': 'Y'}
DENSITY = {'tree': .62, 'ground': .5, 'far': .13} # how much of the texture each kind of thing gets
parts = []                                      # (bmesh, ink, surface, group)
group = ['main']
LOD = [1.0]                                     # under 1: fewer sides on round things and simpler edges
sides = lambda n, low: max(low, int(round(n * LOD[0])))

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]
def turn(rx=0, ry=0, rz=0):                     # degrees, game axes, applied x then z then y
    r = math.radians; return Matrix.Rotation(r(ry), 4, 'Z') @ Matrix.Rotation(r(-rz), 4, 'Y') @ Matrix.Rotation(r(rx), 4, 'X')
def add(bm, ink, surf, m=None, smooth=True):
    if m is not None: bm.transform(m)
    for f in bm.faces: f.smooth = smooth
    parts.append((bm, ink, surf, group[0]))
def place(x, y, z, rot): return Matrix.Translation(P(x, y, z)) @ turn(*rot)

def box(w, h, d, x, y, z, ink, surf='paint', bev=.03, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Diagonal((w, d, h, 1)))
    bev = min(bev, w * .45, h * .45, d * .45); seg = seg if LOD[0] >= .9 else min(seg, 1)
    if bev > 0 and seg: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=seg, profile=.5, affect='EDGES')
    add(bm, ink, surf, place(x, y, z, rot))
def blob(w, h, d, x, y, z, ink, surf='paint', e=1.0, u=16, v=10, rot=(0, 0, 0), top=1.0, low=-1.0, hi=1.0):
    """A rounded shape: e = 1 is an egg, .5 a soft box. top narrows it upward. low and hi cut it, as parts of -1 to 1."""
    p = lambda a, k: math.copysign(abs(a) ** k, a); bm = bmesh.new(); rows = []; u, v = sides(u, 6), sides(v, 4); a0, a1 = math.asin(max(-1, low)), math.asin(min(1, hi))
    for i in range(v + 1):
        a = a0 + (a1 - a0) * i / v; r, y0 = p(math.cos(a), e), p(math.sin(a), e); t = 1 + (top - 1) * (y0 + 1) / 2
        if r < 1e-3: rows.append([bm.verts.new(P(0, y0 * h / 2, 0))]); continue
        rows.append([bm.verts.new(P(p(math.cos(b), e) * r * t * w / 2, y0 * h / 2, p(math.sin(b), e) * r * t * d / 2)) for b in (2 * math.pi * k / u for k in range(u))])
    for a, b in zip(rows, rows[1:]):
        for k in range(u):
            q = [a[k % len(a)], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k % len(b)]]; q = [n for i, n in enumerate(q) if n not in q[:i]]
            if len(q) > 2: bm.faces.new(q)
    for r in (rows[0], rows[-1]):
        if len(r) > 2: bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); add(bm, ink, surf, place(x, y, z, rot))
def cyl(r, h, x, y, z, ink, surf='paint', axis='y', r2=None, seg=20, bev=.02, rot=(0, 0, 0)):
    seg = sides(seg, 8); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bev:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5]; bmesh.ops.bevel(bm, geom=rim, offset=min(bev, h * .4), segments=2 if LOD[0] >= .9 else 1, profile=.5, affect='EDGES')
    q = {'y': Matrix(), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]; add(bm, ink, surf, place(x, y, z, rot) @ q)
def tube(pts, r, ink, surf='paint', seg=8, r2=None, caps=True):
    """A round tube through points, with round ends."""
    seg = sides(seg, 5); V = [P(*p) for p in pts]; bm = bmesh.new(); rows = []; n = len(V); up = None
    line = []
    for i, c in enumerate(V):
        d = (V[min(n - 1, i + 1)] - V[max(0, i - 1)]).normalized(); line.append((c, d, r + ((r if r2 is None else r2) - r) * i / max(1, n - 1)))
    if caps:
        c, d, q = line[0]; line = [(c - d * q * k, d, q * math.sqrt(max(.02, 1 - k * k))) for k in (.98, .7)] + line; c, d, q = line[-1]; line += [(c + d * q * k, d, q * math.sqrt(max(.02, 1 - k * k))) for k in (.7, .98)]
    for c, d, q in line:
        a = (up - d * up.dot(d)).normalized() if up else d.orthogonal().normalized(); up = a; b = d.cross(a); rows.append([bm.verts.new(c + (a * math.cos(t) + b * math.sin(t)) * q) for t in (2 * math.pi * k / seg for k in range(seg))])
    for a, b in zip(rows, rows[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); add(bm, ink, surf)
def prism(outline, depth, x, y, z, ink, surf='paint', bev=.02, axis='z', rot=(0, 0, 0)):
    """A flat outline [(across, up)] pushed through depth: along z, or along x with axis='x' (across is then z)."""
    bm = bmesh.new(); f = [bm.verts.new(P(a, b, -depth / 2) if axis == 'z' else P(-depth / 2, b, a)) for a, b in outline]; face = bm.faces.new(f)
    ex = bmesh.ops.extrude_face_region(bm, geom=[face]); bmesh.ops.translate(bm, vec=P(0, 0, depth) if axis == 'z' else P(depth, 0, 0), verts=[g for g in ex['geom'] if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=2 if LOD[0] >= .9 else 1, profile=.5, affect='EDGES')
    add(bm, ink, surf, place(x, y, z, rot))
def leafy(r, x, y, z, ink, sub=3, rough=.16, seed=0, flat=1.0, surf='leaf'):
    """A clump of leaves: a ball pushed in and out."""
    from mathutils import noise
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts: n = v.co.normalized(); k = noise.noise(n * 2.3 + Vector((seed * 7.1, 3, 1))) * 1.0 + noise.noise(n * 5.5 + Vector((seed, 9, 4))) * .55; v.co *= 1 + rough * k; v.co.z *= flat
    add(bm, ink, surf, place(x, y, z, (0, seed * 57, 0)))

# ---- surfaces: each is a pattern of light and dark, and of small bumps; the color itself comes from the ink ----
def surface(kind, colors='alb', gloss=None):
    key = f'{kind}-{colors}-{gloss}'; m = bpy.data.materials.get(key)
    if m: return m
    m = bpy.data.materials.new(key); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; b = N['Principled BSDF']; out = N['Material Output']
    att = N.new('ShaderNodeVertexColor'); att.layer_name = colors; geo = N.new('ShaderNodeNewGeometry'); xyz = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], xyz.inputs[0])
    def math_(op, a, c=None, d=None):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c, d)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def vec(a, c, d=0):
        n = N.new('ShaderNodeCombineXYZ')
        for i, v in enumerate((a, c, d)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    X, Z, Y = xyz.outputs[0], xyz.outputs[1], xyz.outputs[2]; side = math_('ADD', X, Z)
    def noise(scale, detail=3): n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(geo.outputs['Position'], n.inputs['Vector']); return n.outputs[0]
    def spread(v, lo, hi): n = N.new('ShaderNodeMapRange'); n.inputs[1].default_value = .25; n.inputs[2].default_value = .75; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi; L.new(v, n.inputs[0]); return n.outputs[0]
    def bricks(v, w, h, gap, dark, vary, offset=.5):
        n = N.new('ShaderNodeTexBrick'); n.offset = offset; n.inputs['Scale'].default_value = 1; n.inputs['Brick Width'].default_value = w; n.inputs['Row Height'].default_value = h; n.inputs['Mortar Size'].default_value = gap; n.inputs['Mortar Smooth'].default_value = .3
        n.inputs['Color1'].default_value = (1, 1, 1, 1); n.inputs['Color2'].default_value = (vary, vary, vary, 1); n.inputs['Mortar'].default_value = (dark, dark, dark, 1); L.new(v, n.inputs['Vector']); return n.outputs[0], n.outputs[1]
    shade, high, depth, rough, spec = None, None, .02, .75, .3
    if kind == 'siding': f = math_('FRACT', math_('MULTIPLY', Y, 6.06)); high = math_('SUBTRACT', 1, f); depth = .035; shade = math_('MULTIPLY', spread(noise(5), .95, 1.03), math_('SUBTRACT', 1, math_('MULTIPLY', math_('GREATER_THAN', f, .9), .16)))
    elif kind == 'brick': c, m_ = bricks(vec(side, Y), .34, .125, .012, 1.12, .8); shade = math_('MULTIPLY', c, spread(noise(9), .93, 1.04)); high = math_('SUBTRACT', 1, m_); depth = .02
    elif kind == 'stucco': shade = spread(noise(3), .95, 1.03); high = noise(26, 5); depth = .012
    elif kind == 'shingle': c, m_ = bricks(vec(side, math_('MULTIPLY', Y, 1.0)), .24, .13, .009, .5, .74); f = math_('FRACT', math_('DIVIDE', Y, .13)); shade = math_('MULTIPLY', c, spread(noise(8), .92, 1.06)); high = math_('SUBTRACT', math_('SUBTRACT', 1, f), m_); depth = .03
    elif kind == 'slab': c, m_ = bricks(vec(X, Z), 1.23, .62, .012, .62, .93, 0); shade = math_('MULTIPLY', c, spread(noise(14), .95, 1.03)); high = math_('SUBTRACT', 1, m_)
    elif kind == 'stone': c, m_ = bricks(vec(side, Y), .55, .2, .012, .6, .86); shade = math_('MULTIPLY', c, spread(noise(12), .92, 1.05)); high = math_('SUBTRACT', 1, m_)
    elif kind == 'road': shade = math_('MULTIPLY', spread(noise(1.1), .94, 1.05), spread(noise(38, 2), .93, 1.06)); high = noise(45, 2); depth = .006; rough = .9
    elif kind == 'grass': shade = math_('MULTIPLY', spread(noise(.5), .93, 1.05), spread(noise(12, 4), .9, 1.06)); high = noise(18, 3); depth = .02; rough = .95; spec = .05
    elif kind == 'leaf': v = N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 9; L.new(geo.outputs['Position'], v.inputs['Vector']); shade = spread(v.outputs[0], 1.16, .72); high = math_('SUBTRACT', 1, v.outputs[0]); depth = .1; rough = .85; spec = .15
    elif kind == 'wood': w = noise(4); s = N.new('ShaderNodeTexWave'); s.inputs['Scale'].default_value = 3; s.inputs['Distortion'].default_value = 3; L.new(geo.outputs['Position'], s.inputs['Vector']); shade = spread(s.outputs[1], .88, 1.06)
    elif kind == 'louver': f = math_('FRACT', math_('MULTIPLY', Y, 12)); high = math_('SUBTRACT', 1, f); depth = .03; shade = math_('SUBTRACT', 1, math_('MULTIPLY', math_('GREATER_THAN', f, .8), .22))
    elif kind == 'roller': f = math_('FRACT', math_('MULTIPLY', Y, 14)); high = math_('SINE', math_('MULTIPLY', f, math.pi)); depth = .02; rough = .4; spec = .5
    elif kind == 'cloth': high = noise(40, 3); depth = .008; shade = spread(noise(6), .96, 1.03); rough = .9; spec = .1
    elif kind == 'fur': high = noise(30, 4); depth = .03; shade = spread(noise(14), .9, 1.06); rough = .95; spec = .05
    elif kind == 'hair': s = N.new('ShaderNodeTexWave'); s.inputs['Scale'].default_value = 9; s.inputs['Distortion'].default_value = 2; L.new(geo.outputs['Position'], s.inputs['Vector']); shade = spread(s.outputs[1], .85, 1.1); high = s.outputs[1]; depth = .01; rough = .55
    elif kind == 'gloss': rough = .18; spec = .4
    elif kind == 'metal': rough = .22; spec = .9
    elif kind == 'glass': g = math_('FRACT', math_('MULTIPLY', math_('ADD', X, math_('MULTIPLY', Y, .55)), .62)); shade = math_('ADD', .8, math_('MULTIPLY', math_('GREATER_THAN', g, .72), .45)); rough = .08; spec = .6
    elif kind == 'skin': rough = .6; spec = .25; b.inputs['Subsurface Weight'].default_value = .12; b.inputs['Subsurface Radius'].default_value = (.08, .03, .02)
    elif kind == 'glow': b.inputs['Emission Strength'].default_value = .55; L.new(att.outputs[0], b.inputs['Emission Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = spec if gloss else 0
    if kind == 'metal' and gloss: b.inputs['Metallic'].default_value = .55
    col = att.outputs[0]
    if shade is not None: mx = N.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; L.new(col, mx.inputs[0]); L.new(shade, mx.inputs['Scale']); col = mx.outputs[0]
    L.new(col, b.inputs['Base Color'])
    if high is not None: bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = depth; L.new(high, bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

def build(name, inks, white=(), cull=None, gloss=True):
    """Joins the waiting parts. inks: name to '#rrggbb'. white: inks that bake as light only, because the game colors them. cull(normal, centre, group): leave this face out."""
    me = bpy.data.meshes.new(name); kinds, names = [], []; V, F, S, M, I, G = [], [], [], [], [], []
    for bm, ink, surf, grp in parts:
        bm.normal_update(); bm.verts.index_update(); base = len(V); V += [v.co[:] for v in bm.verts]
        if surf not in kinds: kinds.append(surf)
        if ink not in names: names.append(ink)
        for f in bm.faces:
            n, c = f.normal, f.calc_center_median()
            if cull and cull(Vector((n.x, n.z, -n.y)), Vector((c.x, c.z, -c.y)), grp): continue
            F.append([base + v.index for v in f.verts]); S.append(f.smooth); M.append(kinds.index(surf)); I.append(names.index(ink)); G.append(grp)
        bm.free()
    parts.clear(); me.from_pydata(V, [], F); me.polygons.foreach_set('use_smooth', S); me.polygons.foreach_set('material_index', M)
    ink = me.attributes.new('ink', 'INT', 'FACE'); ink.data.foreach_set('value', I)
    dens = me.attributes.new('dens', 'FLOAT', 'FACE'); dens.data.foreach_set('value', [DENSITY.get(g, 1) for g in G])
    for layer, plain in (('true', ()), ('alb', white)):
        a = me.color_attributes.new(layer, 'FLOAT_COLOR', 'CORNER'); cols = [(.8, .8, .8, 1) if n in plain or plain == 'all' else (*lin(inks[n]), 1) for n in names]; data = []
        for p, i in zip(me.polygons, I): data += list(cols[i]) * p.loop_total
        a.data.foreach_set('color', data)
    for k in kinds: me.materials.append(surface(k, 'alb', gloss))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o['inks'] = names; w = o.modifiers.new('n', 'WEIGHTED_NORMAL'); w.weight = 80; w.keep_sharp = False; return o

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
