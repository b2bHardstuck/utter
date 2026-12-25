import sys; sys.path.insert(0,'/home/claude/game/blender')
from lib import *
clear(); random.seed(7); pack=Pack()
def smin(a,b,k):
    h=max(k-abs(a-b),0)/k; return min(a,b)-h*h*k*.25
def grid_box(dx,dy,dz,cell):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for ax,d in enumerate((dx,dy,dz)):
        n=max(2,round(d/cell))
        for i in range(1,n):
            co=[0,0,0]; no=[0,0,0]; co[ax]=i/n-.5; no[ax]=1
            bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no)
    bmesh.ops.scale(bm,verts=bm.verts,vec=(dx,dy,dz)); return bm
def weather(o,sdf_cut,seed,amp=.02,freq=2.2,pits=.012):
    """push vertices onto worn surface: cut planes (chips) + erosion noise + pits"""
    me=o.data; sv=Vector((seed*13.7,seed*5.1,seed*9.3)); cav=[]
    cols=[]
    for v in me.vertices:
        p=v.co.copy(); q=sdf_cut(p)
        nrm=v.normal
        e=.45*fbm(q*freq+sv,2)+.8*fbm(q*freq*4.3+sv,4); r=ridged(q*freq*2.6+sv,4)-1
        d=amp*(e*.8-abs(min(r,0))*.35)
        pit=max(0,noise.noise(q*17+sv)-.3)*pits*3.5
        d-=pit
        v.co=q+nrm*d; cols.append(max(-1,min(1,(d+((q-p).length*-.15))/amp*.7)))
    me.update()
    mod(o,'REMESH',mode='VOXEL',voxel_size=max(.017,max(o.dimensions)/62)); curvature(o)
def curvature(o):
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); bm.normal_update(); c={v.index:0 for v in bm.verts}
    raw=[]
    for v in bm.verts:
        nb=[e.other_vert(v).co for e in v.link_edges]; raw.append((v.co-sum(nb,Vector())/len(nb)).dot(v.normal)/max(1e-5,sum((n-v.co).length for n in nb)/len(nb)) if nb else 0)
    for k in range(2): raw=[(raw[v.index]*2+sum(raw[e.other_vert(v).index] for e in v.link_edges))/(2+len(v.link_edges)) for v in bm.verts]
    bm.free(); a=me.attributes.new('cav','FLOAT','POINT'); a.data.foreach_set('value',[max(-1,min(1,x*5)) for x in raw])
    for f in me.polygons: f.use_smooth=True
def chips_box(dx,dy,dz,seed,bev=.013,nchip=5,big=.16):
    R=random.Random(seed); hx,hy,hz=dx/2,dy/2,dz/2; sv=Vector((seed,seed*2.2,seed*3.3)); planes=[]
    nchip=nchip*4
    for i in range(nchip):
        c=Vector((R.choice((-hx,hx)),R.choice((-hy,hy)),R.choice((-hz,hz))))
        ax=R.randrange(5)
        n=Vector((R.uniform(.4,1)*math.copysign(1,c.x),R.uniform(.4,1)*math.copysign(1,c.y),R.uniform(.4,1)*math.copysign(1,c.z)))
        if ax<3: n[ax]*=.35*R.uniform(-1,1); c[ax]=R.uniform(-1,1)*(hx,hy,hz)[ax]
        n.normalize(); planes.append((n,n.dot(c)-(R.uniform(.25,.5)*big if i%7==0 else R.uniform(.08,.3)*big)))
    def f(p):
        # rounded edges with noise-varying radius
        b=bev*(1+1.4*noise.noise(p*2.3+sv)); b=max(.005,b)
        q=Vector(p); inner=Vector((max(-hx+b,min(hx-b,q.x)),max(-hy+b,min(hy-b,q.y)),max(-hz+b,min(hz-b,q.z))))
        d=q-inner
        if d.length>1e-6: q=inner+d.normalized()*min(d.length,b)
        for n,k in planes:
            s=n.dot(q)-(k+.022*noise.noise(q*8+sv)+.01*noise.noise(q*21+sv))
            if s>0: q=q-n*s
        return q
    return f
def lods(o,targets):
    n=sum(len(p.vertices)-2 for p in o.data.polygons); out=[]
    for t in targets:
        c=dup(o); 
        if t<n: mod(c,'DECIMATE',ratio=t/n)
        # carry shading detail from the dense sculpt onto the reduced mesh
        for f in c.data.polygons: f.use_smooth=True
        m=c.modifiers.new('dt','DATA_TRANSFER'); m.object=o; m.use_loop_data=True; m.data_types_loops={'CUSTOM_NORMAL'}; m.loop_mapping='POLYINTERP_NEAREST'
        apply_mods(c); out.append(c)
    return out
def block(dx,dy,dz,seed,cell=.036,**k):
    o=obj_from_bm(grid_box(dx,dy,dz,cell)); kw={a:k.pop(a) for a in ('bev','nchip','big') if a in k}
    weather(o,chips_box(dx,dy,dz,seed,**kw),seed,**k); return o
def fracture(src,n,seed,name,meta):
    """voronoi fracture with rough, unweathered interior faces"""
    R=random.Random(seed); d=src.dimensions if src.dimensions.length>0 else Vector((1,1,1))
    bb=[Vector(c) for c in src.bound_box]; lo=Vector(map(min,zip(*bb))); hi=Vector(map(max,zip(*bb)))
    pts=[Vector([R.uniform(lo[i],hi[i])*.8 for i in range(3)]) for _ in range(n)]
    ids=[]
    for i,p in enumerate(pts):
        bm=bmesh.new(); bm.from_mesh(src.data); fl=bm.faces.layers.float.new('fresh') if not bm.faces.layers.float.get('fresh') else bm.faces.layers.float['fresh']
        for j,q in enumerate(pts):
            if i==j or not bm.verts: continue
            r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(p+q)/2,plane_no=(q-p),clear_outer=True)
            ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
            if ed:
                try:
                    f=bmesh.ops.edgenet_fill(bm,edges=ed)
                    for x in f['faces']: x[fl]=1.0
                except Exception: pass
        if len(bm.faces)<6: bm.free(); continue
        bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
        big=[e for e in bm.edges if e.calc_length()>.16 and all(f[fl]>.5 for f in e.link_faces)]
        if big: bmesh.ops.subdivide_edges(bm,edges=big,cuts=2,use_grid_fill=True)
        for v in bm.verts:
            if v.link_faces and all(f[fl]>.5 for f in v.link_faces): v.co+=Vector([noise.noise(v.co*6+Vector((k*9,seed,0))) for k in range(3)])*.035
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
        c=sum((v.co for v in bm.verts),Vector())/len(bm.verts)
        for v in bm.verts: v.co-=c
        o=obj_from_bm(bm); mod(o,'TRIANGULATE')
        nt=len(o.data.polygons)
        if nt>150: mod(o,'DECIMATE',ratio=150/nt)
        for f in o.data.polygons: f.use_smooth=False
        nm=f'{name}{len(ids)}'; pack.add(nm,[o],kind='shard',at=[round(c.x,3),round(c.z,3),round(-c.y,3)]); ids.append(nm)
    meta.append(ids); return ids
SH={}
def emit(name,o,tris,**m):
    pack.add(name,lods(o,tris),**m)
# --- ashlar
for i in range(5): 
    o=block(1.5,.7,.75,10+i,cell=.04,nchip=4+i,big=.2); emit(f'wall{i}',o,(1500,170),kind='block')
    if i<2: fracture(lods(o,(700,))[0],6,30+i,f'wallS{i}_',SH.setdefault('wall',[]))
for i in range(3): emit(f'wallh{i}',block(.75,.7,.75,20+i,nchip=4,big=.16),(1000,130),kind='block')
for i in range(4): emit(f'ash{i}',block(1.0,.6,.5,40+i,cell=.034,nchip=5,big=.15),(1200,140),kind='block')
for i in range(3): emit(f'cop{i}',block(1.5,.95,.3,50+i,nchip=6,big=.2),(1000,130),kind='block')
# --- floor slabs: shallow relief, worn centres, some split
for i in range(6):
    dx=dy=1.25
    o=block(dx-.02,dy-.02,.26,60+i,cell=.036,nchip=3+i%3,big=.09,amp=.009,freq=1.6,bev=.018)
    if i>=4:   # hairline crack carved as displaced ridge
        R=random.Random(i); a=R.uniform(0,3); n=Vector((math.cos(a),math.sin(a),0))
        for v in o.data.vertices:
            s=n.dot(v.co)+.09*fbm(v.co*3+Vector((i,0,0)),3)
            if v.co.z>.05: v.co.z-=.05*math.exp(-(s/.022)**2)-.012*(1 if s>0 else 0)
        o.data.update()
    emit(f'slab{i}',o,(800,90),kind='slab')
    if i in(0,4): fracture(lods(o,(300,))[0],6,70+i,f'slabS{i}_',SH.setdefault('slab',[]))
# --- clustered gothic column (round core + 4 engaged shafts)
def lathe(prof,seg,cluster=0,seed=0,cell=.05):
    pts=[]
    for (r0,z0),(r1,z1) in zip(prof,prof[1:]):
        n=max(1,round(math.hypot(r1-r0,z1-z0)/cell))
        for k in range(n): t=k/n; pts.append((r0+(r1-r0)*t,z0+(z1-z0)*t))
    pts.append(prof[-1]); bm=bmesh.new(); rings=[]
    def rad(r,a):
        if not cluster: return r
        # union of circle r*.8 with 4 shafts
        best=r*.8
        for s in range(4):
            c=s*math.pi/2; R=r*.66; q=r*.36; d=a-c; d=math.atan2(math.sin(d),math.cos(d)); disc=q*q-(R*math.sin(d))**2
            if disc>0 and math.cos(d)>0: best=max(best,R*math.cos(d)+math.sqrt(disc))
        return best
    for r,z in pts: rings.append([bm.verts.new((rad(r,2*math.pi*j/seg)*math.cos(2*math.pi*j/seg),rad(r,2*math.pi*j/seg)*math.sin(2*math.pi*j/seg),z)) for j in range(seg)])
    for a,b in zip(rings,rings[1:]):
        for j in range(seg): bm.faces.new((a[j],a[(j+1)%seg],b[(j+1)%seg],b[j]))
    for ring,s in((rings[0],-1),(rings[-1],1)):
        # concentric caps for displacement detail
        prev=ring; c=Vector((0,0,ring[0].co.z))
        for k in(.75,.5,.25):
            cur=[bm.verts.new(c+(v.co-c)*k) for v in ring]
            for j in range(seg):
                q=(prev[j],prev[(j+1)%seg],cur[(j+1)%seg],cur[j]); bm.faces.new(q if s>0 else q[::-1])
            prev=cur
        bm.faces.new(prev if s>0 else prev[::-1])
    bm.normal_update(); return obj_from_bm(bm)
def chip_any(seed,n,big,R0,H):
    R=random.Random(seed); pl=[]
    for i in range(n):
        a=R.uniform(0,6.28); s=R.choice((-1,1)); nn=Vector((math.cos(a),math.sin(a),s*R.uniform(.2,1.3))).normalized()
        pl.append((nn,nn.dot(Vector((math.cos(a)*R0,math.sin(a)*R0,s*H/2)))-R.uniform(.2,1)*big))
    def f(p):
        q=Vector(p)
        for nn,k in pl:
            s=nn.dot(q)-(k+.02*noise.noise(q*8))
            if s>0: q=q-nn*s
        return q
    return f
h=.62
for i in range(4):
    o=lathe([(.42,-h/2),(.44,-h/2+.02),(.44,h/2-.02),(.42,h/2)],112,1,cell=.034); weather(o,chip_any(80+i,8+i*3,.06,.42,h),80+i,amp=.014); emit(f'drum{i}',o,(1500,190),kind='drum')
    if i==1: fracture(lods(o,(600,))[0],6,90,'drumS0_',SH.setdefault('drum',[]))
o=lathe([(.62,-.22),(.64,-.2),(.64,-.06),(.6,-.03),(.63,.02),(.6,.07),(.5,.1),(.52,.14),(.5,.19),(.44,.22)],72); weather(o,chip_any(95,12,.05,.6,.4),95,amp=.012); emit('cbase',o,(1000,200),kind='drum')
# capital: flared bell with carved leaves
o=lathe([(.43,-.27),(.47,-.25),(.44,-.22),(.46,-.1),(.54,.04),(.68,.14),(.72,.16),(.72,.27)],96,cell=.03)
for v in o.data.vertices:
    a=math.atan2(v.co.y,v.co.x); r=math.hypot(v.co.x,v.co.y)
    if -.21<v.co.z<.14 and r>.4:
        t=(v.co.z+.21)/.35; leaf=abs(math.sin(a*4+(math.pi/8 if t<.5 else 0)*4))**.6; curl=math.sin(min(1,(t*2%1)*1.15)*math.pi)
        d=.06*leaf*curl+.012*math.cos(a*32); v.co.x+=math.cos(a)*d; v.co.y+=math.sin(a)*d
    if v.co.z>.15: # square-ish abacus
        k=1/max(abs(math.cos(a)),abs(math.sin(a))); k=min(k,1.28); v.co.x*=k*.9; v.co.y*=k*.9
o.data.update(); weather(o,chip_any(97,8,.05,.66,.5),97,amp=.008); emit('capital',o,(2200,350),kind='drum')
# --- voussoirs, inner radius 2.3 outer 2.85, 11 per semicircle, depth .7
da=math.pi/11
for i in range(3):
    bm=grid_box(da,.7,.55,.034/2.5)
    bm2=bm
    for v in bm2.verts:
        a=v.co.x; r=2.575+v.co.z
        mould=.05 if abs(v.co.y)>.27 and v.co.z<-.18 else 0
        v.co=Vector((math.sin(a)*(r+mould),v.co.y,math.cos(a)*(r+mould)-2.575))
    bm2.normal_update(); o=obj_from_bm(bm2); R=random.Random(i)
    weather(o,chip_any(110+i,8,.07,.42,.55),110+i,amp=.014); emit(f'vous{i}',o,(1200,140),kind='block')
# --- rubble / boulders
for i in range(5):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=.5); R=random.Random(120+i); pl=[(Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(),R.uniform(.24,.42)) for _ in range(12)]
    for v in bm.verts:
        for n,k in pl:
            s=n.dot(v.co)-k
            if s>0: v.co-=n*s*.97
    bm.normal_update(); o=obj_from_bm(bm); weather(o,lambda p:Vector(p),120+i,amp=.03,freq=3); emit(f'rock{i}',o,(1000,120),kind='rock')
# --- lancet window tracery (2.25w x 3.5h x .28)
def tube(path,r,seg=8,closed=False):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=2; sp=cu.splines.new('POLY'); sp.points.add(len(path)-1); sp.use_cyclic_u=closed
    for p,q in zip(sp.points,path): p.co=(*q,1)
    o=bpy.data.objects.new('c',cu); bpy.context.scene.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(n); bpy.data.objects.remove(o); return n
def lancet(w,z0,zs,x0=0,n=14):
    # two-centred pointed arch
    pts=[(x0-w/2,0,z0),(x0-w/2,0,zs)]; R=w*1.0
    for k in range(1,n+1):
        a=math.pi-(math.pi/3)*k/n; pts.append((x0+w/2+R*math.cos(a),0,zs+R*math.sin(a)))
    for k in range(n-1,-1,-1):
        a=(math.pi/3)*k/n; pts.append((x0-w/2+R*math.cos(a),0,zs+R*math.sin(a)))
    pts.append((x0+w/2,0,z0)); return pts
parts=[tube(lancet(2.0,-1.75,.1),.13),tube(lancet(.95,-1.75,-.35,-.5),.075),tube(lancet(.95,-1.75,-.35,.5),.075)]
def ring(cx,cz,r,n=28): return [(cx+r*math.cos(6.2832*i/n),0,cz+r*math.sin(6.2832*i/n)) for i in range(n)]
parts.append(tube(ring(0,.92,.43),.075,closed=True))
for k in range(4): a=math.pi/4+k*math.pi/2; parts.append(tube(ring(.2*math.cos(a),.92+.2*math.sin(a),.17,18),.045,closed=True))
parts.append(tube([(-1.1,0,-1.75),(1.1,0,-1.75)],.12))
o=join(parts); o.scale=(1,1.5,1); bpy.context.view_layer.update(); o.data.transform(o.matrix_world); o.scale=(1,1,1)
mod(o,'REMESH',mode='VOXEL',voxel_size=.028); 
for v in o.data.vertices: v.co+=v.normal*(.012*fbm(v.co*7,3))
o.data.update(); 
# cut into 6 chunks
cuts=[(-1.2,0,-1.9,-.75),(0,1.2,-1.9,-.75),(-1.2,0,-.75,.45),(0,1.2,-.75,.45),(-1.2,1.2,.45,2)]
for i,(x0,x1,z0,z1) in enumerate(cuts):
    bm=bmesh.new(); bm.from_mesh(o.data)
    for co,no in(((x0,0,0),(-1,0,0)),((x1,0,0),(1,0,0)),((0,0,z0),(0,0,-1)),((0,0,z1),(0,0,1))):
        r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True)
        ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
        if ed: bmesh.ops.holes_fill(bm,edges=ed)
    c=Vector(((x0+x1)/2 if x1-x0<2 else 0,0,(z0+z1)/2)); bmesh.ops.translate(bm,verts=bm.verts,vec=-c); q=obj_from_bm(bm); curvature(q)
    pack.add(f'trac{i}',lods(q,(1400,260)),kind='tracery',at=[round(c.x,3),round(c.z,3),0])
json.dump(SH,open('/home/claude/game/blender/shards.json','w'))
pack.man['_shards']=SH; m=pack.man.pop('_shards'); pack.save('/home/claude/game/raw/masonry')
d=json.load(open('/home/claude/game/raw/masonry.json')); d['_shards']=SH; json.dump(d,open('/home/claude/game/raw/masonry.json','w'),separators=(',',':'))
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/masonry.blend')
