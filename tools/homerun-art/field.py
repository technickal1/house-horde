# The backyard ballpark, once for wide screens and once for tall ones. Ground is z = 0, home plate is (0, 0), second base is far away on +Y.
# The page places everybody with the same camera, so its numbers are written next to the picture (render.py).
from kit import *
import bpy
BASES = [(0, 0), (3.7, 3.1), (0, 6.2), (-3.7, 3.1)]
#         where it stands          looks at        how far it sees up and down, picture size
CAMERAS = {'wide': ((0, -8.6, 7.7), (0, 3.62, 0), 42, (2400, 1080)), 'tall': ((0, -11.6, 14.6), (0, 4.4, 0), 50, (1100, 1900))}

def slab(points, z, p):                                  # a flat patch of ground
    me = bpy.data.meshes.new('s'); me.from_pydata([(x, y, z) for x, y in points], [], [tuple(range(len(points)))]); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); return finish(o, p, False)
def disc(x, y, r, z, p, ry=None): return slab([(x+r*math.cos(a*math.pi/32), y+(ry or r)*math.sin(a*math.pi/32)) for a in range(64)], z, p)
def fence_y(x): return 13.6-(abs(x)/10.5)**2*3.4
def tree(x, y, s, c):
    rod((x, y, 1.1*s), .22*s, 2.2*s, '#5d4a4c', top=.16*s); random.seed(int(x*7+y))
    melt([ball((x+random.uniform(-.8, .8)*s, y+random.uniform(-.5, .5)*s, (2.6+random.uniform(-.5, 1.0))*s), random.uniform(.75, 1.05)*s, c, detail=3) for _ in range(8)], paint(c, rough=.95, shine=.1), .12*s, 3)
def house(x, y, w, h, wall, roof, turnby=0):
    with new() as m:
        box((0, 0, h/2), (w, 2.6, h), paint(wall, rough=.9), round=.05); r = rod((0, 0, h+.72), w*.8, 1.6, paint(roof, rough=.9), top=w*.1, sides=4, rot=(0, 0, 45), round=.04); r.data.transform(Matrix.Diagonal((1, .72, 1, 1)))
        for q in (-.28, .28): box((q*w, -1.31, h*.58), (w*.2, .08, h*.34), paint('#ffdf9c', glow=.75), round=.02); box((q*w, -1.35, h*.58), (.05, .06, h*.34), '#f4ead9', round=.01); box((q*w, -1.36, h*.4), (w*.25, .14, .07), '#f4ead9', round=.02)
        box((0, -1.31, h*.3), (w*.15, .1, h*.56), '#6f5560', round=.03)
        box((w*.27, .2, h+1.0), (.34, .34, 1.2), '#a08688', round=.03)
    turn(m.list, (0, 0, turnby)); move(m.list, (x, y, 0))
def yard():
    grass = [paint('#67a05c', rough=1, shine=.05), paint('#5b9453', rough=1, shine=.05)]; dirt = paint('#d8c3a5', rough=1, shine=.05); chalk = paint('#fffaf0', rough=1, shine=.05)
    slab([(-60, -30), (60, -30), (60, 60), (-60, 60)], -.02, grass[1])
    for i in range(-14, 14, 2): slab([(i*1.6, -16), (i*1.6+1.6, -16), (i*1.6+1.6, 26), (i*1.6, 26)], -.01, grass[0])
    def path(a, b, w): d = (Vector(b)-Vector(a)).normalized(); n = Vector((-d.y, d.x))*w; return [tuple(Vector(a)+n), tuple(Vector(a)-n), tuple(Vector(b)-n), tuple(Vector(b)+n)]
    for i in range(4): slab(path(BASES[i], BASES[(i+1) % 4], .52), .004+.001*i, dirt); disc(*BASES[i], .95 if i else 2.35, .009+.001*i, dirt, None if i else 1.75)
    disc(0, 3.1, .95, .014, dirt)
    for i in (1, 3): slab(path(BASES[0], (BASES[i][0]*3.1, BASES[i][1]*3.1), .045), .02, chalk)
    for x, y in BASES[1:]: box((x, y, .06), (.62, .62, .14), paint('#ffffff', rough=.8), rot=(0, 0, 45), round=.05)
    o = flat([(-.36, .1), (.36, .1), (.36, -.2), (0, -.5), (-.36, -.2)], .1, paint('#ffffff', rough=.8), round=.03); o.data.transform(Matrix.Translation((0, .1, .05)) @ Matrix.Rotation(-math.pi/2, 4, 'X'))
    picket, rail = paint('#fbf3e6', rough=.9), paint('#e3d6cc', rough=.9); x = -16.0
    first = box((0, 0, .55), (.3, .09, 1.1), picket, round=.03)
    while x < 16: q = copy(first); q.data.transform(Matrix.Translation((x, fence_y(x), 0))); x += .42
    bpy.data.objects.remove(first)
    for z in (.35, .85): tube([(a, fence_y(a)+.1, z) for a in range(-16, 17, 2)], .06, rail)
    random.seed(9); hedge = ['#4b7f50', '#417348', '#568b58']
    for i in range(22): ball((-15.5+i*1.5, fence_y(-15.5+i*1.5)+1.3, .5), (random.uniform(.9, 1.3), .8, random.uniform(.8, 1.15)), paint(hedge[i % 3], rough=1, shine=.05), detail=3)
    house(-9.5, 19, 5.2, 2.7, '#c7b4c4', '#7d6684', -6); house(1.2, 21.5, 4.8, 2.5, '#d6c0b4', '#8c6f72'); house(10.8, 19.4, 5.6, 2.8, '#bdb6cc', '#6d6488', 6); house(-19.5, 18, 5, 2.6, '#d2bfb6', '#85696e', -12); house(20.5, 18, 5, 2.6, '#cbb8c0', '#7b6680', 12)
    for x, y, s, c in ((-14.4, 15.6, 1.15, '#4f8a57'), (-4.4, 17.6, 1.05, '#5a9560'), (5.6, 17.8, 1.1, '#4b8453'), (15.2, 15.4, 1.2, '#579160'), (-22, 13, 1.3, '#4b8453'), (22, 13, 1.25, '#4f8a57')): tree(x, y, s, c)
def light(s):                                            # late afternoon: long soft shadows to the right
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o)
    def sun(power, colour, aim, soft):
        l = bpy.data.lights.new('l', 'SUN'); l.energy = power; l.color = lin(colour)[:3]; l.angle = soft; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.rotation_euler = Vector(aim).to_track_quat('-Z', 'Y').to_euler()
    sun(3.0, '#ffe2b8', (.75, .55, -.95), .06); s.world.node_tree.nodes['Background'].inputs[0].default_value = lin('#d9ddff'); s.world.node_tree.nodes['Background'].inputs[1].default_value = .62
def shoot_field(s, name, path, scale=1):
    at, to, fov, (w, h) = CAMERAS[name]; cam = s.camera; cam.data.type = 'PERSP'; cam.data.sensor_fit = 'VERTICAL'; cam.data.angle_y = math.radians(fov); cam.data.clip_end = 300
    cam.location = at; cam.rotation_euler = (Vector(to)-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, int(100*scale)
    s.render.filepath = path; bpy.context.view_layer.update(); bpy.ops.render.render(write_still=True)
    d = (Vector(to)-Vector(at)).normalized()             # for the page: camera place, its tilt, and its focal length in picture heights
    return dict(y=at[1], z=at[2], tilt=round(math.atan2(-d.z, d.y), 5), f=round(.5/math.tan(math.radians(fov)/2), 5), w=w, h=h)
