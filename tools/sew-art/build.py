"""Sew Many's art, made in Blender:  pip install bpy pillow numpy;  python3 build.py [samples]
Sews twelve little cushions (one fabric for each number, fabrics.py), a cream felt label for the number, the linen they lie
on and the icon, lights them all the same way from the upper left, and writes sew-many/art and sew-many/icons."""
import math, os, sys, tempfile
import bpy, numpy as np
from PIL import Image
import fabrics
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../sew-many'); T = tempfile.mkdtemp(); SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 64
SIZE = 192  # pixels of one patch in the sheet

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
S.view_settings.view_transform = 'Standard'; S.render.film_transparent = True; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
W = S.world = bpy.data.worlds.new('w'); W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (1, .97, .93, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .62
def lamp(at, power, size):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = power; d.size = size; o = bpy.data.objects.new('l', d); S.collection.objects.link(o); o.location = at
    o.rotation_euler = (-__import__('mathutils').Vector(at)).to_track_quat('-Z', 'Y').to_euler()
lamp((-3, 3, 5), 190, 2.2)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; C = bpy.data.objects.new('c', cam); S.collection.objects.link(C); C.location = (0, 0, 8); S.camera = C


def image(a, name):
    f = os.path.join(T, name + '.png'); Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(f); return bpy.data.images.load(f)
def material(name, img=None, color=(1, 1, 1), fuzz=.3, bump=.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .85; b.inputs['Sheen Weight'].default_value = fuzz
    if img: t = N.new('ShaderNodeTexImage'); t.image = img; L.new(t.outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*[((c + .055) / 1.055) ** 2.4 if c > .04 else c / 12.92 for c in color], 1)
    if bump: n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 60; u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; L.new(n.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
    return m
def sheet(name, height, mat, n=120, half=1.0, shape=None):
    """A square of cloth whose height is height(x, y); shape bends the outline."""
    V, F, U = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = -1 + 2 * i / n, -1 + 2 * j / n; X, Y = shape(x, y) if shape else (x, y); V.append((X * half, Y * half, height(x, y))); U.append(((X + 1) / 2, (Y + 1) / 2))
    for j in range(n):
        for i in range(n): a = j * (n + 1) + i; F.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); uv = me.uv_layers.new()
    for l in me.loops: uv.data[l.index].uv = U[l.vertex_index]
    me.polygons.foreach_set('use_smooth', [True] * len(F)); me.materials.append(mat); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def rounded(r):
    """Squeezes a square into one with round corners of radius r."""
    def f(x, y):
        m = max(abs(x), abs(y))
        if m == 0: return 0, 0
        a = math.atan2(y, x); c, s = abs(math.cos(a)), abs(math.sin(a)); d = 1 / max(c, s); px, py = c * d, s * d
        if px > 1 - r and py > 1 - r:  # inside a corner: where this ray meets the round
            k = 1 - r; b = k * (c + s); d = b + math.sqrt(max(0, b * b - 2 * k * k + r * r))
        return math.cos(a) * d * m, math.sin(a) * d * m
    return f
def stitches(points, mat, long=.075, thick=.017, z=.0):
    """Short rounded threads along a closed line of (x, y, angle, z)."""
    out = []
    for x, y, a, h in points:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=(x, y, h + z)); o = bpy.context.object; o.scale = (long / 2, thick, thick); o.rotation_euler[2] = a; o.data.materials.append(mat); bpy.ops.object.shade_smooth(); out.append(o)
    return out

def puff(x, y):
    d = 1 - max(abs(x), abs(y)); e = min(1, d / .12); c = (1 - abs(x) ** 3) * (1 - abs(y) ** 3)
    seam = .05 * math.exp(-((d - .13) / .035) ** 2)
    wrinkle = .012 * math.sin(9 * math.atan2(y, x) + 3 * x) * max(0, 1 - d * 2.2) * min(1, d * 9)
    return .12 * math.sqrt(max(0, 1 - (1 - e) ** 2)) + .2 * c ** .8 * min(1, d / .3) - seam + wrinkle
def ring(n_side=8, at=.87):
    P = []
    for s in range(4):
        for i in range(n_side):
            t = -at + 2 * at * (i + .5) / n_side; x, y, a = [(t, at, 0), (at, -t, math.pi / 2), (-t, -at, 0), (-at, t, math.pi / 2)][s]; P.append((x * .96, y * .96, a, puff(x, y)))
    return P
white = material('thread', color=(1, .97, .88)); red = material('red', color=(.76, .2, .16)); felt = material('felt', color=(1, .965, .87), fuzz=.6, bump=.35); under = lambda x, y: .3 + .05 * min(1, (1 - max(abs(x), abs(y))) / .1)
clothmat = [material(f'f{k}', image(fabrics.cloth(k), f'c{k}')) for k in range(12)]
patch = sheet('patch', puff, clothmat[0], half=.96, shape=rounded(.2)); seams = stitches(ring(), white)
label = sheet('label', under, felt, half=.68, shape=lambda x, y: (lambda p: (p[0], p[1] * .84))(rounded(.62)(x, y)))

def shoot(name, w, h=None, scale=2.0, clear=True):
    S.render.film_transparent = clear; S.render.resolution_x = w; S.render.resolution_y = h or w; cam.ortho_scale = scale; S.render.filepath = os.path.join(T, name); bpy.ops.render.render(write_still=True); return Image.open(os.path.join(T, name + '.png')).convert('RGBA')
def show(things, on):
    for o in things: o.hide_render = not on

# twelve patches and the label by itself, in one sheet
atlas = Image.new('RGBA', (SIZE * 4, SIZE * 4)); show([label], False)
for k in range(12):
    patch.data.materials[0] = clothmat[k]; atlas.paste(shoot(f'p{k}', SIZE), (k % 4 * SIZE, k // 4 * SIZE))
show([patch] + seams, False); show([label], True); atlas.paste(shoot('label', SIZE), (0, 3 * SIZE))
os.makedirs(os.path.join(OUT, 'art'), exist_ok=True); atlas.save(os.path.join(OUT, 'art/patches.webp'), quality=88, method=6)

# the linen: plain blue-gray cloth with soft folds and quilting lines
n = 512; y, x = np.mgrid[0:n, 0:n]; rng = np.random.default_rng(4); t = (.5 + .25 * np.sin(x * np.pi / 2) + .25 * np.sin(y * np.pi / 2) + .10 * (rng.random((n, 1)) + rng.random((1, n)) - 1))[..., None]
linen = material('linen', image(np.clip(fabrics.rgb('#54708a') * (.88 + .2 * t), 0, 1), 'linen'))
fold = lambda x, y: .035 * math.sin(3 * x + 2 * y + math.sin(4 * y)) + .02 * math.sin(7 * y - 3 * x) - .06 * (math.exp(-((((x + y) * 3) % 1 - .5) / .05) ** 2) + math.exp(-((((x - y) * 3) % 1 - .5) / .05) ** 2))
show([label], False); cloth = sheet('cloth', fold, linen, n=300, half=2.4); shoot('linen', 1280, 1280, 4.0, False).convert('RGB').save(os.path.join(OUT, 'art/linen.webp'), quality=72, method=6)

# the icon: four patches being sewn together with a thick red thread
cloth.location.z = -.05; copies = []
def put(k, x, y):
    for o in [patch, *seams]:
        c = o.copy(); c.data = o.data.copy() if o is patch else o.data; c.hide_render = False; c.location.x += x; c.location.y += y; S.collection.objects.link(c); copies.append(c)
        if o is patch: c.data.materials[0] = clothmat[k]
for k, x, y in [(0, -1, 1), (2, 1, 1), (4, -1, -1), (0, 1, -1)]: put(k, x, y)
P = [(-1 + 2 * i / 9, 1 - 2 * i / 9) for i in range(10)]
copies += stitches([(x, y, -math.pi / 4, .42) for x, y in P], red, long=.24, thick=.075)
icon = shoot('icon', 1024, scale=4.5, clear=False).convert('RGB')
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
for s in (192, 512): icon.resize((s, s), Image.LANCZOS).save(os.path.join(OUT, f'icons/icon-{s}.png'), optimize=True)
print('done', {f: os.path.getsize(os.path.join(OUT, f)) for f in ('art/patches.webp', 'art/linen.webp', 'icons/icon-512.png')})
