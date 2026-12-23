# The same Leap Street models made the Blender way: real wheels, round logs and leaves, softened boxes. For comparing with the Blockbench ones.
# Run: blender -b --factory-startup --python build-street-blender.py -- outdir
import bpy, bmesh, math, sys, os
from mathutils import Matrix, Vector, noise
OUT = sys.argv[sys.argv.index('--')+1]; os.makedirs(OUT, exist_ok=True)
INK, GLASS, TYRE, HUB, STEEL, LAMP, TAIL, CREAM, WOOD = '#2b2b38', '#26364a', '#1e1e26', '#c8c8d0', '#8a8a96', '#fff3a0', '#ff3344', '#f2f2ea', '#8a5a33'
TURN = Matrix.Rotation(math.pi/2, 4, 'X')                 # the game is y up, Blender is z up
parts = []
def lin(h): return [((v/12.92) if v <= .04045 else ((v+.055)/1.055)**2.4) for v in (int(h[i:i+2], 16)/255 for i in (1, 3, 5))]
def mat(c):
    if c in bpy.data.materials: return bpy.data.materials[c]
    m = bpy.data.materials.new(c); m.use_nodes = True; h = {'paint': '#ff00ff', 'paint2': '#b400b4'}.get(c, c)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*lin(h), 1); return m
def done(bm, col, at, rot=None, flat=False):
    if rot: bm.transform(rot.to_4x4())
    bm.transform(Matrix.Translation(at)); bm.transform(TURN); me = bpy.data.meshes.new('part'); bm.to_mesh(me); bm.free(); me.materials.append(mat(col))
    for p in me.polygons: p.use_smooth = not flat
    if not flat: me.set_sharp_from_angle(angle=math.radians(40))
    o = bpy.data.objects.new('part', me); bpy.context.scene.collection.objects.link(o); parts.append(o)
def box(x, y, z, w, h, d, col, r=.05, seg=2, taper=1):     # a softened box; taper narrows its top
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Diagonal((w, h, d, 1)))
    for v in bm.verts:
        if v.co.y > 0: v.co.x *= taper; v.co.z *= taper
    if r: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(w, h, d)*.45), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    done(bm, col, (x, y, z))
def tube(x, y, z, r, length, col, axis='z', n=12, r2=None, soft=0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=length)
    if soft: bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z) < 1e-5], offset=soft, segments=1, affect='EDGES')
    done(bm, col, (x, y, z), {'z': None, 'x': Matrix.Rotation(math.pi/2, 3, 'Y'), 'y': Matrix.Rotation(-math.pi/2, 3, 'X')}[axis])
def ball(x, y, z, sx, sy, sz, col, sub=2, rough=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts: v.co *= 1+rough*noise.noise(v.co*2.1+Vector((x, y, z))); v.co = Vector((v.co.x*sx, v.co.y*sy, v.co.z*sz))
    done(bm, col, (x, y, z), flat=bool(rough))
def wheels(xs):
    for x in xs:
        for s in (1, -1): tube(x, .17, s*.36, .17, .14, TYRE, n=14, soft=.02); tube(x, .17, s*.437, .085, .02, HUB, n=10)
def hero():
    for s in (1, -1):
        box(s*.16, .08, -.02, .2, .16, .31, '#3a3a48', .06); tube(s*.35, .34, -.01, .055, .22, '#d65f18', 'y', 10); ball(s*.35, .2, -.02, .075, .075, .085, '#ffd23f')
        ball(s*.12, .58, -.285, .06, .07, .025, '#7ff0ff'); tube(s*.325, .57, 0, .09, .05, '#ffd23f', 'x', 14, soft=.015)
    box(0, .27, 0, .54, .28, .44, '#d65f18', .1, 3); box(0, .57, 0, .62, .42, .54, '#f07a2a', .12, 3); box(0, .57, -.262, .5, .25, .05, INK, .02)
    box(0, .43, .31, .38, .34, .17, '#ffd23f', .06, 3); box(0, .4, .395, .24, .14, .03, '#2ec4b6', .012); box(0, .6, .3, .26, .06, .13, '#d9a81f', .025)
    tube(.13, .86, .06, .02, .22, INK, 'y', 8); ball(.13, 1.0, .06, .075, .075, .075, '#ff4466')
def car():
    box(0, .22, 0, 1.54, .16, .8, 'paint2', .05); box(0, .38, 0, 1.52, .28, .82, 'paint', .09, 3); box(-.1, .66, 0, .92, .32, .72, GLASS, .06, 2, .86); box(-.1, .825, 0, .8, .08, .64, 'paint', .035); box(-.1, .66, 0, .1, .31, .735, 'paint', .015, 1, .9)
    for s in (1, -1): box(s*.77, .23, 0, .09, .11, .74, STEEL, .035); ball(.755, .41, s*.27, .035, .07, .085, LAMP); box(-.76, .41, s*.27, .05, .1, .17, TAIL, .02, 1)
    wheels((-.46, .46))
def truck():
    box(-.02, .27, 0, 2.4, .12, .66, '#4a4a58', .02, 1); box(-.37, .74, 0, 1.66, .84, .84, CREAM, .05); box(-.37, .74, 0, 1.68, .15, .86, 'paint', .02, 1); box(.84, .5, 0, .68, .46, .82, 'paint', .1, 3)
    box(.8, .82, 0, .56, .28, .74, GLASS, .05, 2, .88); box(.78, .965, 0, .54, .08, .7, 'paint', .035); box(.7, .82, 0, .1, .27, .76, 'paint', .015, 1, .92); box(1.2, .24, 0, .09, .13, .8, STEEL, .035)
    for s in (1, -1): ball(1.17, .42, s*.28, .035, .065, .09, LAMP); box(-1.21, .34, s*.3, .05, .1, .16, TAIL, .02, 1)
    wheels((-.84, -.4, .82))
def log3():
    tube(0, -.13, 0, .34, 2.94, WOOD, 'x', 16, soft=.03)
    for s in (1, -1): tube(s*1.475, -.13, 0, .29, .03, '#d9b07a', 'x', 16); tube(s*1.495, -.13, 0, .14, .02, '#b98a55', 'x', 12)
    for x in (-.5, .5): tube(x, -.13, 0, .352, .07, '#6e4426', 'x', 16)
    ball(-.95, .17, .1, .18, .05, .13, '#5aa53a'); tube(.9, .2, -.1, .06, .14, '#7a4c2a', 'y', 8)
def tree(): tube(0, .22, 0, .13, .44, WOOD, 'y', 10); ball(0, .68, 0, .46, .36, .46, '#37983c', 2, .25); ball(.03, 1.08, 0, .34, .28, .34, '#46ad42', 2, .25); ball(.05, 1.34, -.03, .2, .16, .2, '#5cc251', 2, .25)
def pine():
    tube(0, .16, 0, .11, .34, WOOD, 'y', 10)
    for y, r, h, c in ((.5, .46, .5, '#24703a'), (.82, .35, .45, '#2d7d3f'), (1.12, .24, .42, '#24703a')): tube(0, y, 0, r, h, c, 'y', 14, r2=r*.12)
def rock(): ball(0, .16, 0, .4, .26, .34, '#9a9aa6', 2, .5); ball(-.06, .36, .02, .24, .16, .22, '#b4b4be', 2, .5); ball(.29, .09, .2, .14, .12, .14, '#8a8a96', 1, .4)
def train():
    box(4.85, .32, 0, 3.3, .14, .88, '#ffd23f', .03); tube(4.6, .86, 0, .42, 2.8, '#2a9d8f', 'x', 20, soft=.05); tube(6.2, .78, 0, .4, .4, '#1f7a6e', 'x', 20, soft=.05); box(5.75, 1.3, 0, 1, .5, .78, GLASS, .05); box(5.75, 1.57, 0, 1.12, .1, .86, '#2a9d8f', .04); box(5.75, .8, 0, 1, .9, .84, '#2a9d8f', .06)
    for k in (-1, 1): box(5.75+k*.46, 1.36, 0, .1, .36, .82, '#2a9d8f', .02)
    for x in (3.6, 4.5): tube(x, .86, 0, .432, .07, '#ffd23f', 'x', 20)
    tube(4.1, 1.4, 0, .15, .32, INK, 'y', 14); tube(4.1, 1.57, 0, .2, .08, '#ffd23f', 'y', 14); tube(6.42, .78, 0, .13, .06, LAMP, 'x', 14); box(6.52, .22, 0, .14, .22, .9, STEEL, .04)
    for x in (3.7, 4.75, 5.8):
        for s in (1, -1): tube(x, .18, s*.36, .2, .12, TYRE, n=14, soft=.02)
    for x in (1.55, -1.5, -4.75):
        box(x, .74, 0, 2.9, .86, .84, CREAM, .06); box(x, .54, 0, 2.93, .15, .87, '#e8423f', .02, 1); box(x, 1.21, 0, 2.84, .12, .72, '#c9c9c0', .05)
        for k in (-1, 0, 1): box(x+k*.87, .92, 0, .64, .27, .87, GLASS, .03)
        for k in (-1.05, -.75, .75, 1.05):
            for s in (1, -1): tube(x+k, .15, s*.36, .15, .1, TYRE, n=12)
    for x in (3.12, .02, -3.12): box(x, .34, 0, .3, .1, .2, STEEL, .02, 1)
for name in ('hero', 'car', 'truck', 'log3', 'tree', 'pine', 'rock', 'train'):
    bpy.ops.wm.read_factory_settings(use_empty=True); parts.clear(); globals()[name]()
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); parts[0].name = name
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', export_yup=True); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{name}.blend', compress=True)
