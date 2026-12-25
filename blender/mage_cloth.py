# The mage's clothes: cut as patterns, dropped on a posed body, and left to fall. Saved in the skeleton's rest pose.
import sys; sys.argv=['x']; sys.path.insert(0,'/home/claude/game/blender')
full=open('/home/claude/game/blender/objects.py').read(); exec(full.split("R=random.Random(1)\n# skull")[0])
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
clear(); A='/home/claude/asset_src/'; P='mixamorig:'
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
bpy.ops.import_scene.gltf(filepath=A+'git/mrdoob_three.js/examples/models/gltf/Xbot.glb')
xa=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; ME=[o for o in bpy.data.objects if o.type=='MESH' and 'Beta' in o.name]
AW=xa.matrix_world.copy(); AI=AW.inverted(); pb=xa.pose.bones
if xa.animation_data:
    for t in xa.animation_data.nla_tracks: t.mute=True
    xa.animation_data.action=None
for b in pb: b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update()
def rot(name,axis,ang):   # world axis through the joint
    b=pb[P+name]; M=AW@b.matrix; h=M.translation.copy(); b.matrix=AI@(Matrix.Translation(h)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-h)@M); bpy.context.view_layer.update()
for s,S in((1,'Left'),(-1,'Right')):
    rot(S+'Arm','Y',s*math.radians(47)); rot(S+'Arm','X',math.radians(-8)); rot(S+'ForeArm','Y',s*math.radians(10)); rot(S+'ForeArm','X',math.radians(-22))
SK={b.name[len(P):]:AW@b.matrix@b.bone.matrix_local.inverted()@AI for b in pb}
# body as it stands, a little thicker than skin: what the cloth lies on
dg=bpy.context.evaluated_depsgraph_get(); bms=bmesh.new(); BW=[]
for o in ME:
    m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.transform(o.matrix_world); bms.from_mesh(m); gn={g.index:g.name[len(P):] for g in o.vertex_groups}
    for v in o.data.vertices: BW.append({gn[g.group]:g.weight for g in v.groups if g.weight>.02 and g.group in gn})
body=new(bms); BP=[v.co.copy() for v in body.data.vertices]; kd=KDTree(len(BP))
for i,p in enumerate(BP): kd.insert(p,i)
kd.balance()
nr=[v.normal.copy() for v in body.data.vertices]
for v,q in zip(body.data.vertices,nr): v.co=v.co+q*.007
for o in ME: o.hide_set(True)
J=lambda n:(AW@pb[P+n].matrix).translation.copy()
def collider(o,th=.004):
    m=o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=th; o.collision.thickness_inner=.02; o.collision.cloth_friction=12; o.collision.damping=.6
collider(body)
def grid(n,m,fn,closed=True):
    bm=bmesh.new(); nn=n if closed else n+1; g=[[bm.verts.new(fn(j/n,i/m)) for j in range(nn)] for i in range(m+1)]
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],b[j],b[(j+1)%nn],a[(j+1)%nn]))
    bm.normal_update(); return new(bm)
def fall(o,pin,frames=60,grow=.05,bend=.4,mass=.28,stiff=14,selfc=True,dist=.004,wind=None):
    g=o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        w=pin(v.index,v.co)
        if w>0: g.add([v.index],w,'REPLACE')
    m=o.modifiers.new('cl','CLOTH'); s=m.settings; s.quality=8; s.mass=mass; s.tension_stiffness=s.compression_stiffness=stiff; s.shear_stiffness=stiff*.4; s.bending_stiffness=bend; s.tension_damping=s.compression_damping=8; s.air_damping=2; s.vertex_group_mass='pin'; s.pin_stiffness=1.0; s.shrink_min=-grow; s.shrink_max=-grow
    c=m.collision_settings; c.use_collision=True; c.distance_min=dist; c.collision_quality=3; c.use_self_collision=selfc; c.self_distance_min=.0035
    sc=bpy.context.scene; sc.frame_start=1; sc.frame_end=frames; m.point_cache.frame_start=1; m.point_cache.frame_end=frames
    for f in range(1,frames+1): sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.vertex_groups.clear(); o.data=me; sc.frame_set(1); return o
import time; T0=time.time(); log=lambda *a:print('##',round(time.time()-T0),*a,flush=True)
hips=J('Hips'); log('hips',hips,'neck',J('Neck'),'head',J('Head'),'larm',J('LeftArm'),J('LeftForeArm'),J('LeftHand'),'foot',J('LeftFoot'))
OUT={}
import os
if not os.environ.get('FIT'):
    # ---- under-robe: closed, narrow, to the ankles
    def under(u,t):
        a=u*2*pi; z=1.08-t*1.00; r=.158+.185*t**.8; fo=1+.05*t*math.sin(a*9+2*math.sin(a*2)); return V((math.cos(a)*r*fo,math.sin(a)*r*fo*(.76+.16*t)+.012,z))
    un=grid(150,64,under); fall(un,lambda i,p:1 if i<150*3 else 0,55,.03,.5); log('under',len(un.data.vertices)); OUT['under']=un; collider(un,.003)
    # ---- the long coat: from the chest to the ground, held by the belt, open in front
    N,Mm=210,112
    def coat(u,t):
        a=-pi/2+(.10+.10*sm(.38,1,t)*0)*.5+u*(2*pi-.10); z=1.475-t*1.425; b=sm(1.075,1.02,z)
        top=.150+.045*math.sin(min(1,max(0,(1.475-z)/.42))*pi*.8); r=top if z>1.06 else .182+.32*((1.06-z)/1.0)**.80
        fo=1+(.075*sm(1.04,.7,z))*math.sin(a*11+1.7*math.sin(a*3)); return V((math.cos(a)*r*1.04*fo,math.sin(a)*r*fo*(.80+.16*sm(1.05,.3,z))+.006,z))
    co=grid(N,Mm,coat,False); nn=N+1
    def pinc(i,p):
        row=i//nn; z=1.475-row/Mm*1.425
        return 1 if row<3 else .96 if 1.035<z<1.075 else 0
    fall(co,pinc,75,.055,.35); log('coat',len(co.data.vertices)); OUT['coat']=co
    # ---- wide sleeves
    for s,S in((1,'Left'),(-1,'Right')):
        a0,a1,a2=J(S+'Arm'),J(S+'ForeArm'),J(S+'Hand'); L1,L2=(a1-a0).length,(a2-a1).length; TT=L1+L2
        def axis(t,a0=a0,a1=a1,a2=a2,L1=L1,L2=L2):
            d=t*(TT*1.03)-.035; return (a0+(a1-a0).normalized()*d) if d<L1 else a1+(a2-a1).normalized()*(d-L1)
        def slv(u,t):
            a=u*2*pi; p=axis(min(t,1)); d=(axis(min(1,t+.03))-axis(max(0,t-.03))).normalized(); dn=(V((0,0,-1))-d*V((0,0,-1)).dot(d)).normalized(); sd=d.cross(dn)
            r=.082+.010*math.sin(t*pi)+.080*sm(.52,1,t); k=.5+.5*math.cos(a); drop=.17*sm(.55,1,t)*k**1.5; fo=1+.05*math.sin(a*6+t*8)
            return p+dn*(math.cos(a)*r*fo+drop*.9)+sd*math.sin(a)*r*fo*.92+d*(.05*sm(.7,1,t)*k)
        sl=grid(76,74,slv)
        sl.data.flip_normals()
        fall(sl,lambda i,p:1 if i<76*4 else 0,60,.06,.30); log('sleeve',S); OUT['sleeve'+S]=sl
    # ---- shoulder cape
    def cap(u,t):
        a=u*2*pi; r=.088+.31*t; z=1.555-.02*t-.10*t*t; return V((math.cos(a)*r*1.12,math.sin(a)*r*.92+.022,z+.006*math.sin(a*5)*t))
    for S in('Left','Right'): collider(OUT['sleeve'+S],.003)
    cp=grid(190,46,cap); fall(cp,lambda i,p:1 if i<190*2 else 0,70,.05,.30,.30); log('cape'); OUT['cape']=cp
    # ---- hood: deep, falling forward and gathered at the neck
    hc=J('Head'); head=sph(hc+V((0,.005,.105)),.118,(.86,1,1.15),4); collider(head,.004); collider(cp,.003)
    def hood(u,t):
        a=u*2*pi; ph=.50+t*(pi-.50); rx,rz=.142,.182; x=math.sin(ph)*math.cos(a); z=math.sin(ph)*math.sin(a); y=-math.cos(ph)
        p=V((x*rx,y*.175,z*rz))
        if z>0: p.y-=.055*(1-t)*z; p.z+=.022*z*(1-t)
        if y>.2: p+=V((0,.10*(y-.2)*(1.1+z*.6),-.02*(y-.2)))
        if z<-.25: p.x*=1+.45*(-z-.25); p.z+=(z+.25)*.12
        return p+hc+V((0,-.012,.095))
    hd=grid(96,60,hood); pin=lambda i,p:(1 if i<96*2 else .0) if p.z>hc.z-.02 else 1 if p.z<hc.z-.075 else 0
    fall(hd,pin,34,.07,.22,.22); log('hood'); OUT['hood']=hd
else:   # keep the fall, only redo the weights
    nm=['C_under','C_coat','C_sleeveLeft','C_sleeveRight','C_cape','C_hood']
    with bpy.data.libraries.load('/home/claude/game/blender/mage_cloth.blend') as (a_,b_): b_.objects=[n for n in a_.objects if n in nm]
    for o in b_.objects:
        bpy.context.scene.collection.objects.link(o); o.vertex_groups.clear(); f=np.empty(len(o.data.vertices)*3,'f4'); at=o.data.attributes['posed']; at.data.foreach_get('vector',f); o.data.vertices.foreach_set('co',f); o.data.attributes.remove(at); o.data.update(); OUT[o.name[2:].split('.')[0]]=o
    a0,a1,a2=J('LeftArm'),J('LeftForeArm'),J('LeftHand'); L1,L2=(a1-a0).length,(a2-a1).length; TT=L1+L2; hc=J('Head')
# ---- back to the rest pose: undo what the bones did, with the weights the game will use
def near(p,k=7):
    w={}; 
    for co_,i,d in kd.find_n(p,k):
        for n,x in BW[i].items(): w[n]=w.get(n,0)+x/(d*d+.0004)
    return w
def wskirt(p):
    share=.74+.22*sm(-.02,.14,p.y); t=1-sm(.55,1.03,p.z); L=sm(-.10,.10,p.x); knee=1-sm(.34,.60,p.z); k=.96*t
    return dict(Hips=1-k,LeftUpLeg=k*L*(1-share*knee),RightUpLeg=k*(1-L)*(1-share*knee),LeftLeg=k*L*share*knee,RightLeg=k*(1-L)*share*knee)
def wtorso(p):
    z=p.z; return dict(Hips=1-sm(1.02,1.16,z),Spine=sm(1.02,1.16,z)*(1-sm(1.16,1.27,z)),Spine1=sm(1.16,1.27,z)*(1-sm(1.27,1.36,z)),Spine2=sm(1.27,1.36,z)*(1-sm(1.5,1.56,z)),Neck=sm(1.5,1.56,z)*.9)
def warm(S,n,m):
    def f(i,p):
        t=(i//n)/m; x=t*(TT*1.03)-.035; e=sm(L1-.05,L1+.06,x); s0=1-sm(-.02,.07,x); return {S+'Arm':(1-e)*(1-s0*.6),S+'Shoulder':s0*.35,'Spine2':s0*.25,S+'ForeArm':e}
    return f
ALLOW={'Spine2','Spine1','Neck','LeftShoulder','RightShoulder','LeftArm','RightArm'}
def wcape(i,p):
    w={k:x for k,x in near(p,14).items() if k in ALLOW}; return w or dict(Spine2=1)
WF=dict(under=lambda i,p:wskirt(p) if p.z<1.04 else wtorso(p),coat=lambda i,p:wskirt(p) if p.z<1.04 else wtorso(p),sleeveLeft=warm('Left',76,74),sleeveRight=warm('Right',76,74),cape=wcape,hood=lambda i,p:dict(Head=sm(1.50,1.60,p.z),Neck=(1-sm(1.50,1.60,p.z))*.6,Spine2=(1-sm(1.50,1.60,p.z))*.4))
data={}
for k,o in OUT.items():
    n=len(o.data.vertices); W=[]
    for v in o.data.vertices:
        w={a:max(0,b) for a,b in WF[k](v.index,v.co).items()}; s_=sum(w.values()) or 1; w={a:b/s_ for a,b in w.items() if b/s_>.01}; W.append(w)
    if k in('cape','hood','coat','under'):   # weights without jumps
        nb=[[] for _ in range(n)]
        for e in o.data.edges: nb[e.vertices[0]].append(e.vertices[1]); nb[e.vertices[1]].append(e.vertices[0])
        for _ in range(70 if k=='cape' else 9 if k in('coat','under') else 25):
            W2=[]
            for i in range(n):
                q=dict(W[i])
                for j in nb[i]:
                    for a,b in W[j].items(): q[a]=q.get(a,0)+b
                s_=sum(q.values()); W2.append({a:b/s_ for a,b in q.items() if b/s_>.01})
            W=W2
    posed=[v.co.copy() for v in o.data.vertices]
    for v in o.data.vertices:
        M=Matrix(((0,)*4,)*4)
        for a,b in W[v.index].items(): M=M+SK[a]*b
        v.co=M.inverted()@v.co
    o.data.update(); data[k]=W
    for a in {x for w in W for x in w}: o.vertex_groups.new(name=P+a)
    for i,w in enumerate(W):
        for a,b in w.items(): o.vertex_groups[P+a].add([i],b,'REPLACE')
    o.name='C_'+k; me=o.data; at=me.attributes.new('posed','FLOAT_VECTOR','POINT'); at.data.foreach_set('vector',[c for p in posed for c in p])
for o in list(bpy.data.objects):
    if not o.name.startswith('C_') and o is not body and o.type!='ARMATURE': bpy.data.objects.remove(o)
body.name='BODY'
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/'+('mage_fit.blend' if os.environ.get('FIT') else 'mage_cloth.blend')); log('saved')
# a look at the pose they fell in
for o in bpy.data.objects:
    if o.name.startswith('C_'):
        d=o.copy(); d.data=o.data.copy(); bpy.context.scene.collection.objects.link(d); f=np.empty(len(d.data.vertices)*3,'f4'); d.data.attributes['posed'].data.foreach_get('vector',f); d.data.vertices.foreach_set('co',f); d.data.update(); o.hide_render=True
        for p_ in d.data.polygons: p_.use_smooth=True
        mt=bpy.data.materials.new(o.name); mt.use_nodes=True; mt.node_tree.nodes['Principled BSDF'].inputs[0].default_value={'C_under':(.05,.05,.06,1),'C_coat':(.16,.03,.03,1),'C_cape':(.10,.02,.02,1),'C_hood':(.12,.025,.025,1)}.get(o.name,(.14,.03,.03,1)); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.9; d.data.materials.clear(); d.data.materials.append(mt)
from preview import render
render('/tmp/ch/cloth.jpg',(1.5,-3.0,1.5),(0,0,.95),(700,900),16,50); log('render')
