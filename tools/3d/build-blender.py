# Biscuit the Hare in Blender. Run: blender -b --factory-startup --python build-blender.py -- runner-spec.json outdir [light]
# 'light' builds the same runner with fewer sides and no details too small to see from the couch, for the TV.
import bpy, bmesh, json, math, sys, os
from mathutils import Vector, Quaternion, Matrix, Euler
from mathutils.bvhtree import BVHTree
SPEC, OUT, *MORE = sys.argv[sys.argv.index('--')+1:]
LITE = 'light' in MORE; D = lambda full, light: light if LITE else full; NAME = 'biscuit-light' if LITE else 'biscuit'
S = json.load(open(SPEC)); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
G2B = lambda p: Vector((p[0], -p[2], p[1]))            # game (Y up, +Z front) -> Blender (Z up, -Y front)
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
P={k:lin(v) for k,v in S['palette'].items()}
def mixc(a,b,t): t=min(1,max(0,t)); return tuple(P[a][i]*(1-t)+P[b][i]*t for i in range(3))
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
fur=lambda v: mixc('fur','furDark',.85*sm(.02,-.2,v[2]))        # darker down the back

V=[];F=[];FC=[];FM=[];W=[]                              # verts, faces, face colour, face material, weights
def add(vs,fs,col,wt,mat=0):                             # col(i) -> palette name or function of a vertex
    if not (callable(col) and getattr(col,'faces',0)): col=(lambda c:lambda i:c)(col)
    o=len(V); V.extend(vs)
    W.extend([wt(v) if callable(wt) else {wt:1.0} for v in vs])
    for i,f in enumerate(fs):
        F.append([o+k for k in f]); FC.append([c(vs[k]) if callable(c) else P[c] for c in [col(i)] for k in f]); FM.append(mat)
def blend(hi,lo,y,r):                                   # smooth joint between two bones around height y
    def f(v):
        t=min(1,max(0,(v[1]-(y-r))/(2*r))); t=t*t*(3-2*t); return {hi:t,lo:1-t} if 0<t<1 else ({hi:1.0} if t>=1 else {lo:1.0})
    return f
def ring(c,rx,rz,n,e=2.0,axis='y',ph=0):
    out=[]
    for i in range(n):
        a=ph+2*math.pi*i/n; ca,sa=math.cos(a),math.sin(a)
        x=math.copysign(abs(ca)**(2/e),ca)*rx; z=math.copysign(abs(sa)**(2/e),sa)*rz
        out.append((c[0]+x,c[1],c[2]+z) if axis=='y' else (c[0]+x,c[1]+z,c[2]) )
    return out
def loft(rings,n,col,wt,e=2.0,axis='y',cap=(True,True),mat=0,ph=0):
    """rings: (cx,cy,cz,rx,rz[,colour of the band above it]); a zero-radius ring becomes a pole."""
    vs=[];fs=[];cs=[];prev=None;flip=(axis=='y')
    for k,r in enumerate(rings):
        cur=[len(vs)] if r[3]==0 else list(range(len(vs),len(vs)+n))
        vs+= [tuple(r[:3])] if r[3]==0 else ring(r[:3],r[3],r[4],n,e,axis,ph)
        if prev:
            c=rings[k-1][5] if len(rings[k-1])>5 else col
            for i in range(n):
                j=(i+1)%n
                if len(prev)==1: f=[prev[0],cur[i],cur[j]]
                elif len(cur)==1: f=[prev[i],cur[0],prev[j]]
                else: f=[prev[i],cur[i],cur[j],prev[j]]
                fs.append(f if flip else f[::-1]); cs.append(c)
        prev=cur if True else None
        if k==0 and cap[0] and len(cur)>1: fs.append(cur if flip else cur[::-1]); cs.append(rings[0][5] if len(rings[0])>5 else col)
    if cap[1] and len(prev)>1: fs.append(prev[::-1] if flip else prev); cs.append(rings[-1][5] if len(rings[-1])>5 else col)
    pick=lambda i:cs[i]; pick.faces=1; add(vs,fs,pick,wt,mat); return vs,fs
def ball(c,r,n,m,col,wt,e=2.0,mat=0,top=1,bot=-1):
    rs=[]
    for k in range(m+1):
        t=-math.pi/2+math.pi*k/m; y=math.sin(t)
        q=math.cos(t); rs.append((c[0],c[1]+r[1]*y,c[2],0 if k in(0,m) else r[0]*q,0 if k in(0,m) else r[2]*q))
    return loft(rs,n,col,wt,e,mat=mat)
def tube(path,rad,n,col,wt,closed=False,mat=0,sq=1.0):  # sweep a circle along points
    vs=[];fs=[];m=len(path);pv=[Vector(p) for p in path]
    for i,p in enumerate(pv):
        a=pv[(i-1)%m] if closed or i else p; b=pv[(i+1)%m] if closed or i<m-1 else p
        d=(b-a).normalized(); up=Vector((0,0,1)) if abs(d.z)<.8 else Vector((0,1,0)); s=d.cross(up).normalized(); u=s.cross(d)
        rr=rad(i/(m-1)) if callable(rad) else rad
        for k in range(n):
            t=2*math.pi*k/n; vs.append(tuple(p+s*math.cos(t)*rr+u*math.sin(t)*rr*sq))
    for i in range(m if closed else m-1):
        for k in range(n):
            a=i*n+k;b=i*n+(k+1)%n;c=((i+1)%m)*n+(k+1)%n;d=((i+1)%m)*n+k; fs.append([a,b,c,d])
    if not closed: fs+= [list(range(n))[::-1], [(m-1)*n+k for k in range(n)]]
    add(vs,fs,col,wt,mat)

# ---- head: a soft bean, wider at the cheeks -----------------------------------------------------
HC=(0,.845,0)
head_r=D([(-1,0),(-.92,.45),(-.68,.82),(-.30,1.03),(.06,1.04),(.42,.90),(.76,.61),(1,0)],[(-1,0),(-.80,.72),(-.36,1.04),(.14,1.05),(.62,.76),(1,0)])
hv,hf=loft([(0,HC[1]+.195*y,.006*(1-y),.222*q,.198*q) for y,q in head_r],D(16,10),fur,'head',2.1,ph=math.pi/D(16,10))
def surface(vs,fs):                                     # lets flat features hug a curved form
    bvh=BVHTree.FromPolygons([Vector(v) for v in vs],fs)
    def f(x,y,off,front=1):
        h=bvh.ray_cast(Vector((x,y,2*front)),Vector((0,0,-front))); return (x,y,h[0].z+off*front) if h[0] else (x,y,0)
    return f
on_head=surface(hv,hf)
def patch(out,off,col,centre=None,dome=0,bone='head',on=None,rings=1):
    on=on or on_head; c=centre or (sum(p[0] for p in out)/len(out),sum(p[1] for p in out)/len(out)); n=len(out); vs=[];fs=[]
    for k in range(rings):
        t=1-k/rings; vs+=[on(c[0]+(p[0]-c[0])*t,c[1]+(p[1]-c[1])*t,off+dome*(1-t*t)) for p in out]
        if k: fs+=[[(k-1)*n+i,(k-1)*n+(i+1)%n,k*n+(i+1)%n,k*n+i] for i in range(n)]
    vs.append(on(c[0],c[1],off+dome)); o=(rings-1)*n; fs+=[[o+i,o+(i+1)%n,rings*n] for i in range(n)]
    add(vs,fs,col,bone)
ell=lambda cx,cy,rx,ry,n,ph=0:[(cx+rx*math.cos(ph+2*math.pi*i/n),cy+ry*math.sin(ph+2*math.pi*i/n)) for i in range(n)]
for s in(1,-1):
    patch(ell(s*.088,.875,.046,.060,D(12,8)),.009,'white',dome=.010)
    patch(ell(s*.080,.872,.027,.040,D(10,6)),.0185,'ink',dome=.004)
    patch(ell(s*.080+.010,.890,.009,.012,D(5,3)),.0255,'white')
    b=[(-.046,.004),(0,.017),(.044,.0),(.040,-.016),(0,.001),(-.040,-.012)]
    patch([(s*.092+x,.955+y+.010*(x*s)*10*-.1) for x,y in b][::-1],.010,'earTip',dome=.006)
    if not LITE: patch(ell(s*.155,.795,.026,.017,7),.007,'cheek',dome=.003)
ball((0,.782,.175),(.082,.056,.058),D(10,7),D(5,4),'cream','head')                     # muzzle
ball((0,.822,.226),(.026,.019,.018),D(6,4),D(4,2),'nose','head')
on_muz=surface(*(lambda n,m:([(.082*math.cos(-math.pi/2+math.pi*k/m)*math.cos(2*math.pi*i/n),.782+.056*math.sin(-math.pi/2+math.pi*k/m),.175+.058*math.cos(-math.pi/2+math.pi*k/m)*math.sin(2*math.pi*i/n)) for k in range(m+1) for i in range(n)],[[k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i] for k in range(m) for i in range(n)]))(20,10))
patch([(-.05,.790),(-.025,.779),(0,.784),(.025,.779),(.05,.790),(.036,.758),(0,.745),(-.036,.758)][::-1],.004,'mouth',(0,.768),on=on_muz)
for s in(1,-1): x=s*.0105; add([(x+dx,y,.2415+dz) for dx,y,dz in[(-.0092,.784,0),(.0092,.784,0),(.0092,.757,-.004),(-.0092,.757,-.004)]],[[3,2,1,0]],'white','head')
for k,(a,ln) in enumerate(D([(-.5,.05),(0,.075),(.5,.05)],[(0,.075)])):                     # a windswept tuft between the ears
    p=Vector((a*.05,1.03,-.01)); tube([p,p+Vector((a*.05,ln*.6,-.03)),p+Vector((a*.06,ln*.7,-.09))],lambda t:.026*(1-t)+.003,D(4,3),fur,'head')
# ears: cupped, pink inside, dark tips, two bones each so they can stream, flop and flip
for s,n1,n2 in((1,'earL1','earL2'),(-1,'earR1','earR2')):
    prof=D([(0,.030),(.14,.050),(.34,.062),(.52,.062),(.72,.052),(.88,.034),(1,0)],[(0,.032),(.26,.062),(.54,.066),(.80,.048),(1,0)]); m=D(7,5); vs=[];cs=[]
    cen=lambda t:Vector((s*(.082+.070*t),.985+.46*t,-.012-.018*t))
    wt=blend(n2,n1,1.20,.055)
    earcol=lambda v:mixc('fur','earTip',sm(1.33,1.43,v[1]))
    rs=[(*cen(t),w,w*.42) for t,w in prof]; loft(rs,m,earcol,wt,2.0,cap=(False,False))
    ins=[]; tt=D([.10,.30,.52,.74,.92],[.12,.54,.90])
    for t in tt:
        w=.036*math.sin(math.pi*(.12+.80*t))**.7; c=cen(t); R=[q[1] for q in prof]; wd=float(__import__('numpy').interp(t,[q[0] for q in prof],R))*.42
        ins+=[(c.x-w,c.y,c.z+wd*.80+.004),(c.x,c.y,c.z+wd+.003),(c.x+w,c.y,c.z+wd*.80+.004)]
    fs=[];
    for k in range(len(tt)-1):
        for i in(0,1): o=k*3+i; fs.append([o,o+1,o+4,o+3])
    add(ins,fs,'pink',wt)

# ---- body, belly, tail ----------------------------------------------------------------------------
bl=blend('chest','hips',.42,.05)
bv,bf=loft(D([(0,.232,0,0,0),(0,.252,0,.098,.09),(0,.32,0,.160,.142),(0,.40,0,.170,.150),(0,.50,0,.150,.132),(0,.60,0,.112,.10),(0,.69,0,.07,.07)],[(0,.232,0,0,0),(0,.29,0,.150,.135),(0,.40,0,.176,.156),(0,.52,0,.148,.130),(0,.69,0,.07,.07)]),D(12,9),fur,bl,2.1,cap=(False,False))
on_body=surface(bv,bf); patch(ell(0,.415,.108,.140,D(12,8)),D(.013,.02),'cream',dome=.004,bone=bl,on=on_body,rings=D(2,1))
ball((0,.300,-.180),(.066,.064,.060),D(8,6),D(6,4),'white','tail')
if not LITE: ball((.018,.338,-.200),(.034,.032,.032),5,3,'white','tail'); ball((-.026,.288,-.222),(.034,.034,.030),5,3,'white','tail')

for L,s in(('L',1),('R',-1)):
    a,f,l,sh,ft=[n+L for n in('arm','fore','leg','shin','foot')]
    arm=[(s*.118,.628,0,.034,.036),(s*.142,.585,0,.044,.044),(s*.158,.525,0,.040,.040),(s*.165,.49,0,.038,.038),(s*.170,.455,0,.038,.038),(s*.174,.42,0,.040,.040)]
    loft(D(arm,[arm[0],arm[1],arm[3],arm[5]])[::-1],D(7,5),fur,blend(a,f,.49,.04),cap=(False,True))
    loft([(s*.174,.432,0,.044,.046),(s*.177,.40,.004,.054,.058),(s*.178,.362,.006,.046,.052),(s*.178,.335,.006,0,0)][::-1],D(8,6),'cream',f)
    if not LITE: tube([(s*.170,.405,.03),(s*.163,.385,.07)],lambda t:.024-.008*t,5,'cream',f)
    loft([(s*.082,.325,0,.070,.074),(s*.087,.255,0,.064,.068),(s*.088,.205,0,.050,.052),(s*.09,.150,0,.046,.046)][::-1],D(8,6),fur,blend(l,sh,.205,.035),cap=(False,False))
    bc='boot'+L
    loft(D([(s*.09,.050,-.014,.054,.062),(s*.09,.095,-.006,.056,.062),(s*.09,.135,0,.064,.068,'cream'),(s*.09,.158,0,.066,.070,'cream'),(s*.09,.156,0,.046,.048)],[(s*.09,.050,-.014,.056,.064),(s*.09,.128,0,.062,.066,'cream'),(s*.09,.160,0,.068,.072,'cream'),(s*.09,.158,0,.044,.046)]),D(9,6),bc,blend(sh,ft,.085,.03),cap=(False,False))
    loft(D([(s*.092,.060,-.078,.04,.032),(s*.092,.064,-.02,.064,.054),(s*.095,.060,.055,.072,.050),(s*.098,.054,.112,.058,.036),(s*.098,.048,.145,0,0)],[(s*.092,.060,-.078,.046,.036),(s*.094,.062,.03,.074,.054),(s*.098,.050,.145,0,0)]),D(9,6),bc,ft,2.3,axis='z')
    sole=[(s*.095+x,z) for x,z in[(.055,-.082),(.076,.0),(.076,.09),(.036,.152),(-.036,.152),(-.076,.09),(-.076,.0),(-.055,-.082)] if not LITE or abs(x)!=.076 or z]; n=len(sole)
    add([(x,.026,z) for x,z in sole]+[(x,0,z) for x,z in sole],[list(range(n))[::-1],[n+i for i in range(n)]]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)],'sole',ft)

# ---- cape: the player's colour (material "team") with this runner's stripes, a star, a knotted collar ----------
TOP,LEN=.665,.325
def capew(v):
    y=v[1]; st=lambda m,r:min(1,max(0,(y-(m-r))/(2*r))); k=st(.635,.03); a=st(.54,.04); b=st(.44,.04)
    w={'chest':k,'cape1':(1-k)*a,'cape2':(1-k)*(1-a)*b,'cape3':(1-k)*(1-a)*(1-b)}; return {n:x for n,x in w.items() if x>1e-4}
wid=lambda t:.100+.125*t**.75
def cz(u,y): t=max(0,(TOP-y)/LEN); return -.092-.118*t**.75+.045*u*u*(1-.5*t)+.012*t*math.cos(u*math.pi*3)
NX,NY=D(8,4),8; back=[];front=[]
for j in range(NY+1):
    for i in range(NX+1):
        u=2*i/NX-1; y=TOP-LEN*j/NY; t=j/NY; z=cz(u,y); yy=y-(.012 if j==NY and i%2 else 0)
        back.append((u*wid(t),yy,z-.006)); front.append((u*wid(t)*.985,y+(.004 if j==NY else 0),z+.016))
q=lambda i,j:j*(NX+1)+i; n=len(back)
def quads(js): return [[q(i,j),q(i+1,j),q(i+1,k),q(i,k)] for j,k in js for i in range(NX)]
teamrows=D([(0,1),(1,2),(2,3),(3,4),(4,5),(6,7)],[(0,2),(2,5),(6,7)]); white=[(5,6),(7,8)]
def sub(vs,fs):                                         # keep only the vertices a strip uses
    ids=sorted({k for f in fs for k in f}); m={k:i for i,k in enumerate(ids)}; return [vs[k] for k in ids],[[m[k] for k in f] for f in fs]
add(*sub(back,quads(teamrows)),'white',capew,1); add(*sub(back,quads(white)),'cream',capew,0)
CI=D([0,2,4,6,8],[0,2,4]); JI=[0,2,4,6,8]                          # the inside is rarely seen, so it gets half the detail
inn=[front[q(i,j)] for j in JI for i in CI]; m=len(CI); add(inn,[[a*m+b+m,a*m+b+m+1,a*m+b+1,a*m+b] for a in range(4) for b in range(m-1)],'white',capew,1)
star=[(math.sin(math.pi*k/5)*(.066 if k%2==0 else .030),.560+math.cos(math.pi*k/5)*(.066 if k%2==0 else .030)) for k in range(10)]
def cape_at(x,y): return (x,y,cz(x/wid((TOP-y)/LEN),y)-.017)
add([cape_at(*p) for p in star]+[cape_at(0,.560)],[[i,(i+1)%10,10] for i in range(10)],'cream',capew)
K=D(11,8); tube([(math.cos(2*math.pi*i/K)*.098,.668-.012*math.sin(2*math.pi*i/K),math.sin(2*math.pi*i/K)*.094) for i in range(K)],.024,D(5,3),'white','chest',True,1)
ball((0,.650,.108),(.032,.027,.024),D(6,4),D(4,2),'white','chest',mat=1)
for s in(1,-1): tube([(s*.012,.645,.112),(s*.046,.588,.135)],lambda t:.013+.012*t,D(4,3),'white','chest',mat=1,sq=.6)

# ---- into Blender: mesh, materials, colours, rig --------------------------------------------------
me=bpy.data.meshes.new('Biscuit'); me.from_pydata([G2B(v) for v in V],[],F); me.validate(clean_customdata=False)
ob=bpy.data.objects.new('Biscuit',me); scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
assert len(me.polygons)==len(F), (len(me.polygons),len(F))
def mat(name,base):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=.75; b.inputs['Metallic'].default_value=0
    vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='Color'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1
    mx.inputs[7].default_value=(*base,1); nt.links.new(vc.outputs[0],mx.inputs[6]); nt.links.new(mx.outputs[2],b.inputs['Base Color']); return m
me.materials.append(mat('body',(1,1,1))); me.materials.append(mat('team',P['team']))
col=me.color_attributes.new('Color','FLOAT_COLOR','CORNER')
for p in me.polygons:
    p.material_index=FM[p.index]; p.use_smooth=True
    for n_,li in enumerate(p.loop_indices): col.data[li].color=(*FC[p.index][n_],1)
# outward normals, island by island, then crisp edges only where the form turns sharply
bm=bmesh.new(); bm.from_mesh(me); bm.normal_update(); bm.to_mesh(me); bm.free()
me.set_sharp_from_angle(angle=math.radians(52))
# contact shading baked by Cycles into the vertex colours, so it costs the TV nothing
scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=48; scene.world=bpy.data.worlds.new('w'); scene.world.light_settings.distance=.16
ao=me.color_attributes.new('AO','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=ao
bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
ao=me.color_attributes['AO']; col=me.color_attributes['Color']; acc={}
for l in me.loops: acc.setdefault(l.vertex_index,[]).append(ao.data[l.index].color[0])
flat={'eye'}
for p in me.polygons:
    for li in p.loop_indices:
        a=acc[me.loops[li].vertex_index]; a=sum(a)/len(a); k=.62+.38*min(1,a*1.12); c=col.data[li].color
        col.data[li].color=(c[0]*k,c[1]*k*(.985 if k<.9 else 1),c[2]*(k*.96+.04),1)
me.color_attributes.remove(ao); me.color_attributes.active_color=me.color_attributes['Color']; me.color_attributes.render_color_index=0

arm=bpy.data.armatures.new('Rig'); rig=bpy.data.objects.new('Rig',arm); scene.collection.objects.link(rig)
ob.select_set(False); rig.select_set(True); bpy.context.view_layer.objects.active=rig; bpy.ops.object.mode_set(mode='EDIT')
TAIL={'hips':(0,.42,0),'chest':(0,.64,0),'head':(0,.98,0),'tail':(0,.30,-.24),'earL2':(.152,1.445,-.03),'earR2':(-.152,1.445,-.03),'foreL':(.178,.36,0),'foreR':(-.178,.36,0),'footL':(.09,.045,.11),'footR':(-.09,.045,.11),'cape3':(0,.34,-.215)}
kids={}
for b,(pa,pv) in S['bones'].items(): kids.setdefault(pa,[]).append(b)
for b,(pa,pv) in S['bones'].items():
    e=arm.edit_bones.new(b); e.head=G2B(pv); t=TAIL.get(b) or S['bones'][kids[b][0]][1]; e.tail=G2B(t)
    if pa: e.parent=arm.edit_bones[pa]
bpy.ops.object.mode_set(mode='OBJECT')
for i,w in enumerate(W):
    for b,x in w.items():
        if x>0: (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([i],x,'REPLACE')
ob.parent=rig; m=ob.modifiers.new('Rig','ARMATURE'); m.object=rig

# ---- animation: the shared keys, turned from game axes into each bone's own axes ------------------
C=Matrix(((1,0,0),(0,0,-1),(0,1,0)))                    # game -> Blender axes
rig.animation_data_create(); fps=scene.render.fps=60
for name,c in S['clips'].items():
    act=bpy.data.actions.new(name); act.use_fake_user=True; rig.animation_data.action=act
    if hasattr(rig.animation_data,'action_slot') and not rig.animation_data.action_slot:
        rig.animation_data.action_slot=act.slots.new(id_type='OBJECT',name='Rig')
    for pb in rig.pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
    for b in S['bones']:                                # every clip keys every bone, so clips never leak into each other
        pb=rig.pose.bones[b]; R=pb.bone.matrix_local.to_3x3(); last=None
        for k in c['rot'].get(b,[[0,0,0,0]]):
            x,y,z=[math.radians(v) for v in k[1:]]
            g=Matrix.Rotation(z,3,'Z')@Matrix.Rotation(y,3,'Y')@Matrix.Rotation(x,3,'X')
            q=(R.inverted()@(C@g@C.inverted())@R).to_quaternion()
            if last and last.dot(q)<0: q.negate()
            last=q.copy(); pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=round(k[0]*fps,3))
        for k in c['pos'].get(b,[[0,0,0,0]] if b=='hips' else []):
            pb.location=R.inverted()@G2B(k[1:]); pb.keyframe_insert('location',frame=round(k[0]*fps,3))
    for fc in act.layers[0].strips[0].channelbags[0].fcurves:
        for kp in fc.keyframe_points: kp.interpolation='BEZIER'; kp.handle_left_type=kp.handle_right_type='AUTO_CLAMPED' if not c['loop'] else 'AUTO'
        if c['loop']: fc.modifiers.new('CYCLES')
        fc.update()
    if hasattr(act,'use_frame_range'): act.use_frame_range=True; act.frame_start=0; act.frame_end=round(c['len']*fps); act.use_cyclic=c['loop']
rig.animation_data.action=bpy.data.actions['run']
me.calc_loop_triangles(); print('TRIS',len(me.loop_triangles),'VERTS',len(me.vertices),'BONES',len(arm.bones))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT+'/'+NAME+'.blend'),compress=True)
scene.render.fps=60
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT+'/'+D('biscuit-blender','biscuit-blender-light')+'.glb',export_format='GLB',export_yup=True,export_animations=True,export_animation_mode='ACTIONS',
  export_force_sampling=True,export_frame_step=2,export_optimize_animation_size=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_texcoords=False,export_skins=True,export_influence_nb=4,export_def_bones=False,export_rest_position_armature=True)
print('GLB',os.path.getsize(OUT+'/'+D('biscuit-blender','biscuit-blender-light')+'.glb'))
