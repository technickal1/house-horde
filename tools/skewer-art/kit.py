# The shared workshop for every Skewer Crew picture: one camera, one set of lamps, one kind of paint, and a few simple shapes to build with.
# X goes right, Z goes up, and the camera looks from -Y, a little from above. Everything is rendered by render.py.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

TILT = math.radians(20)        # how far above the counter the camera sits: the same for every sprite

def lin(h):                    # '#rrggbb' to the light values Blender wants, so a colour on screen is the colour written down
    f = lambda v: v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5))+(1,)

def studio(samples=40):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.cycles.max_bounces = 4; s.cycles.transparent_max_bounces = 12; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin('#efe9ff'); bg.inputs[1].default_value = .6
    def sun(name, power, colour, aim, soft):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = power; l.color = lin(colour)[:3]; l.angle = soft
        o = bpy.data.objects.new(name, l); s.collection.objects.link(o); o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    sun('key', 2.15, '#fff1da', (.55, .9, -1), .35)     # the lantern in front, upper left
    sun('rim', 1.5, '#ffc98a', (-.8, -.9, -.35), .2)     # the warm street behind
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'
    return s

def shoot(s, path, w, h, width, mid=(0, 0)):            # width = how many units fit across; mid = what is in the middle (x, z)
    cam = s.camera; s.render.resolution_x, s.render.resolution_y = w, h; cam.data.ortho_scale = width*max(1, h/w); cam.data.clip_end = 200
    cam.location = Vector((mid[0], 0, mid[1]))+Vector((0, -math.cos(TILT), math.sin(TILT)))*50; cam.rotation_euler = (math.pi/2-TILT, 0, 0)
    s.render.filepath = path; bpy.ops.render.render(write_still=True)

# ---------- paint ----------
_paint = {}
def paint(colour, rough=.5, glow=0, alpha=1, metal=0, bars=None, bar_colour='#2b1a14', shine=.5):
    """A plain coat of colour. bars = grill marks burnt into it: a list of angles in degrees."""
    key = (colour, rough, glow, alpha, metal, tuple(bars or ()), bar_colour, shine)
    if key in _paint and _paint[key] in list(bpy.data.materials): return _paint[key]
    m = bpy.data.materials.new('p'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(colour); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha
    b.inputs['Specular IOR Level'].default_value = shine
    if glow: b.inputs['Emission Color'].default_value = lin(colour); b.inputs['Emission Strength'].default_value = glow
    if bars:
        g = n.new('ShaderNodeNewGeometry'); total = None
        def math_(op, a, x=None, c=None):
            q = n.new('ShaderNodeMath'); q.operation = op
            for i, v in enumerate((a, x, c)):
                if v is None: continue
                if isinstance(v, (int, float)): q.inputs[i].default_value = v
                else: l.new(v, q.inputs[i])
            return q.outputs[0]
        sep = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], sep.inputs[0])
        for a, gap, wide, off in bars:
            r = math.radians(a); u = math_('ADD', math_('MULTIPLY', sep.outputs[0], math.cos(r)), math_('MULTIPLY', sep.outputs[2], math.sin(r)))
            t = math_('ABSOLUTE', math_('SUBTRACT', math_('FRACT', math_('DIVIDE', math_('ADD', u, off+50*gap), gap)), .5))
            on = math_('LESS_THAN', t, wide/gap/2); total = on if total is None else math_('MAXIMUM', total, on)
        mix = n.new('ShaderNodeMix'); mix.data_type = 'RGBA'; l.new(total, mix.inputs['Factor']); mix.inputs[6].default_value = lin(colour); mix.inputs[7].default_value = lin(bar_colour); l.new(mix.outputs[2], b.inputs['Base Color'])
    _paint[key] = m; return m
def as_paint(p): return p if not isinstance(p, str) else paint(p)

# ---------- shapes ----------
def finish(o, p, smooth=True):
    o.data.materials.clear(); o.data.materials.append(as_paint(p))
    for f in o.data.polygons: f.use_smooth = smooth; f.material_index = 0
    return o
def put(o, at=(0, 0, 0), rot=(0, 0, 0), size=(1, 1, 1)):
    o.location = at; o.rotation_euler = [math.radians(a) for a in rot]; o.scale = size if hasattr(size, '__len__') else (size,)*3; return o
def apply(o):                                            # bake the place, turn and size into the mesh
    bpy.context.view_layer.update(); o.data.transform(o.matrix_basis); o.matrix_basis = Matrix(); o.data.update(); return o
def ball(at, size, p, rot=(0, 0, 0), detail=4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1); return finish(apply(put(bpy.context.object, at, rot, size)), p)
def box(at, size, p, rot=(0, 0, 0), round=.06, steps=3):
    bpy.ops.mesh.primitive_cube_add(size=1); o = apply(put(bpy.context.object, size=size))
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(round, min(size)*.49); b.segments = steps; bake(o); return finish(apply(put(o, at, rot)), p)
def rod(at, r, h, p, rot=(0, 0, 0), top=None, round=.04, sides=40):   # a cylinder or a cone, standing up
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r if top is None else top, depth=h); o = bpy.context.object
    if round: b = o.modifiers.new('b', 'BEVEL'); b.width = round; b.segments = 3; b.angle_limit = .6; bake(o)
    return finish(apply(put(o, at, rot)), p)
def ring(at, r, thick, p, rot=(0, 0, 0), size=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=thick, major_segments=48, minor_segments=14); return finish(apply(put(bpy.context.object, at, rot, size)), p)
def tube(points, r, p, ends=None):                       # a soft line through points; ends = thickness at each point
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; c.resolution_u = 12; c.use_fill_caps = True
    s = c.splines.new('NURBS'); s.points.add(len(points)-1); s.use_endpoint_u = True; s.order_u = min(4, len(points))
    for i, q in enumerate(points): s.points[i].co = (*q, 1); s.points[i].radius = ends[i] if ends else 1
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); only(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; finish(o, p)
    for q, k in ((points[0], ends[0] if ends else 1), (points[-1], ends[-1] if ends else 1)):
        if k > .15: ball(q, r*k, p, detail=3)
    return o
def bent(points, r, p):                                  # straight pieces with round corners, for zigzags
    for a, b in zip(points, points[1:]): tube([a, b], r, p)
def lathe(profile, p, at=(0, 0, 0), rot=(0, 0, 0), sides=48): # [(radius, height), ...] spun round
    me = bpy.data.meshes.new('l'); v = [(r*math.cos(2*math.pi*i/sides), r*math.sin(2*math.pi*i/sides), z) for r, z in profile for i in range(sides)]
    f = [(j*sides+i, j*sides+(i+1) % sides, (j+1)*sides+(i+1) % sides, (j+1)*sides+i) for j in range(len(profile)-1) for i in range(sides)]
    me.from_pydata(v, [], f); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    return finish(apply(put(o, at, rot)), p)
def flat(outline, thick, p, at=(0, 0, 0), rot=(0, 0, 0), round=.05): # an outline (x, z) pulled into a plump cookie facing the camera
    c = bpy.data.curves.new('f', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = max(.001, thick/2-round); c.bevel_depth = round; c.bevel_resolution = 4
    s = c.splines.new('POLY'); s.points.add(len(outline)-1); s.use_cyclic_u = True
    for i, (x, z) in enumerate(outline): s.points[i].co = (x, z, 0, 1)
    o = bpy.data.objects.new('f', c); bpy.context.collection.objects.link(o); only(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.data.transform(Matrix.Rotation(math.pi/2, 4, 'X'))
    finish(apply(put(o, at, rot)), p); sharp(o); return o
def sharp(o, angle=.7):
    only(o); bpy.ops.object.shade_smooth_by_angle(angle=angle); bake(o); return o
def only(o):
    for q in bpy.context.selected_objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def bake(o):
    only(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return o
def join(objs):
    for q in bpy.context.selected_objects: q.select_set(False)
    for q in objs: q.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); return bpy.context.object
def melt(objs, p, grain=.035, soft=6):                   # several shapes become one soft body
    o = join(objs) if len(objs) > 1 else objs[0]; r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = grain; bake(o)
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = soft; s.factor = .6; bake(o); return finish(o, p)
def copy(o):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); return c
def cut(o, at, away, cap):                               # slice a closed shape with a plane, throw the `away` side out, and paint the new face
    b = bmesh.new(); b.from_mesh(o.data); r = bmesh.ops.bisect_plane(b, geom=list(b.verts)+list(b.edges)+list(b.faces), plane_co=at, plane_no=away, clear_outer=True)
    e = [g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)]
    if e:
        o.data.materials.append(as_paint(cap)); new = bmesh.ops.triangle_fill(b, edges=e, use_beauty=True)
        for f in new['geom']:
            if isinstance(f, bmesh.types.BMFace): f.material_index = len(o.data.materials)-1; f.smooth = False
    b.to_mesh(o.data); b.free(); return o
def touch(x, z, back=0):                                 # the first thing a finger pushing in from the front would touch at (x, z)
    bpy.context.view_layer.update(); hit, at, normal, *_ = bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(), Vector((x, -20, z)), Vector((0, 1, 0)))
    return (at+Vector((0, back, 0)), normal) if hit else (Vector((x, 0, z)), Vector((0, -1, 0)))
def turn(objs, rot, around=(0, 0, 0)):                   # turn a group in place
    m = Matrix.Translation(around) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Translation([-a for a in around])
    for o in objs: o.data.transform(m); o.data.update()
def move(objs, by, size=1):
    for o in objs: o.data.transform(Matrix.Translation(by) @ Matrix.Scale(size, 4)); o.data.update()
def everything(): return [o for o in bpy.context.scene.objects if o.type == 'MESH']
class new:                                               # with new() as made: ... -> made.list holds what was built inside
    def __enter__(self): self.was = set(o.name for o in bpy.context.scene.objects); self.list = []; return self
    def __exit__(self, *a): self.list += [o for o in bpy.context.scene.objects if o.name not in self.was and o.type == 'MESH']
