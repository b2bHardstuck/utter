# shared: helpers, material ids, the wand
exec(open('/home/claude/game/blender/objects.py').read().split("R=random.Random(1)\n# skull")[0])
_f=open('/home/claude/game/blender/objects.py').read(); exec(_f[_f.index('def tor'):_f.index("done('chain'")]); exec(_f[_f.index('def shard'):_f.index('def flat')]); R=random.Random(1)
from mathutils.kdtree import KDTree
from mathutils.bvhtree import BVHTree
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(max(0,min(1,(x-a)/(b-a))))
CLOTH,TRIM,LEATHER,METAL,SKIN,BONE,WOOD,CRYSTAL,DARK,LINEN,GLASS,PAGE=range(12)
def normals(o): return [v.normal.copy() for v in o.data.vertices]
def puff(o,f):
    for v,n in zip(o.data.vertices,normals(o)): v.co=v.co+n*f(v.co)
    o.data.update(); return o
def slim(o,tris):
    mod(o,'TRIANGULATE'); n=len(o.data.polygons)
    if n>tris:
        s=dup(o); mod(o,'DECIMATE',ratio=tris/n)
        for q in(o,s):
            for f in q.data.polygons: f.use_smooth=True
        t=o.modifiers.new('dt','DATA_TRANSFER'); t.object=s; t.use_loop_data=True; t.data_types_loops={'CUSTOM_NORMAL'}; t.loop_mapping='POLYINTERP_NEAREST'; apply_mods(o); bpy.data.objects.remove(s)
    return o
# colour attribute: id/16, cavity, along a trim, across a trim (or, for everything else, how open the place is)
def paint(o,m,tris=None,flat=False,uv=None,crisp=None):
    if tris: slim(o,tris)
    else: mod(o,'TRIANGULATE')
    for f in o.data.polygons: f.use_smooth=not flat
    if crisp:
        try: o.data.set_sharp_from_angle(angle=crisp)
        except Exception as e: print(e)
    cav(o); cv=[a.value for a in o.data.attributes['cav'].data]; o.data.attributes.remove(o.data.attributes['cav'])
    for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
    c=o.data.color_attributes.new('Color','FLOAT_COLOR','POINT')
    for i,x in enumerate(c.data):
        u=uv(i,o.data.vertices[i].co) if uv else (0,1); x.color=(m/16,cv[i]*.5+.5,u[0],u[1])
    o.data.color_attributes.active_color=o.data.color_attributes['Color']; return o
def merge(objs,name):
    objs=[o for o in objs if o]
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); objs[0].name=name; return objs[0]
def grid(n,m,fn,closed=True):
    bm=bmesh.new(); nn=n if closed else n+1; g=[[bm.verts.new(fn(j/n,i/m)) for j in range(nn)] for i in range(m+1)]
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],a[(j+1)%nn],b[(j+1)%nn],b[j]))
    bm.normal_update(); return new(bm)
# a flat band with thickness that follows a path; P(t)->point, N(t)->outward normal
def band(n,P_,N_,w,th,closed=False,bulge=.25):
    bm=bmesh.new(); prof=[(-.5,0),(-.5,.7),(-.42,1),(-.2,1+bulge*.6),(0,1+bulge),(.2,1+bulge*.6),(.42,1),(.5,.7),(.5,0)]; g=[]
    for i in range(n if closed else n+1):
        t=i/n; p=V(P_(t)); d=(V(P_((t+.004)%1 if closed else min(1,t+.004)))-V(P_((t-.004)%1 if closed else max(0,t-.004)))).normalized(); q=V(N_(t)); q=(q-d*q.dot(d)).normalized(); s=d.cross(q); g.append([bm.verts.new(p+s*a*w+q*b*th) for a,b in prof])
    k=len(prof)
    for i in range(n if closed else n):
        a,b=g[i],g[(i+1)%len(g)]
        for j in range(k): bm.faces.new((a[j],b[j],b[(j+1)%k],a[(j+1)%k]))
    if not closed: bm.faces.new(g[0]); bm.faces.new(g[-1][::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return new(bm)
def tube(path,n,r,seg=7,caps=True):
    P_=[V(path(i/n)) for i in range(n+1)]; T_=[(P_[min(n,i+1)]-P_[max(0,i-1)]).normalized() for i in range(n+1)]; u=T_[0].orthogonal().normalized(); bm=bmesh.new(); g=[]
    for i,(p,t) in enumerate(zip(P_,T_)): u=(u-t*u.dot(t)).normalized(); w=t.cross(u); q=r(i/n) if callable(r) else r; g.append([bm.verts.new(p+(u*math.cos(2*pi*j/seg)+w*math.sin(2*pi*j/seg))*q) for j in range(seg)])
    for a,b in zip(g,g[1:]):
        for j in range(seg): bm.faces.new((a[j],a[(j+1)%seg],b[(j+1)%seg],b[j]))
    if caps: bm.faces.new(g[0][::-1]); bm.faces.new(g[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return new(bm)
def buckle(p,n,up,w,h,r=.0028):
    n=V(n).normalized(); up=V(up); up=(up-n*up.dot(n)).normalized(); s=up.cross(n); c=[p+s*w*a+up*h*b for a,b in((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))]; o=[]
    for i in range(4): o+=limb([c[i],c[(i+1)%4]],[r,r])
    o+=limb([p-s*w*.5+n*.001,p+s*w*.5+n*.003],[r*.7,r*.55]); return organic(o,r*.36,1)
# ---------------------------------------------------------------- the wand, tip towards +z, 0.36 m to the claws
def make_wand(hi=True):
    vx=.00105 if hi else .0019; ax=lambda t:V((.0075*math.sin(t*6.3)+.013*t*t,.0065*math.cos(t*5.1)-.0065+.004*math.sin(t*13),t*.355)); tan=lambda t:(ax(t+.01)-ax(t-.01)).normalized()
    pt=[]
    for k in range(3):      # three roots grown round each other
        rr=lambda t,k=k:(.0070 if k else .0082)*(1-t*.42)*(1+.16*math.sin(t*37+k*2.4)+.10*math.sin(t*71+k)); pt+=curve(lambda t,k=k:ax(t)+V((math.cos(t*13+k*2.09),math.sin(t*13+k*2.09),0))*(.0058*(1-t*.35)),110 if hi else 60,rr)
    for i in range(13):
        t=.36+i*.05; a=i*2.4+.6; p=ax(t); d=V((math.cos(a),math.sin(a),.35)); pt.append(sph(p+d*.0085*(1-t*.3),.0052*R.uniform(.6,1.2),(1,1,1.5),2))
        if i%4==1: pt+=limb([p+d*.006,p+d*.017,p+d*.023+V((0,0,.004))],[.0040,.0026,.0009])   # broken twigs
    tip=ax(1); cl=[]
    for k in range(5):      # the roots open and close again round the stone
        a=k*2*pi/5+.3; d=V((math.cos(a),math.sin(a),0)); e=V((-d.y,d.x,0)); L=R.uniform(.88,1.12)
        pt+=limb([tip-V((0,0,.030)),tip+d*.012+V((0,0,-.006)),tip+d*.0205+e*.004+V((0,0,.012*L)),tip+d*.0225+e*.009+V((0,0,.028*L)),tip+d*.017+e*.012+V((0,0,.044*L)),tip+d*.0085+e*.010+V((0,0,.057*L))],[.0072,.0064,.0052,.0042,.0030,.0011])
    w=organic(pt,vx,1)
    def bark(p):            # grooves that run with the grain, knots, splits
        t=max(0,min(1,p.z/.355)); c=p-ax(t); a=math.atan2(c.y,c.x); q=V((math.cos(a)*3.1+t*2,math.sin(a)*3.1,p.z*26)); g=ridged(V((q.x*1.5,q.y*1.5,q.z*.55)),4); return .00095*(g-.55)-.0010*max(0,.16-abs(noise.noise(V((q.x*1.2,q.y*1.2,q.z*.35)))))/.16*.9
    puff(w,bark)
    out=[paint(w,WOOD,15000 if hi else 2600)]
    n=lambda t:V((math.cos(t*2*pi),math.sin(t*2*pi),0))
    # grip: a leather thong wound tight, each turn a little different
    turns=15; q=lambda t:.045+t*.27; rad=lambda t:.0150+.0010*math.sin(t*9)+.0012*math.sin(t*pi)
    H=lambda t:ax(q(t))+V((math.cos(t*turns*2*pi),math.sin(t*turns*2*pi),0))*rad(t); out.append(paint(band(turns*(30 if hi else 12),H,lambda t:V((math.cos(t*turns*2*pi),math.sin(t*turns*2*pi),0)),.0068,.0017),LEATHER))
    # bronze: pommel, collar with a rope edge, a ring of studs, wire up the shaft, a band under the claws
    met=[]
    base=ax(0); pom=lathe([(0,-.020),(.006,-.0195),(.0105,-.016),(.0125,-.011),(.0135,-.006),(.0155,-.004),(.0155,.000),(.0140,.002),(.0148,.006),(.0148,.012),(.0132,.014),(0,.014)],40 if hi else 18); pom.data.transform(Matrix.Translation(base+V((0,0,.002)))); met.append(pom)
    for t0,k in((.335,1.0),(.93,.86)):
        c=ax(t0); col=lathe([(.0150*k,-.012),(.0168*k,-.0115),(.0172*k,-.009),(.0158*k,-.0075),(.0160*k,.0075),(.0174*k,.009),(.0170*k,.0115),(.0150*k,.012)],44 if hi else 18); col.data.transform(Matrix.Translation(c)@tan(t0).to_track_quat('Z','Y').to_matrix().to_4x4()); met.append(col)
        for i in range(9 if hi else 6): a=i/(9 if hi else 6)*2*pi; s_=sph((0,0,0),.0021,(1,1,1),2 if hi else 1); s_.data.transform(Matrix.Translation(c+tan(t0).to_track_quat('Z','Y').to_matrix()@V((math.cos(a)*.0163*k,math.sin(a)*.0163*k,0)))); met.append(s_)
    bm=bmesh.new(); bm.from_mesh(w.data); hug=BVHTree.FromBMesh(bm); bm.free()
    def W(t):               # copper wire pulled tight over every knot
        T1=.40+t*.17 if t<.5 else .74+(t-.5)*.30; a=t*13*2*pi; c=ax(T1); d=V((math.cos(a),math.sin(a),0)); h=hug.ray_cast(c+d*.05,-d,.05); return h[0]+d*.0004 if h[0] else c+d*.011
    for a_,b_ in((0,.5),(.501,1)): met.append(tube(lambda t,a_=a_,b_=b_:W(a_+(b_-a_)*t),230 if hi else 70,.00095,6))
    for m in met: out.append(paint(m,METAL,None,crisp=.6))
    c0=tip+V((0,0,.003)); cr=[shard(c0,(.06,.02,1),.050,.0098,6),shard(c0+V((.006,.002,.004)),(.42,.15,1),.027,.0052,5),shard(c0+V((-.005,.004,.002)),(-.45,.25,1),.024,.0046,5),shard(c0+V((0,-.006,.004)),(.05,-.5,1),.021,.0042,5)]
    gem=sph(base+V((0,0,-.0165)),.0072,(1,1,.75),2)
    for c in cr+[gem]: out.append(paint(c,CRYSTAL,None,True))
    return merge(out,'wand'),tip+V((0,0,.034))
def openness(o,rays=40,dist=.22,lo=.18):
    # how much of the surroundings each point sees: what lies deep in a fold stays dark
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); bvh=BVHTree.FromBMesh(bm); bm.free(); N=normals(o); c=me.color_attributes['Color'].data; D=[]
    for i in range(rays): z=1-(i+.5)/rays; a=i*2.399963; s=math.sqrt(1-z*z); D.append(V((math.cos(a)*s,math.sin(a)*s,z)))
    for v,n in zip(me.vertices,N):
        col=c[v.index].color
        if int(col[0]*16+.5)==TRIM: continue
        q=n.to_track_quat('Z','Y').to_matrix(); p=v.co+n*.0025; h=0
        for d in D:
            r=bvh.ray_cast(p,q@d,dist)
            if r[0] is not None: h+=1-(r[3]/dist)**.6
        c[v.index].color=(col[0],col[1],col[2],max(lo,1-h/rays*1.25))
def export(objs,path,anim=False):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_animations=anim,export_animation_mode='ACTIONS',export_yup=True,export_texcoords=False,export_normals=True,export_all_influences=False,export_morph=False)
    import os; print('##',path,os.path.getsize(path)//1024,'KB')
COL=[(.055,.055,.095),(.34,.22,.08),(.085,.045,.026),(.42,.29,.13),(.45,.25,.17),(.36,.30,.22),(.11,.062,.034),(.35,.6,1),(.002,.002,.002),(.10,.09,.075),(.10,.35,.20),(.5,.44,.33)]
def look(objs,path,cam,at,res=(900,900),spp=20,lens=50):
    from preview import render
    for o in bpy.context.scene.collection.all_objects: o.hide_render=o not in objs
    mt=bpy.data.materials.new('m'); mt.use_nodes=True; n=mt.node_tree; at_=n.nodes.new('ShaderNodeVertexColor'); at_.layer_name='Color'; sp=n.nodes.new('ShaderNodeSeparateColor'); rp=n.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.interpolation='CONSTANT'
    while len(rp.color_ramp.elements)<12: rp.color_ramp.elements.new(.5)
    for i,e in enumerate(rp.color_ramp.elements): e.position=max(0,(i-.5)/16); e.color=(*COL[i],1)
    mx=n.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1
    n.links.new(at_.outputs[0],sp.inputs[0]); n.links.new(sp.outputs[0],rp.inputs[0]); n.links.new(rp.outputs[0],mx.inputs[6]); n.links.new(at_.outputs[1],mx.inputs[7]); B=n.nodes['Principled BSDF']; n.links.new(mx.outputs[2],B.inputs[0]); B.inputs['Roughness'].default_value=.7
    for o in objs: o.data.materials.clear(); o.data.materials.append(mt)
    render(path,cam,at,res,spp,lens)
    for o in objs: o.data.materials.clear()
