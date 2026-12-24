"""Bakes light, shadow and surface into textures, and writes shapes.  blender -b --factory-startup --python bake.py -- <out folder> cast|street1|street2|street3 [samples]
The street and the truck are baked in full, sun and all, so a TV only has to copy pixels. People and wheels turn, so they get soft sky light only and the game adds the sun."""
import bpy, sys, os, math, json, time, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import kit, models as D
from mathutils.bvhtree import BVHTree
out, what, *more = sys.argv[sys.argv.index('--') + 1:]; samples = int(more[0]) if more else 96; SIZE = 2048; BRIGHT = 1.6   # the game multiplies by this again
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; t0 = time.time()
CAMS = [P(0, 2.6 + d * .36, .8 + d * .93) for d in (27, 36, 48, 85)] + [P(s * 6, 2.6 + 36 * .36, 34) for s in (1, -1)]

def lights(sun, sky, color):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = sky
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = sun; s.angle = .08; s.color = (1, .92, .78); o = bpy.data.objects.new('sun', s); o.rotation_euler = P(-7, 13, 12).to_track_quat('Z', 'Y').to_euler(); bpy.context.collection.objects.link(o); return w, s, o
def camera(at): c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = P(0, 2.6 + 36 * .36, 34) + at; o.rotation_euler = P(0, .36, .93).to_track_quat('Z', 'Y').to_euler(); S.camera = o; return o
def floor(ink, y): bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, y)); o = bpy.context.object; m = bpy.data.materials.new('f'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*lin(ink), 1); o.data.materials.append(m); return o

def seen(o):
    """Which faces the game's camera can ever see: turned toward it, and not all behind something."""
    me = o.data; V = [v.co.copy() for v in me.vertices]; tree = BVHTree.FromPolygons(V, [p.vertices[:] for p in me.polygons]); keep = []
    for p in me.polygons:
        ok = False; c, n = p.center, p.normal; pts = [c] + [c.lerp(V[i], k) for i in p.vertices[:8] for k in (.85, .45)] + [c.lerp((V[a] + V[b]) / 2, .6) for a, b in p.edge_keys[:8]]
        for cam in CAMS:
            if n.dot((cam - c).normalized()) < .01: continue
            for q in pts:
                d = cam - q; L = d.length; d.normalize()
                if tree.ray_cast(q + d * .02, d, L)[0] is None: ok = True; break
            if ok: break
        keep.append(ok)
    return keep
def buried(o):
    """Which faces are wholly inside another part of the same model."""
    me = o.data; V = [v.co.copy() for v in me.vertices]; tree = BVHTree.FromPolygons(V, [p.vertices[:] for p in me.polygons]); up = Vector((.137, .211, .968)).normalized()
    def inside(q):
        n = 0
        for _ in range(40):
            hit, normal, _i, _d = tree.ray_cast(q, up)
            if hit is None: break
            n += 1 if normal.dot(up) > 0 else -1; q = hit + up * 1e-4
        return n > 0
    return [all(inside(q + p.normal * 2e-3) for q in [p.center] + [p.center.lerp(V[i], .97) for i in p.vertices]) for p in me.polygons]
def unwrap(objs, keeps):
    """One texture for all: big things flat, islands sized by how much of the screen they get."""
    bpy.ops.object.select_all(action='DESELECT')
    for o, keep in zip(objs, keeps): o.data.uv_layers.new(name='uv'); o.data.polygons.foreach_set('select', keep); o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.mesh_select_mode = (False, False, True); S.tool_settings.use_uv_select_sync = False
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o, keep in zip(objs, keeps):
        uv = o.data.uv_layers['uv'].uv; dens = o.data.attributes['dens'].data; big = o.get('dens', 1)
        for p, k in zip(o.data.polygons, keep):
            f = dens[p.index].value * big
            for i in p.loop_indices: uv[i].vector = uv[i].vector * f if k else (0, 0)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=1.6 / SIZE, margin_method='FRACTION', shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('bake', SIZE, SIZE, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Non-Color'; img.generated_color = (0, 0, 0, 0)
def bake(o, n):
    for m in o.data.materials:
        N = m.node_tree.nodes; t = N.get('bake') or N.new('ShaderNodeTexImage'); t.name = 'bake'; t.image = img; N.active = t
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = n; S.cycles.use_denoising = False; S.cycles.max_bounces = 3; S.cycles.sample_clamp_indirect = 2; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False
    B = S.render.bake; B.view_from = 'ACTIVE_CAMERA'; B.margin = 3; B.margin_type = 'EXTEND'; B.use_clear = False
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='COMBINED', use_clear=False)
def shape(o, keep, white, normals):
    """Triangles with shared corners, ready for the game."""
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers['uv'].uv; ink = me.attributes['ink'].data; names = list(o['inks']); used = {n: i + 1 for i, n in enumerate(x for x in names if x in white)}
    at, pos, uvs, nor, col, idx = {}, [], [], [], [], []; big = max(max(abs(c) for c in v.co) for v in me.vertices); k = 32000 / big
    for t in me.loop_triangles:
        if not keep[t.polygon_index]: continue
        c = used.get(names[ink[t.polygon_index].value], 0)
        for l in t.loops:
            v = me.vertices[me.loops[l].vertex_index].co; n = me.corner_normals[l].vector; u = uv[l].vector; key = (round(v.x * k), round(v.z * k), round(-v.y * k), round(u.x * 65535), round(u.y * 65535), *((round(n.x * 40), round(n.z * 40), round(-n.y * 40)) if normals else ()), c)
            if key not in at: at[key] = len(at); pos += key[:3]; uvs += [max(0, min(65535, q)) for q in key[3:5]]; nor += [round(n.x * 127), round(n.z * 127), round(-n.y * 127)] if normals else []; col.append(c)
            idx.append(at[key])
    n = len(at); print('SHAPE', o.name, n, 'corners', len(idx) // 3, 'triangles', flush=True)
    raw = np.array(pos, '<i2').tobytes() + np.array(uvs, '<u2').tobytes() + np.array(idx, '<u4' if n > 65535 else '<u2').tobytes() + np.array(nor, 'i1').tobytes() + np.array(col, 'u1').tobytes()
    import base64; return [n, len(idx), 1 / k, list(used), int(normals), base64.b64encode(raw).decode()]
def save(shapes, name):
    a = np.empty(SIZE * SIZE * 4, 'f4'); img.pixels.foreach_get(a); a = a.reshape(SIZE, SIZE, 4)[::-1]; np.save(f'{out}/{name}.npy', a.astype('f2')); json.dump(shapes, open(f'{out}/{name}.json', 'w')); print('DONE', name, round(time.time() - t0), 's', 'covered', round(float((a[..., 3] > 0).mean()), 2), flush=True)

if what.startswith('street'):
    WHITE = tuple(f'wall{i}' for i in range(5)) + ('grass', 'far'); kit.LOD[0] = .55; D.street(int(what[-1])); o = build(what, D.INK, white=WHITE); keep = seen(o); print('faces', len(keep), 'seen', sum(keep), round(time.time() - t0), 's', flush=True)
    lights(3.7, .68, (.62, .78, 1)); camera(P(0, 0, 0)); unwrap([o], [keep]); print('unwrapped', round(time.time() - t0), flush=True); bake(o, samples); save({what: shape(o, keep, WHITE, False)}, what)
else:
    WHITE = ('paint', 'paint2'); LIST = [('truck', D.truck, .8, 1.5), ('nozzle', D.nozzle, .8, 1), ('gunarm', D.gunarm, .6, 1), ('wheel', lambda: (D.wheel(0, .001), [p[0].transform(Matrix.Translation(P(0, -.33, 0))) for p in kit.parts]), .8, 1.2), ('crew', D.crew, .62, 1.5), ('boot', D.boot, .6, 1), ('planter', D.planter, .55, .9), ('room', D.room, .6, .9), ('cloud', D.cloud, 1, .2), ('steam', D.steam, .7, .4)]
    LIST += [(f'folk{i}', lambda i=i: D.folk(i), .55, 1.15) for i in range(12)] + [(f'arm{i}', lambda i=i: D.arm(f'a{i}' if D.FOLK[i][0] in ('cat', 'dog') else f'c{i}', f'c{i}' if D.FOLK[i][0] in ('cat', 'dog') else f'a{i}', D.FOLK[i][0] in ('cat', 'dog')), .6, 1) for i in range(12)]
    objs = []
    for name, f, lod, dens in LIST: kit.LOD[0] = lod; f(); o = build(name, D.INK, white=WHITE); o['dens'] = dens; objs.append(o)
    keeps = [seen(o) if o.name == 'truck' else [not (b or (o.name in ('room', 'cloud') and p.normal.y > .3)) for p, b in zip(o.data.polygons, buried(o))] for o in objs]; unwrap(objs, keeps); print('unwrapped', round(time.time() - t0), flush=True)
    w, sun, so = lights(3.7, .68, (.62, .78, 1)); camera(P(0, 0, 0)); g = floor('#6b7180', -.05)
    for o in objs: o.hide_render = True
    for o in objs:
        full = o.name in ('truck', 'cloud', 'planter', 'room'); b = w.node_tree.nodes['Background']; sun.energy = 3.7 if full else 0; b.inputs[0].default_value = (.62, .78, 1, 1) if full else (1, 1, 1, 1); b.inputs[1].default_value = .68 if full else 1; g.location.z = -.05 if o.name in ('truck', 'crew') or o.name.startswith('folk') else -3
        o.hide_render = False; bake(o, samples); o.hide_render = True
    shapes = {o.name: shape(o, k, WHITE, True) for o, k in zip(objs, keeps)}
    kit.LOD[0] = .9; D.flame(); o = build('flame', D.INK, white=('f0', 'f1', 'f2')); u = o.data.uv_layers.new(name='uv').uv; [setattr(q, 'vector', (0, 0)) for q in u]; shapes['flame'] = shape(o, [True] * len(o.data.polygons), ('f0', 'f1', 'f2'), True); save(shapes, 'cast')
