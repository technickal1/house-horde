# Tinsel Time's pictures: the tree (lights off and on), its star, the shine on an ornament, the snowy night and the icon.
#   python render.py <out folder> [names]     (Python with bpy, Blender's own module: pip install bpy)
# Then: python3 pack.py <out folder> ../../tinsel-time/art     Everything is modelled here; no outside models.
import bpy, math, random, sys, os
from mathutils import Vector, Euler
OUT = sys.argv[1]; WANT = sys.argv[2:]; os.makedirs(OUT, exist_ok=True)

def lin(h):
    f = lambda v: v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    return tuple(f(int(h[i:i+2], 16)/255) for i in (1, 3, 5))+(1,)
def studio(w, h, samples, clear=True, sky='#5a6bb0', power=.55):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.max_bounces = 4
    r.film_transparent = clear; r.resolution_x, r.resolution_y = w, h; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes['Background']; b.inputs[0].default_value = lin(sky); b.inputs[1].default_value = power; return s
def sun(power, colour, aim, soft=.3):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = lin(colour)[:3]; l.angle = soft; o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o); o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
def lamp(at, power, colour, size=.3):
    l = bpy.data.lights.new('lamp', 'POINT'); l.energy = power; l.color = lin(colour)[:3]; l.shadow_soft_size = size; o = bpy.data.objects.new('lamp', l); bpy.context.collection.objects.link(o); o.location = at
def camera(at, look, ortho=None, lens=40):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(c); bpy.context.scene.camera = c; c.location = at; c.rotation_euler = (Vector(look)-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.data.clip_end = 500; c.data.lens = lens
    if ortho: c.data.type = 'ORTHO'; c.data.ortho_scale = ortho
def shoot(name): bpy.context.scene.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('DONE', name, flush=True)
def paint(c, rough=.6, glow=0, metal=0, coat=0):
    m = bpy.data.materials.new('p'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(c); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if glow: b.inputs['Emission Color'].default_value = lin(c); b.inputs['Emission Strength'].default_value = glow
    return m
def wear(o, m, smooth=True):
    o.data.materials.append(m)
    if smooth:
        for f in o.data.polygons: f.use_smooth = True
    return o
def ball(at, size, m, detail=3): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, location=at); o = bpy.context.object; o.scale = size if hasattr(size, '__len__') else (size,)*3; return wear(o, m)
def cone(at, r1, r2, h, m, n=32, rot=(0, 0, 0)): bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=h, location=at, rotation=rot); return wear(bpy.context.object, m)
def soften(o, w, n=3): b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = n; return o
def box(at, size, m, turn=0, round=.05): bpy.ops.mesh.primitive_cube_add(size=1, location=at, rotation=(0, 0, turn)); o = bpy.context.object; o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False); wear(o, m); return soften(o, round)
def star(at, r, thick, m):
    v = []; pts = [(math.sin(i*math.pi/5)*(r if i % 2 == 0 else r*.48), math.cos(i*math.pi/5)*(r if i % 2 == 0 else r*.48)) for i in range(10)]
    v = [(x, 0, z) for x, z in pts]+[(0, -thick, 0), (0, thick, 0)]; f = [(i, (i+1) % 10, 10) for i in range(10)]+[((i+1) % 10, i, 11) for i in range(10)]
    me = bpy.data.meshes.new('star'); me.from_pydata(v, [], f); o = bpy.data.objects.new('star', me); bpy.context.collection.objects.link(o); o.location = at; me.materials.append(m); return soften(o, .02)

def fir(at, height, wide, greens, snow, n, seed=1, size=.34):
    """A tree of many soft sprigs, thick at the bottom, with snow on some of the tips."""
    rnd = random.Random(seed); shapes = []
    for m in greens+[snow]:
        bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=.3, radius2=.02, depth=1); o = bpy.context.object; o.data.transform(__import__('mathutils').Matrix.Translation((0, 0, .5))); wear(o, m); shapes.append(o.data); bpy.data.objects.remove(o)
    cone(Vector(at)+Vector((0, 0, height*.5)), wide*.8, .02, height*.94, greens[0])
    for i in range(n):
        t = 1-math.sqrt(rnd.random()); tier = (t*7) % 1; r = wide*(1-t)*(1.02-.28*tier); a = rnd.random()*math.tau; z = height*(.03+.95*t)
        d = Vector((math.cos(a), math.sin(a), -.42+rnd.uniform(-.2, .2))); o = bpy.data.objects.new('sprig', shapes[-1] if tier < .2 and rnd.random() < .5 else rnd.choice(shapes[:-1])); bpy.context.collection.objects.link(o)
        s = size*(.55+.6*(1-t)); o.location = Vector(at)+Vector((math.cos(a)*r*.82, math.sin(a)*r*.82, z)); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.scale = (s*.62, s*.62, s*rnd.uniform(.9, 1.25))

GREENS = ['#1f6b4a', '#2a7f55', '#18583f']
def tree(lit):
    s = studio(880, 1240, 56, power=.75 if lit else .6); sun(2.4, '#fff0dc', (.5, .9, -.8)); sun(1.3, '#9db4ff', (-.8, .4, -.4))
    fir((0, 0, .55), 5.1, 1.95, [paint(g, .75) for g in GREENS], paint('#eef4ff', .8), 3600)
    cone((0, 0, .3), .28, .24, .7, paint('#6b4128')); soften(cone((0, 0, .12), .55, .68, .62, paint('#a23304', .45, coat=.4), 48), .05)
    warm = paint('#ffc04d' if lit else '#ffd88a', .4, 1.5 if lit else .15)
    for i in range(74):                                        # one string of lights, winding up
        t = i/74; a = t*math.tau*6.3+.4; r = 1.95*(1-t)*.97+.06
        if math.sin(a) < .35: ball((math.cos(a)*r, math.sin(a)*r-.12, .72+4.85*t), .05, warm, 2)
    for x, y, c, rib, w, h, turn in [(-1.35, -.9, '#414bc1', '#fffdf6', .72, .6, .2), (1.3, -.95, '#fffdf6', '#a23304', .8, .52, -.25), (.62, -1.5, '#b0305a', '#ffd75e', .5, .42, .15), (-.55, -1.55, '#ffd75e', '#414bc1', .56, .34, -.1)]:
        box((x, y, h/2-.18), (w, w*.9, h), paint(c, .5, coat=.3), turn); box((x, y, h/2-.175), (w*.2, w*.92, h+.02), paint(rib, .4), turn, .01); box((x, y, h/2-.175), (w*1.02, w*.2, h+.02), paint(rib, .4), turn, .01)
        for k in (-1, 1): o = ball((x+k*.1, y, h-.12), (.12, .06, .085), paint(rib, .4), 3); o.rotation_euler = (0, k*.5, turn)
    if lit: lamp((0, -2.6, 2.2), 60, '#ffcf80', 1); lamp((0, -1, 5.7), 25, '#ffdf90', .4)
    camera((0, -30, 5.6), (0, 0, 2.86), 6.55); shoot('tree-on' if lit else 'tree-off')
def the_star(lit):
    s = studio(260, 260, 64, power=.9); sun(2.5, '#fff0dc', (.5, .9, -.8)); star((0, 0, 0), .95, .3, paint('#ffd75e' if lit else '#8d8877', .3, .55 if lit else 0, .35 if lit else .1)); camera((0, -20, 1.5), (0, 0, 0), 2.1); shoot('star-on' if lit else 'star-off')
def shine():                                                   # a clear glass ball's light and shade, laid over any color; the cap is solid
    s = studio(256, 304, 96, power=.8); sun(2.2, '#ffffff', (.6, .8, -.9), .1); g = paint('#ffffff', .12, coat=1); ball((0, 0, 0), 1, g, 6); camera((0, -20, 0), (0, 0, .19), 2.38); shoot('ball')
    s = studio(256, 304, 64, power=1); sun(2.5, '#fff0dc', (.6, .8, -.9)); gold = paint('#e0ab3e', .3, metal=.7); soften(cone((0, 0, 1.04), .25, .22, .24, gold, 40), .02); bpy.ops.mesh.primitive_torus_add(location=(0, 0, 1.24), rotation=(math.pi/2, 0, 0), major_radius=.1, minor_radius=.028); wear(bpy.context.object, gold); camera((0, -20, 0), (0, 0, .19), 2.38); shoot('cap')
def night():
    s = studio(1920, 1080, 72, False, '#1c2a5e', .75); w = s.world.node_tree; n, l = w.nodes, w.links; c = n.new('ShaderNodeTexCoord'); x = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB'); l.new(c.outputs['Generated'], x.inputs[0]); l.new(x.outputs[2], r.inputs[0]); l.new(r.outputs[0], n['Background'].inputs[0])
    e = r.color_ramp.elements; e[0].position = .0; e[0].color = lin('#5b64a8'); e[1].position = .34; e[1].color = lin('#141c46')
    sun(2.3, '#b9c8ff', (.6, .9, -.7), .2); rnd = random.Random(5); snow = paint('#e6eeff', .85); far = paint('#b9c8f2', .9)
    ball((0, 26, -21.4), (60, 30, 22), snow, 6); ball((-26, 62, -20), (44, 26, 24), far, 6); ball((30, 70, -22), (50, 26, 27.5), far, 6)
    dark = [paint(g, .8) for g in ['#1c5145', '#215f4c', '#174539']]; tip = paint('#dfe9ff', .85)
    for i, (px, py, h) in enumerate([(-15, 24, 4.6), (-11.6, 30, 5.4), (-18.5, 32, 6.4), (15.5, 23, 4.8), (18.8, 29, 6.2), (12, 34, 4.8), (-7, 38, 4.6), (6.5, 40, 4.4), (22, 24, 5)]):
        z = -21.4+22*math.sqrt(max(0, 1-(px/60)**2-((py-26)/30)**2)); fir((px, py, z-.25), h, h*.36, dark, tip, 700, i, h*.075)
    for px, py, k in [(2.2, 33, 1)]:
        z = .35; box((px, py, z+.8), (2.6, 2, 1.8), paint('#7a4a34', .8)); 
        for q in (-1, 1): o = box((px+q*.78, py, z+2.15), (2.15, 2.6, .2), snow, 0, .08); o.rotation_euler = (0, q*.72, 0)
        me = bpy.data.meshes.new('gable'); me.from_pydata([(px-1.2, py-.95, z+1.6), (px+1.2, py-.95, z+1.6), (px, py-.95, z+2.75), (px-1.2, py+.95, z+1.6), (px+1.2, py+.95, z+1.6), (px, py+.95, z+2.75)], [], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); o = bpy.data.objects.new('gable', me); bpy.context.collection.objects.link(o); me.materials.append(paint('#7a4a34', .8))
        glow = paint('#ffcf73', .5, 3.2); box((px-.65, py-1, z+.9), (.6, .1, .6), glow, 0, .02); box((px+.65, py-1, z+.9), (.6, .1, .6), glow, 0, .02); box((px+.8, py+.2, z+2.6), (.4, .4, 1), paint('#8d5a48')); lamp((px, py-2.6, z+.8), 160, '#ffc36b', .5)
    st = paint('#ffffff', .5, 2.2)
    for i in range(150): a = rnd.uniform(-.72, .72); u = rnd.uniform(.1, .52); d = Vector((math.sin(a), math.cos(a), u)).normalized()*220; ball(Vector((0, -6, 3.6))+d, rnd.choice([.16, .2, .3]), st, 1)
    ball((66, 190, 62), 7, paint('#fff6d8', .8, 1.0), 5); camera((0, -6, 3.6), (0, 30, 5.3), lens=32); shoot('night')
def icon():
    s = studio(1024, 1024, 64, False, '#24357a', 1); sun(2.6, '#fff0dc', (.5, .9, -.8)); fir((0, 0, .2), 4.3, 1.95, [paint(g, .75) for g in GREENS], paint('#eef4ff', .8), 2600, size=.38)
    for i, c in enumerate(['#414bc1', '#fffe30', '#ff488f', '#a1fffb', '#a23304', '#fffe30', '#ff488f', '#a1fffb']): x, z = [(-1.1, 1.05), (0, .9), (1.1, 1.1), (-.55, 1.9), (.62, 2.0), (-.3, 2.95), (.42, 3.05), (-.05, 3.75)][i]; ball((x, -1.95*(1-(z-.2)/4.3)-.12, z), .23, paint(c, .25, coat=1), 4)
    star((0, -.3, 4.6), .62, .2, paint('#ffd75e', .3, .5, .3)); camera((0, -30, 4.4), (0, 0, 2.55), 6.2); shoot('icon')
def wreath():                                                  # goes round a face: open in the middle, a bow at the bottom
    s = studio(900, 960, 64, power=.8); sun(2.6, '#fff0dc', (.5, .9, -.8)); sun(1.2, '#9db4ff', (-.8, .4, -.4)); rnd = random.Random(3); mats = [paint(g, .75) for g in GREENS]; tip = paint('#eef4ff', .8); gold = paint('#ffd75e', .25, coat=1); red = paint('#c42b34', .4, coat=.4)
    import mathutils; shapes = []
    for m in mats+[tip]: bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=.3, radius2=.02, depth=1); o = bpy.context.object; o.data.transform(mathutils.Matrix.Translation((0, 0, .5))); wear(o, m); shapes.append(o.data); bpy.data.objects.remove(o)
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=.13, rotation=(math.pi/2, 0, 0)); wear(bpy.context.object, mats[0])
    for i in range(1500):
        a = rnd.random()*math.tau; b = rnd.uniform(-2.0, 2.0); c = Vector((math.cos(a), 0, math.sin(a))); d = c*math.sin(b)*.8+Vector((0, -math.cos(b)*.7, 0))+Vector((-math.sin(a), 0, math.cos(a)))*.9
        o = bpy.data.objects.new('s', shapes[-1] if rnd.random() < .07 else rnd.choice(shapes[:-1])); bpy.context.collection.objects.link(o); o.location = c*(1+.1*math.sin(b))+Vector((0, -.1*math.cos(b), 0)); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); o.scale = (.1, .1, rnd.uniform(.16, .25))
    for i in range(11): a = -math.pi/2+(i+1)*math.tau/12; ball((math.cos(a)*1.02, -.3, math.sin(a)*1.02), .085, gold if i % 2 else red, 4)
    for k in (-1, 1):
        o = ball((k*.26, -.36, -1.04), (.26, .1, .17), red, 4); o.rotation_euler = (0, -k*.25, 0); o = box((k*.15, -.32, -1.29), (.13, .05, .42), red, 0, .02); o.rotation_euler = (0, -k*.35, 0)
    ball((0, -.42, -1.05), (.1, .09, .1), red, 4); camera((0, -20, 0), (0, 0, -.08), 2.86); shoot('wreath')
JOBS = {'tree-off': lambda: tree(False), 'tree-on': lambda: tree(True), 'star': lambda: (the_star(False), the_star(True)), 'shine': shine, 'night': night, 'wreath': wreath, 'icon': icon}
for k, f in JOBS.items():
    if not WANT or k in WANT: f()
