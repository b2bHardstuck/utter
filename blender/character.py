import sys; sys.argv=['x']; 
full=open('/home/claude/game/blender/objects.py').read(); exec(full.split("R=random.Random(1)\n# skull")[0]); exec(full[full.index('def blade'):full.index("done('sword'")]); exec(full[full.index('def tor'):full.index("done('chain'")])
exec(full[full.index('def shard'):full.index('def flat')]); R=random.Random(1)
clear(); A='/home/claude/asset_src/'
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
# ================= wand (points +z, 0.40 m)
pt=[]; ax=lambda t:V((.006*math.sin(t*7)+.012*t*t,.006*math.cos(t*5.3)-.006,t*.36))
for k in range(3):
    pt+=curve(lambda t:ax(t)+V((math.cos(t*22+k*2.09),math.sin(t*22+k*2.09),0))*(.0065*(1-t*.55)),70,lambda t:.0068*(1-t*.45)*(1+.12*math.sin(t*60+k)))
for i in range(9): t=.05+i*.1; a=i*2.4; p=ax(t); pt.append(sph(p+V((math.cos(a),math.sin(a),0))*.012*(1-t*.5),.0055*(1-t*.4),(1,1,1.5),2))
tip=ax(1)
for k in range(4):
    a=k*pi/2+.4; d=V((math.cos(a),math.sin(a),0)); pt+=limb([tip-V((0,0,.02)),tip+d*.016+V((0,0,.012)),tip+d*.019+V((0,0,.034)),tip+d*.009+V((0,0,.056))],[.0062,.005,.0038,.0012])
pt+=[sph(V((0,0,-.012)),.014,(1,1,1.1))]
w=organic(pt,.0016,1,.0006,120)
rings=join([tor(ax(t),.0165-.004*t,.0022,1,pi/2) for t in(.03,.3,.335)]); cry=shard(tip+V((0,0,.004)),(0.05,0,1),.044,.0095,6)
def layer(o,m,tris=None,flat_=False):
    mod(o,'TRIANGULATE')
    if tris and len(o.data.polygons)>tris:
        s=dup(o); mod(o,'DECIMATE',ratio=tris/len(o.data.polygons)); 
        for f in o.data.polygons: f.use_smooth=True
        for f in s.data.polygons: f.use_smooth=True
        t=o.modifiers.new('dt','DATA_TRANSFER'); t.object=s; t.use_loop_data=True; t.data_types_loops={'CUSTOM_NORMAL'}; t.loop_mapping='POLYINTERP_NEAREST'; apply_mods(o); bpy.data.objects.remove(s)
    for f in o.data.polygons: f.use_smooth=not flat_
    c=o.data.color_attributes.new('Color','FLOAT_COLOR','POINT'); cav(o); cv=[a.value for a in o.data.attributes['cav'].data]
    for i,x in enumerate(c.data): x.color=(m/16,cv[i]*.5+.5,0,1)
    o.data.attributes.remove(o.data.attributes['cav']); o.data.color_attributes.active_color=o.data.color_attributes['Color']; return o
# material ids: 0 cloth 1 trim 2 leather 3 bronze 4 skin 5 bone mask 6 wood 7 crystal 8 darkness
wand=[layer(w,6,5200),layer(rings,3),layer(cry,7,None,True)]
wandj=None
def merge(objs,name):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); objs[0].name=name; return objs[0]
wandj=merge(wand,'wand')
def export(objs,path,anim=False):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_animations=anim,export_animation_mode='ACTIONS',export_yup=True,export_texcoords=False,export_normals=True,export_all_vertex_colors=False,export_skins=True,export_force_sampling=True,export_optimize_animation_size=True)
    import os; print(path,os.path.getsize(path)//1024,'KB')
OUT='/home/claude/game/raw/'

def cloth(o,amp=.004,f=9):
    for v in o.data.vertices: v.co+=v.normal*amp*fbm(v.co*f,3)
    o.data.update(); return o
def tubeform(n,m,fn,cap=False):
    bm=bmesh.new(); g=[[bm.verts.new(fn(2*pi*j/n,i/m)) for j in range(n)] for i in range(m+1)]
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],a[(j+1)%n],b[(j+1)%n],b[j]))
    bm.normal_update(); return new(bm)
def rot_bone(pb,name,axis,ang):
    b=pb[name]; h=b.head.copy(); b.matrix=Matrix.Translation(h)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-h)@b.matrix; bpy.context.view_layer.update()
PALM=V((-.62,0,-.78)).normalized()
def fphand(grip,out):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A+'npm/_webxr-input-profiles_assets/package/dist/profiles/generic-hand/right.glb'); no=[o for o in bpy.data.objects if o not in before]
    arm=[o for o in no if o.type=='ARMATURE'][0]; me=[o for o in no if o.type=='MESH' and len(o.data.vertices)>500][0]
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='POSE'); pb=arm.pose.bones
    F=dict(index=(.42,.55,.30),middle=(.92,1.25,.6),ring=(1.08,1.35,.7),pinky=(1.2,1.35,.7)) if grip else dict(index=(-.05,.18,.1),middle=(.12,.25,.15),ring=(.3,.35,.2),pinky=(.42,.4,.25))
    def chain(names,k,axis,ang): # joints are siblings in this rig, so carry the rest of the finger along
        h=pb[names[k]].head.copy(); R_=Matrix.Translation(h)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-h)
        ms=[(n,R_@pb[n].matrix) for n in names[k:] if n in pb]
        for n,m in ms: pb[n].matrix=m; bpy.context.view_layer.update()
    for f,(a,b,c) in F.items():
        ns=[f'{f}-finger-phalanx-{j}' for j in('proximal','intermediate','distal')]+[f'{f}-finger-tip']; ax=V((0,1,0))
        if grip and f!='index': ax=V((0,1,.12)).normalized()
        for k,an in enumerate((a,b,c)): chain(ns,k,ax,an)
    tn=['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
    if grip:
        chain(tn,0,V((.15,.35,1)).normalized(),.62); chain(tn,1,V((-.6,-.5,.5)).normalized(),.30); chain(tn,2,V((-.6,-.5,.5)).normalized(),.35)
    else: chain(tn,0,V((0,.2,1)),-.10)
    tips=[arm.matrix_world@pb[f'{f}-finger-phalanx-distal'].head for f in F]; joints={f:[(arm.matrix_world@pb[f'{f}-finger-phalanx-{j}'].head) for j in('proximal','intermediate','distal')] for f in F}
    bpy.ops.object.mode_set(mode='OBJECT'); dg=bpy.context.evaluated_depsgraph_get(); h=bpy.data.objects.new('hand',bpy.data.meshes.new_from_object(me.evaluated_get(dg))); h.data.transform(me.matrix_world); bpy.context.scene.collection.objects.link(h)
    for o in no: bpy.data.objects.remove(o)
    bm=bmesh.new(); bm.from_mesh(h.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004); bm.to_mesh(h.data); bm.free(); h.data.shape_keys and h.shape_key_clear()
    mod(h,'SUBSURF',levels=2,render_levels=2)
    for v in h.data.vertices: v.co+=v.normal*(.0009+.0011*ridged(v.co*75,3)*.5)
    h.data.update(); layer(h,2,9000)
    ca=h.data.color_attributes['Color']
    # fingerless: bare skin past the middle joints
    for i,v in enumerate(h.data.vertices):
        d=min((v.co-j[2]).length-(v.co-j[0]).length for j in joints.values()); 
        if d<-.021: c=ca.data[i].color; ca.data[i].color=(4/16,c[1],0,1)
    parts=[h]
    def sleeve(a,t): 
        z=.045+t*.40; r=.047+.05*t**.7+.012*(1-min(1,t*7)); fo=1+(.10*math.sin(a*5+3*t+2*noise.noise(V((t*4,math.cos(a),math.sin(a)))))+.05*math.sin(a*11-6*t)+.09*math.sin(t*34+2.6*math.sin(a))*math.exp(-t*2.2))*(.35+.65*min(1,t*3)); return V((.036+math.cos(a)*r*fo*.92,-.008+math.sin(a)*r*fo*1.05,z))
    parts.append(layer(cloth(tubeform(80,60,sleeve),.0015,40),0))
    parts.append(layer(tubeform(80,7,lambda a,t:sleeve(a,.0+t*.06)+V((math.cos(a),math.sin(a),0))*.0032*math.sin(t*pi)**.4),1))
    parts.append(layer(tubeform(48,10,lambda a,t:V((.037+math.cos(a)*(.031+.004*math.sin(t*pi)),-.008+math.sin(a)*(.036+.004*math.sin(t*pi)),.022+t*.05))),2))
    d=V((-.20,.20,-.95)).normalized(); base=V((-.002,.012,-.050))
    if grip:
        wd=dup(wandj); q=d.to_track_quat('Z','X').to_matrix().to_4x4(); M=Matrix.Translation(base)@q@Matrix.Translation((0,0,-.07)); wd.data.transform(M); parts.append(wd); tp=M@V(tip+V((0,0,.03)))
    o=merge(parts,out)
    # orient: wand forward (+y in blender = -z in game), forearm back and down
    pn=V((-1,0,0)); a2=(pn-d*pn.dot(d)).normalized(); a3=d.cross(a2); b1=V((0,1,0)); b2=PALM; b3=b1.cross(b2); R3=(Matrix((b1,b2,b3)).transposed()@Matrix((d,a2,a3))).to_4x4(); C=base+d*.0; Mx=R3@Matrix.Translation(-C); o.data.transform(Mx)
    if grip: tp=Mx@tp; print('TIP',[round(tp.x,4),round(tp.z,4),round(-tp.y,4)])
    return o
fr=fphand(True,'handR'); fl=fphand(False,'handL'); fl.data.transform(Matrix.Diagonal((-1,1,1,1))); fl.data.flip_normals()
export([fr],OUT+'hand_r.glb'); export([fl],OUT+'hand_l.glb')
def stage(objs,path,cam,look):
    import importlib; sys.argv=['x']; 
    s=bpy.context.scene
    for o in s.collection.all_objects: o.hide_render=o not in objs
    mt=bpy.data.materials.new('m'); mt.use_nodes=True; n=mt.node_tree; at=n.nodes.new('ShaderNodeVertexColor'); at.layer_name='Color'; sp=n.nodes.new('ShaderNodeSeparateColor'); rp=n.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.interpolation='CONSTANT'
    cols=[(.05,.055,.08),(.32,.2,.07),(.09,.05,.03),(.4,.27,.12),(.45,.25,.17),(.6,.55,.45),(.13,.075,.04),(.3,.6,1),(.002,.002,.002)]
    while len(rp.color_ramp.elements)<9: rp.color_ramp.elements.new(.5)
    for i,e in enumerate(rp.color_ramp.elements): e.position=max(0,(i-.5)/16); e.color=(*cols[i],1)
    n.links.new(at.outputs[0],sp.inputs[0]); n.links.new(sp.outputs[0],rp.inputs[0]); n.links.new(rp.outputs[0],n.nodes['Principled BSDF'].inputs[0])
    for o in objs: o.data.materials.clear(); o.data.materials.append(mt)
    from preview import render; render(path,cam,look,(900,700),20,50)
    for o in objs: o.data.materials.clear()
fl.location=(-.42,0,0); 0 and stage([fr,fl],'/tmp/ch1.jpg',(-.1,-.62,.28),(-.17,.08,-.02)); fl.location=(0,0,0)
# ================= third-person mage on mocap skeleton
before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A+'git/mrdoob_three.js/examples/models/gltf/Xbot.glb'); no=[o for o in bpy.data.objects if o not in before]
xa=[o for o in no if o.type=='ARMATURE'][0]; P='mixamorig:'
xa.data.pose_position='REST'; bpy.context.view_layer.update()
src=[o for o in no if o.type=='MESH' and 'Beta' in o.name]; keep=[]
for o in src:
    gn={g.index:g.name for g in o.vertex_groups}; bm=bmesh.new(); bm.from_mesh(o.data); dl=bm.verts.layers.deform.active; kill=[]
    for f in bm.faces:
        ok=False
        for v in f.verts:
            w=max(v[dl].items(),key=lambda q:q[1])[0] if v[dl] else -1; nme=gn.get(w,'')
            if 'Hand' in nme or 'Foot' in nme or 'Toe' in nme or (nme.endswith('Leg') and 'Up' not in nme): ok=True
        if not ok: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES'); bm.to_mesh(o.data); bm.free(); o.modifiers.clear(); M=xa.matrix_world.inverted()  # into metres
    o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix.Identity(4); 
    for v in o.data.vertices: v.co+=v.normal*.003
    n0=len(o.data.polygons); o.data.materials.clear(); 
    for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
    layer(o,2,4200 if n0>9000 else 2600); keep.append(o)
G={}
def W_(o,fn):
    for v in o.data.vertices:
        w={k:max(0,x) for k,x in fn(v.co).items()}; s_=sum(w.values()) or 1
        for k,x in sorted(w.items(),key=lambda q:-q[1])[:4]:
            if x/s_<.01: continue
            nme=P+k; g=o.vertex_groups.get(nme) or o.vertex_groups.new(name=nme); g.add([v.index],x/s_,'REPLACE')
    return o
def wtorso(p):
    z=p.z; return dict(Hips=1-sm(1.02,1.16,z),Spine=sm(1.02,1.16,z)*(1-sm(1.16,1.27,z)),Spine1=sm(1.16,1.27,z)*(1-sm(1.27,1.36,z)),Spine2=sm(1.27,1.36,z)*(1-sm(1.5,1.56,z)),Neck=sm(1.5,1.56,z)*.9)
def wskirt(p):
    t=1-sm(.62,1.05,p.z); L=.5+.5*max(-1,min(1,p.x/.11)); knee=1-sm(.3,.62,p.z); k=.92*t
    return dict(Hips=1-k,LeftUpLeg=k*L*(1-.62*knee),RightUpLeg=k*(1-L)*(1-.62*knee),LeftLeg=k*L*.62*knee,RightLeg=k*(1-L)*.62*knee)
def skirt(r0,r1,z0,z1,seed,amp,nf,gap=0):
    def f(a,t):
        z=z1+(z0-z1)*t; r=r1+(r0-r1)*(t**.75); aa=a
        if gap: aa=-pi/2+gap*sm(0,1,t)*.5+ (a/(2*pi))*(2*pi-gap*sm(0,1,t))
        fo=1+amp*(t**.6)*(math.sin(aa*nf+2.5*noise.noise(V((math.cos(aa)*1.4,math.sin(aa)*1.4,z*1.2+seed)))+t*.8)+.35*math.sin(aa*nf*2.3+z*4)); return V((math.cos(aa)*r*fo,math.sin(aa)*r*fo*(.72+.2*t)+(.03*t),z+.012*math.sin(aa*3+seed)*t))
    return f
def openstrip(n,m,fn):
    bm=bmesh.new(); g=[[bm.verts.new(fn(2*pi*j/n,i/m)) for j in range(n+1)] for i in range(m+1)]
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
    bm.normal_update(); return new(bm)
parts=[]
add=lambda o,m,w,t=None:parts.append(W_(layer(o,m,t or min(4500,max(400,int(len(o.data.polygons)*.5)))),w))
outer=skirt(.36,.175,.045,1.07,1,.10,9,.75); add(cloth(openstrip(130,56,outer),.004,14),0,wskirt)
pass
add(cloth(tubeform(96,44,skirt(.30,.165,.07,1.06,5,.07,7)),.003,14),0,wskirt)
def torso(a,t):
    z=1.03+t*.52; r=.172+.035*math.sin(t*pi*.85)-.105*sm(.78,1,t); return V((math.cos(a)*r*(1+.018*math.sin(a*8+z*9)),math.sin(a)*r*.74+.004,z+.004*math.sin(a*4)))
add(cloth(tubeform(80,40,torso),.004,16),0,wtorso)
for s,S in((1,'Left'),(-1,'Right')):
    def sl(a,t):
        x=.12+t*.565; r=.082+.012*math.sin(t*pi)+.085*sm(.55,1,t); dr=-.075*sm(.5,1,t); fo=1+.09*math.sin(a*4+t*9)*(.3+t)+.07*math.sin(t*38+2*math.sin(a))*math.exp(-((t-.48)/.16)**2)
        return V((s*(x+.02*math.sin(a)*t),.05+math.cos(a)*r*fo*(.92-.25*sm(.6,1,t)),1.438+dr+math.sin(a)*r*fo))
    ws=lambda p,S=S,s=s:(lambda x:{S+'Shoulder':(1-sm(.12,.2,x))*.5,'Spine2':(1-sm(.11,.18,x))*.5,S+'Arm':sm(.12,.2,x)*(1-sm(.36,.5,x)),S+'ForeArm':sm(.36,.5,x)})(abs(p.x))
    o=tubeform(56,46,sl); 
    if s<0: o.data.flip_normals()
    add(cloth(o,.003,18),0,ws); o=tubeform(56,3,lambda a,t:sl(a,.95+t*.052)+V((0,math.cos(a),math.sin(a)))*.003); 
    if s<0: o.data.flip_normals()
    add(o,1,ws); add(tubeform(28,8,lambda a,t:V((s*(.60+t*.115),.05+math.cos(a)*(.044+.004*math.sin(t*20)),1.438+math.sin(a)*.044))),2,lambda p,S=S:{S+'ForeArm':1})
def wcape(p):
    k=sm(.12,.27,abs(p.x))*.5; S='Left' if p.x>0 else 'Right'; n=sm(1.5,1.57,p.z)*.6; return {'Spine2':1-k-n,S+'Shoulder':k*.55,S+'Arm':k*.45,'Neck':n}
def cape(a,t,o=0):
    pr=[(.085,1.575),(.13,1.565),(.2,1.54),(.262,1.485),(.297,1.40),(.31,1.32),(.318,1.27)]; q=t*(len(pr)-1); i=min(len(pr)-2,int(q)); f=q-i; r=pr[i][0]*(1-f)+pr[i+1][0]*f+o; z=pr[i][1]*(1-f)+pr[i+1][1]*f; e=t**2; fo=1+.05*e*math.sin(a*7+1.3*math.sin(a*2)); fr=max(0,math.sin(a-0)*-1)
    return V((math.cos(a)*r*fo*1.02,math.sin(a)*r*fo*.70+.02,z-e*(.075*abs(math.sin(a*4))**1.5)-.05*e*(1 if math.sin(a)>0 else .4)))
add(cloth(tubeform(110,30,cape),.003,16),0,wcape); add(tubeform(110,3,lambda a,t:cape(a,.93+t*.072,.003)),1,wcape)
wh=lambda p:dict(Head=sm(1.50,1.60,p.z),Neck=1-sm(1.50,1.60,p.z)*1.0)
# hood: open-fronted shell
bm=bmesh.new(); n,m=64,44; g=[]
for i in range(m+1):
    t=i/m; ph=.62+t*(pi-.62)   # angle from opening axis (-y)
    row=[]
    for j in range(n):
        a=2*pi*j/n; rx,rz=.128,.165; x=math.sin(ph)*math.cos(a); z=math.sin(ph)*math.sin(a); y=-math.cos(ph); lip=.012*math.exp(-t*14)
        p=V((x*(rx+lip),y*.155+.0,z*(rz+lip)+1.685)); 
        if z>0: p.y-=.03*(1-t)*z; p.z+=.02*z*(1-t)
        if y>.3: p+=V((0,.07*(y-.3)*(1.2+z),-.05*(y-.3)))       # drooping back
        if z<-.2 and y<.6: p.z+=(z+.2)*.10; p.x*=1+.35*(-z-.2); p.y+=.02*(-z-.2)
        p+=V((x,0,z))*.006*math.sin(a*6+t*7); row.append(bm.verts.new(p))
    g.append(row)
for a,b in zip(g,g[1:]):
    for j in range(n): bm.faces.new((a[j],a[(j+1)%n],b[(j+1)%n],b[j]))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); hd=new(bm); add(cloth(hd,.003,18),0,wh)
nr=[bm for bm in ()]; 
add(sph((0,.008,1.68),.112,(1,1,1.28),4),8,wh)
# mask
mk=sph((0,-.03,1.672),.094,(.88,1.02,1.32),6)
for v in mk.data.vertices:
    p=v.co-V((0,-.03,1.672)); 
    if p.y<0:
        ex=min((V((p.x-s*.034,0,p.z-.018))).length for s in(-1,1)); v.co.y+=.022*math.exp(-(ex/.017)**2)*(1 if 1 else 0); v.co.y-=.013*math.exp(-(p.x/.012)**2)*sm(-.06,-.01,p.z)*(1-sm(.02,.05,p.z)); v.co.y-=.007*math.exp(-((p.z-.043-abs(p.x)*.15)/.009)**2); v.co.y+=.006*math.exp(-(p.x/.03)**2-((p.z+.062)/.005)**2)
        v.co.y+=.003*math.exp(-(abs(p.x-.045+.25*(p.z+.02))/.002)**1)*(1 if p.z<0 else 0)
mk.data.update(); bm=bmesh.new(); bm.from_mesh(mk.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().y>-.045],context='FACES'); mk=new(bm); add(mk,5,wh,5000)
for s in(-1,1): add(sph((s*.034,-.093,1.690),.0135,(1.25,.6,.7),3),7,wh)
add(tubeform(64,8,lambda a,t:V((math.cos(a)*(.184+.006*math.sin(t*pi)),math.sin(a)*(.184+.006*math.sin(t*pi))*.76+.004,1.035+t*.06))),2,wskirt)
add(organic([tor((0,-.147,1.065),.036,.008)]+[sph((0,-.147,1.065),.016)],.003,1),3,lambda p:dict(Hips=1)); add(organic([sph((0,-.112,1.505),.027,(1,.4,1.2)),tor((0,-.12,1.505),.03,.006)],.003,1),3,lambda p:dict(Spine2=1))
for s in(-1,1):
    add(box((s*.182,-.085,.955),(.07,.08,.1),bev=.014),2,lambda p:dict(Hips=1))
    def st_(x,y): z=1.5-y*.93; return None
    bm=bmesh.new(); g=[]
    for i in range(41):
        t=i/40; z=1.29-t*.8; row=[]
        for j in range(6):
            x=s*(.045+.012*t+(j/5-.5)*.062); tr=(z-1.03)/.52; r=(.172+.035*math.sin(max(0,tr)*pi*.85))*.74 if z>1.07 else (.175+(.36-.175)*((1.07-z)/1.025)**.75)*(.72+.2*(1.07-z)/1.025); y=-math.sqrt(max(.0001,1-min(.9,(x/(r*1.36))**2)))*r-.014-(.012*math.sin(t*9+s) if t>.5 else 0)-(.028 if z<1.12 else 0)*sm(1.12,1.0,z)*0-.012; row.append(bm.verts.new((x,y+.004,z)))
        g.append(row)
    for a,b in zip(g,g[1:]):
        for j in range(5): bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); add(new(bm),1,lambda p:wtorso(p) if p.z>1.05 else wskirt(p))
wd=dup(wandj); d=V((-.42,-.9,.05)).normalized(); wd.data.transform(Matrix.Translation((-.80,.045,1.405))@d.to_track_quat('Z','X').to_matrix().to_4x4()@Matrix.Translation((0,0,-.08))); W_(wd,lambda p:dict(RightHand=1)); 
mod(wd,'DECIMATE',ratio=.45); parts.append(wd)
mage=merge(keep+parts,'mage')
print('mage tris',sum(len(p.vertices)-2 for p in mage.data.polygons))
mage.data.transform(xa.matrix_world.inverted()); mage.parent=xa; m_=mage.modifiers.new('Armature','ARMATURE'); m_.object=xa
# finger grip clip
xa.data.pose_position='POSE'
for ob in list(bpy.data.objects):
    if ob.name.startswith('Ico'): bpy.data.objects.remove(ob)
bpy.context.view_layer.objects.active=xa; bpy.ops.object.mode_set(mode='POSE'); xa.animation_data_clear() if 0 else None
ad=xa.animation_data; old=[t.name for t in ad.nla_tracks]; 
for t in ad.nla_tracks: t.mute=True
ad.action=None
for b in xa.pose.bones: b.matrix_basis=Matrix.Identity(4)
bpy.context.view_layer.update(); act=bpy.data.actions.new('grip'); ad.action=act; pb=xa.pose.bones
for f,q in dict(Index=(.55,.95,.5),Middle=(1.,1.2,.7),Ring=(1.15,1.25,.7),Pinky=(1.2,1.2,.7)).items():
    for k,a in enumerate(q): rot_bone(pb,f'{P}RightHand{f}{k+1}',V((0,-1,0)),a)
rot_bone(pb,P+'RightHandThumb1',V((0,-.4,-1)),.35); rot_bone(pb,P+'RightHandThumb2',V((0,-.6,-1)),.4)
for f in('Index','Middle','Ring','Pinky'):
    for k in range(3): rot_bone(pb,f'{P}LeftHand{f}{k+1}',V((0,1,0)),.28)
for b in pb:
    if 'Hand' in b.name and b.name[-1] in '123': b.keyframe_insert('rotation_quaternion',frame=1); b.keyframe_insert('rotation_quaternion',frame=3)
bpy.ops.object.mode_set(mode='OBJECT'); 
0 and stage([mage],'/tmp/ch2.jpg',(1.6,-3.4,1.7),(0,0,.95))
t=ad.nla_tracks.new(); t.name='grip'; t.strips.new('grip',1,act); ad.action=None
for a in list(bpy.data.actions):
    if a.name in('agree','headShake','sad_pose','sneak_pose'): 
        for t in list(ad.nla_tracks):
            if any(s.action==a for s in t.strips): ad.nla_tracks.remove(t)
        bpy.data.actions.remove(a)
export([xa,mage],OUT+'mage.glb',True)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/character.blend')
