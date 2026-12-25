# The hands seen from behind one's own eyes: skin, half-gloves, wrappings, bracer, a falling sleeve, and the wand at its finest.
import sys; sys.argv=['x']; exec(open('/home/claude/game/blender/gear.py').read()); clear(); A='/home/claude/asset_src/'
import time; T0=time.time(); log=lambda *a:print('##',round(time.time()-T0),*a,flush=True)
PALM=V((-.62,0,-.78)).normalized(); WAND,TIP=make_wand(True); log('wand',len(WAND.data.polygons))
def fphand(grip,out):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A+'npm/_webxr-input-profiles_assets/package/dist/profiles/generic-hand/right.glb'); no=[o for o in bpy.data.objects if o not in before]
    arm=[o for o in no if o.type=='ARMATURE'][0]; me=[o for o in no if o.type=='MESH' and len(o.data.vertices)>500][0]
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='POSE'); pb=arm.pose.bones
    F=dict(index=(.42,.55,.30),middle=(.92,1.25,.6),ring=(1.08,1.35,.7),pinky=(1.2,1.35,.7)) if grip else dict(index=(-.05,.18,.1),middle=(.12,.25,.15),ring=(.3,.35,.2),pinky=(.42,.4,.25))
    def chain(names,k,axis,ang):
        h=pb[names[k]].head.copy(); R_=Matrix.Translation(h)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-h)
        for n,m in [(n,R_@pb[n].matrix) for n in names[k:] if n in pb]: pb[n].matrix=m; bpy.context.view_layer.update()
    for f,(a,b,c) in F.items():
        ns=[f'{f}-finger-phalanx-{j}' for j in('proximal','intermediate','distal')]+[f'{f}-finger-tip']; ax=V((0,1,.12)).normalized() if grip and f!='index' else V((0,1,0))
        for k,an in enumerate((a,b,c)): chain(ns,k,ax,an)
    tn=['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
    if grip: chain(tn,0,V((.15,.35,1)).normalized(),.62); chain(tn,1,V((-.6,-.5,.5)).normalized(),.30); chain(tn,2,V((-.6,-.5,.5)).normalized(),.35)
    else: chain(tn,0,V((0,.2,1)),-.10)
    H=lambda n:(arm.matrix_world@pb[n].head).copy(); JN={f:[H(f'{f}-finger-phalanx-{j}') for j in('proximal','intermediate','distal')]+[H(f'{f}-finger-tip')] for f in F}; JN['thumb']=[H(n) for n in tn]
    bpy.ops.object.mode_set(mode='OBJECT'); dg=bpy.context.evaluated_depsgraph_get(); h=bpy.data.objects.new('hand',bpy.data.meshes.new_from_object(me.evaluated_get(dg))); h.data.transform(me.matrix_world); bpy.context.scene.collection.objects.link(h)
    for o in no: bpy.data.objects.remove(o)
    bm=bmesh.new(); bm.from_mesh(h.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0004); bm.to_mesh(h.data); bm.free(); h.data.shape_keys and h.shape_key_clear()
    mod(h,'SUBSURF',levels=2,render_levels=2)
    # skin past the middle joints, leather before; the glove has a thickness and a rolled seam
    def d_(p):  # <0: bare
        return min(((p-j[2]).length-(p-j[0]).length)+.020 for j in JN.values())
    K=[j[i] for f,j in JN.items() for i in(1,2)]+[JN[f][0] for f in F]
    def skin(p):
        e=d_(p); g=sm(-.0010,.0012,e); k=min((p-j).length for j in K); w=math.exp(-(k/.0075)**2)
        return g*.0016+.0012*math.exp(-(e/.0016)**2)+(1-g)*(.00035*math.sin((p-JN['index'][1]).length*2600)*w)+.0005*ridged(p*90,3)*(.4+.6*g)
    puff(h,skin); base_h=dup(h); paint(h,LEATHER,15000); ca=h.data.color_attributes['Color'].data
    for i,v in enumerate(h.data.vertices):
        if d_(v.co)<0: c=ca[i].color; ca[i].color=(SKIN/16,c[1],0,1)
    # the border between glove and skin: cut, not blended (a blend would pass through other materials)
    bm=bmesh.new(); bm.from_mesh(h.data); cl=bm.verts.layers.float_color['Color']; fid={f:(SKIN if sum(d_(v.co)<0 for v in f.verts)>=2 else LEATHER) for f in bm.faces}
    bmesh.ops.split_edges(bm,edges=[e for e in bm.edges if len(e.link_faces)==2 and fid[e.link_faces[0]]!=fid[e.link_faces[1]]])
    for f in bm.faces:
        for v in f.verts: q=v[cl]; k_=SKIN if sum(d_(w.co)<0 for w in f.verts)>=2 else LEATHER; v[cl]=(k_/16,q[1],0,1)
    bm.to_mesh(h.data); bm.free()
    parts=[h]
    # nails
    hb=BVHTree.FromObject(base_h,bpy.context.evaluated_depsgraph_get())
    for f,j in JN.items():
        a,b=j[-2],j[-1]; d=(b-a).normalized(); up=-PALM; up=(up-d*up.dot(d)).normalized()
        if f=='thumb': up=(up+d.cross(up)*(.9 if grip else .5)).normalized()
        if grip and f!='index' and f!='thumb': c1=(j[1]-j[0]).normalized(); up=(d.cross(V((0,1,0)))).normalized(); up=up if up.dot((a-j[0]))>0 else -up
        c=a+(b-a)*.72; r=hb.ray_cast(c+up*.03,-up,.04)
        if r[0] is None: continue
        q=Matrix((d.cross(up),d,up)).transposed().to_4x4(); wn=.0056 if f=='thumb' else .0043 if f=='pinky' else .0049; nl=sph((0,0,0),1,(wn,wn*1.45,.0016),3); nl.data.transform(Matrix.Translation(r[0]-up*.0004)@q); nl=paint(nl,SKIN)
        for x in nl.data.color_attributes['Color'].data: x.color=(SKIN/16,.86,0,1)
        parts.append(nl)
    CX=V((.036,-.008,0)); U=lambda u:V((math.cos(u*2*pi),math.sin(u*2*pi),0)); wr=lambda z:(.0275+.05*max(0,z-.05)*.35)
    for i in range(5):  # linen wound round the wrist, no two turns alike
        z=.028+i*.0085; tl=R.uniform(-.0045,.0045); ph=R.random(); parts.append(paint(band(56,lambda u,z=z,tl=tl,ph=ph,i=i:CX+V((U(u).x*(wr(z)+.0042+.0006*(i%2)),U(u).y*(wr(z)+.0086+.0006*(i%2)),z+tl*math.sin((u+ph)*2*pi)+.0008*noise.noise(V((u*12,i,0))))),U,.0125,.0011,True,.1),LINEN))
    br=grid(72,40,lambda u,t:CX+V((math.cos(u*2*pi)*(.0345+.020*t+.0022*math.sin(t*pi)),math.sin(u*2*pi)*(.0385+.018*t+.0022*math.sin(t*pi)),.066+t*.20))+U(u)*(.0010*noise.noise(V((u*11,t*9,2)))+.0016*math.exp(-((t-.02)/.03)**2))); parts.append(paint(br,LEATHER))
    for t in(.10,.36,.62):
        r=lambda u,t=t:CX+V((math.cos(u*2*pi)*(.0362+.020*t),math.sin(u*2*pi)*(.0402+.018*t),.066+t*.20)); parts.append(paint(band(64,r,U,.0130,.0024,True),LEATHER)); k=.60; parts.append(paint(buckle(r(k)+U(k)*.0034,U(k),(0,0,1),.0190,.0165,.0017),METAL,900)); 
        for q in(.70,.78): parts.append(paint(sph(r(q)+U(q)*.0028,.0021,(1,1,1),2),METAL))
    lace=[]
    d=V((-.20,.20,-.95)).normalized(); base=V((-.002,.012,-.050))
    if grip: wd=dup(WAND); q=d.to_track_quat('Z','X').to_matrix().to_4x4(); M=Matrix.Translation(base)@q@Matrix.Translation((0,0,-.066)); wd.data.transform(M); parts.append(wd); tp=M@TIP
    pn=V((-1,0,0)); a2=(pn-d*pn.dot(d)).normalized(); a3=d.cross(a2); b1=V((0,1,0)); b2=PALM; b3=b1.cross(b2); R3=(Matrix((b1,b2,b3)).transposed()@Matrix((d,a2,a3))).to_4x4(); Mx=R3@Matrix.Translation(-base)
    # the sleeve falls where it will be seen: turned as in the game, under real gravity
    N_,M_=104,78
    def sl(u,t):
        a=u*2*pi; z=.104+t*.386; r=.098-.024*t; fo=1+.045*math.sin(a*6+t*3); return Mx@(CX+V((math.cos(a)*r*fo,math.sin(a)*r*fo,z)))
    s=grid(N_,M_,sl); arm_=join([dup(p) for p in parts if len(p.data.polygons)<40000]+[grid(40,30,lambda u,t:CX+V((math.cos(u*2*pi)*(.044+.012*t),math.sin(u*2*pi)*(.048+.012*t),.20+t*.32)))]); 
    arm_.data.transform(Mx); arm_.modifiers.new('c','COLLISION'); arm_.collision.thickness_outer=.0025; arm_.collision.cloth_friction=14
    g=s.vertex_groups.new(name='pin'); g.add([i for i in range(len(s.data.vertices)) if i//N_>=M_-16],1,'REPLACE'); m=s.modifiers.new('cl','CLOTH'); c=m.settings; c.quality=9; c.mass=.22; c.tension_stiffness=c.compression_stiffness=22; c.shear_stiffness=9; c.bending_stiffness=2.2; c.air_damping=2; c.vertex_group_mass='pin'; c.shrink_min=c.shrink_max=-.015; k=m.collision_settings; k.distance_min=.0025; k.collision_quality=3; k.use_self_collision=True; k.self_distance_min=.002
    sc=bpy.context.scene; sc.frame_end=48; m.point_cache.frame_end=48
    for f in range(1,49): sc.frame_set(f)
    me2=bpy.data.meshes.new_from_object(s.evaluated_get(bpy.context.evaluated_depsgraph_get())); s.modifiers.clear(); s.vertex_groups.clear(); s.data=me2; sc.frame_set(1); bpy.data.objects.remove(arm_); s.data.transform(Mx.inverted())
    mod(s,'SMOOTH',iterations=5,factor=.5); puff(s,lambda p:.0007*fbm(p*26,3)); paint(s,CLOTH); cc=s.data.color_attributes['Color'].data
    for i in range(len(cc)):
        row,co=i//N_,i%N_
        if row<=6: x=cc[i].color; cc[i].color=(TRIM/16,x[1],co/N_*.32,row/6.)
    slim(s,11000); parts.append(s); log('sleeve')
    o=merge(parts,out); o.data.transform(Mx)
    if grip: tp=Mx@tp; print('## TIP',[round(tp.x,4),round(tp.z,4),round(-tp.y,4)])
    openness(o,30,.07,.22); log(out,len(o.data.polygons)); return o
fr=fphand(True,'handR'); fl=fphand(False,'handL'); fl.data.transform(Matrix.Diagonal((-1,1,1,1))); fl.data.flip_normals()
OUT='/home/claude/game/raw/'; export([fr],OUT+'hand_r.glb'); export([fl],OUT+'hand_l.glb')
WAND.hide_render=True; fl.location=(-.36,0,0); look([fr,fl],'/tmp/ch/hands.jpg',(-.05,-.62,.34),(-.14,.10,-.02),(1300,900),24,46)
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/mage_hands.blend')
