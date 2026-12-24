"""A quick picture of the models, in Blender's own light.  blender -b --python look.py -- out.png street|truck|people [floors]"""
import bpy, sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit, models as D
out, what, *more = sys.argv[sys.argv.index('--') + 1:]; bpy.ops.wm.read_factory_settings(use_empty=True)
def sky(strength=.75):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.62, .78, 1, 1); b.inputs[1].default_value = strength
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 3.4; s.angle = .09; s.color = (1, .92, .78); o = bpy.data.objects.new('sun', s); o.rotation_euler = (P(-7, 13, 12)).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(o)
sky(); n = int(more[0]) if more else 2; objs = []
def show(o, x=0, y=0, z=0, ry=0, s=1): o.location = P(x, y, z); o.rotation_euler = (0, 0, math.radians(ry)); o.scale = (s, s, s); return o
def make(name, f, *a): f(*a); o = build(name, D.INK); print(name, tris(o)); return o
if what == 'street':
    make('street', D.street, n)
    show(make('truck', D.truck), 0, 0, 3.1); show(make('nozzle', D.nozzle), -1.35, 2.28, 3); show(make('crew', D.crew), -4.5, 0, 5.2, 160); 
    cam, at, lens = (0, 2.6 + 34 * .36, 34 * .93), (0, 2.6, .8), 26
elif what == 'truck': make('truck', D.truck); show(make('nozzle', D.nozzle), -1.35, 2.28, -.1); cam, at, lens = (2.5, 4.2, 11), (0, 1.1, 0), 24
else:
    for i in range(12): show(make(f'folk{i}', D.folk, i), (i - 5.5) * .95, 0, 0)
    for k in range(4): show(make(f'crew{k}', D.crew), -3 + k * 1.6, 0, 1.6, (0, 60, 180, 330)[k]); [show(make('b', D.boot), -3 + k * 1.6 + s * .15, .5, 1.6, (0, 60, 180, 330)[k]) for s in (1, -1)]
    show(make('tree', D.tree), 5, 0, -.6); show(make('tall', D.tall), -7, 0, -.6); show(make('planter', D.planter), 4.5, 0, 1.6); cam, at, lens = (0, 5, 16), (0, .9, .5), 26
bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -.06)); 
m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.25, .5, .15, 1); bpy.context.object.data.materials.append(m)
c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = P(*cam); o.rotation_euler = (P(*at) - P(*cam)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(lens); c.clip_end = 500
s = bpy.context.scene; s.camera = o; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 1280, 720; s.view_settings.view_transform = 'Standard'; s.render.filepath = out; bpy.ops.render.render(write_still=True)
