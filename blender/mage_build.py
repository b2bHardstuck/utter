# Puts the mage together on the walking skeleton: clothes from mage_cloth.blend, then boots, gloves, belt, book, vials, clasp, mask, wand.
import sys; sys.argv=['x']; exec(open('/home/claude/game/blender/gear.py').read())
import time; T0=time.time(); log=lambda *a:print('##',round(time.time()-T0),*a,flush=True)
bpy.ops.wm.open_mainfile(filepath='/home/claude/game/blender/mage_fit.blend'); P='mixamorig:'; A='/home/claude/asset_src/'
C={o.name[2:]:o for o in bpy.data.objects if o.name.startswith('C_')}; 
for o in list(bpy.data.objects):
    if o.type!='MESH' or not o.name.startswith('C_'): bpy.data.objects.remove(o)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)
before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=A+'git/mrdoob_three.js/examples/models/gltf/Xbot.glb'); no=[o for o in bpy.data.objects if o not in before]
xa=[o for o in no if o.type=='ARMATURE'][0]; xa.data.pose_position='REST'; bpy.context.view_layer.update(); AW=xa.matrix_world.copy(); J=lambda n:(AW@xa.data.bones[P+n].matrix_local).translation.copy()
src=[o for o in no if o.type=='MESH' and 'Beta' in o.name]; BW=[];BP=[];hand=[];torso=[]
for o in src:
    gn={g.index:g.name[len(P):] for g in o.vertex_groups}; M=o.matrix_world
    ws=[{gn[g.group]:g.weight for g in v.groups if g.weight>.02} for v in o.data.vertices]; BW+=ws; BP+=[M@v.co for v in o.data.vertices]
    bm=bmesh.new(); bm.from_mesh(o.data); bm.transform(M); bm.verts.ensure_lookup_table()
    kill=[f for f in bm.faces if not all(any('Hand' in k for k,x in ws[v.index].items() if x>.3) for v in f.verts)]; bmesh.ops.delete(bm,geom=kill,context='FACES'); hand.append(new(bm)); bm=bmesh.new(); bm.from_mesh(o.data); bm.transform(M); bm.verts.ensure_lookup_table(); keepz=lambda v:.98<v.co.z<1.53 and abs(v.co.x)<.17
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not all(keepz(v) for v in f.verts)],context='FACES'); torso.append(new(bm))
TORSO=join(torso); [bpy.data.objects.remove(h) for h in torso]
bm=bmesh.new(); bm.from_mesh(TORSO.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0005); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0); bm.to_mesh(TORSO.data); bm.free()
for o in no:
    if o.type=='MESH': bpy.data.objects.remove(o)
kd=KDTree(len(BP)); [kd.insert(p,i) for i,p in enumerate(BP)]; kd.balance()
def near(p,k=6,ok=None):
    w={}
    for _,i,d in kd.find_n(p,k*4 if ok else k):
        for n,x in BW[i].items():
            if ok and not ok(n): continue
            w[n]=w.get(n,0)+x/(d*d+.00002)
    return w
def bind(o,fn):
    G={}
    for v in o.data.vertices:
        w={k:max(0,x) for k,x in fn(v.co).items()}; s_=sum(w.values()) or 1
        for k,x in sorted(w.items(),key=lambda q:-q[1])[:4]:
            if x/s_>.015: G.setdefault(k,[]).append((v.index,x/s_))
    for k,L in G.items():
        g=o.vertex_groups.new(name=P+k)
        for i,x in L: g.add([i],x,'REPLACE')
    return o
parts=[]; 
def add(o,m,w,**k):
    ar=sum(f.area for f in o.data.polygons); lim=int(60+3800*math.sqrt(ar)); t=k.pop('tris',None); full=k.pop('full',0); mod(o,'TRIANGULATE'); lim=full or min(lim,t or 10**9)
    parts.append(bind(paint(o,m,tris=lim if len(o.data.polygons)>lim*1.1 else None,**k),w)); return parts[-1]
fix=lambda n:(lambda p:{n:1})
S=J('LeftArm').x
# ---- clothes. Ragged hems, trimmed edges
def rows(o,n,m,closed=True): nn=n if closed else n+1; return lambda i:(i%nn,i//nn,nn)
def tatter(o,n,m,closed,deep,slits,seed,keep=0):
    q=rows(o,n,m,closed); rr=random.Random(seed); sl=[(rr.random(),rr.uniform(.4,1)) for _ in range(slits)]; me=o.data; kill=set()
    for v in me.vertices:
        j,i,nn=q(v.index); u=j/nn; t=i/m; c=deep*(.35+.65*(noise.noise(V((math.cos(u*2*pi)*7,math.sin(u*2*pi)*7,seed)))*.5+.5)+.30*(noise.noise(V((u*90,seed,0)))))
        for a,l in sl:
            d=abs((u-a+.5)%1-.5)*nn
            if d<.8+1.6*max(0,(t-(1-l*.16))/.16): c=max(c,l*.16)
        if t>1-c: kill.add(v.index)
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in kill],context='VERTS'); bm.to_mesh(me); bm.free()
def clothes(k,n,m,closed,tris,trim=(),mat=CLOTH,tat=None,cut=None):
    o=C[k]; mod(o,'SMOOTH',iterations=3 if k in('cape','hood') else 2,factor=.5); q=rows(o,n,m,closed); nn=n if closed else n+1; me=o.data; G={g.index:g.name for g in o.vertex_groups}; co=[v.co.copy() for v in me.vertices]; no=normals(o); wt=[[(G[g.group],g.weight) for g in v.groups] for v in me.vertices]
    for S_,wd in trim:      # S_: list of (row line, column line) index functions along the strip; wd cells wide
        L=S_['n']; at=S_['at']; bm=bmesh.new(); cl=bm.verts.layers.float_color.new('Color'); g=[]; W=[]
        for i in range(L):
            row=[]
            for j in range(wd+3):     # rolled over the edge at one side
                jj=min(max(j-1,0),wd); x=at(i,jj); off=.0004 if j==0 else .0030 if 0<j<=wd else .0006; s_=1
                if j==0: x=at(i,0); s_=-1; off=.0022
                v=bm.verts.new(co[x]+no[x]*off*s_); v[cl]=(TRIM/16,.62 if 0<j<=wd else .3,(i/(L-1))*S_['len']%1.0 if False else i/(L-1)*S_['len'],jj/wd); row.append(v); W.append(wt[x])
            g.append(row)
        for a_,b_ in list(zip(g,g[1:]))+([(g[-1],g[0])] if S_.get('loop') else []):
            for j in range(wd+2): bm.faces.new((a_[j],a_[j+1],b_[j+1],b_[j]))
        t=new(bm); mod(t,'TRIANGULATE')
        for f in t.data.polygons: f.use_smooth=True
        for i,L_ in enumerate(W):
            for nm,x in L_: (t.vertex_groups.get(nm) or t.vertex_groups.new(name=nm)).add([i],x,'REPLACE')
        t.data.color_attributes.active_color=t.data.color_attributes['Color']; parts.append(t); log(' trim',k,len(t.data.polygons))
    paint(o,mat); 
    if tat: tatter(o,n,m,closed,*tat)
    if cut:
        me=o.data; keep_=len(me.vertices); bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        if keep_==len(co): bmesh.ops.delete(bm,geom=[v for v in bm.verts if cut(v.index%nn,v.index//nn)],context='VERTS'); bm.to_mesh(me)
        bm.free()
    slim(o,tris); o.data.color_attributes.active_color=o.data.color_attributes['Color']; parts.append(o); log(k,len(o.data.polygons))
# lengths are in units the shader counts its knots in (x44 per unit)
bv=BVHTree.FromObject(C['coat'],bpy.context.evaluated_depsgraph_get())
def on(a,z,o_=.0):
    c=V((0,.004,z)); d=V((math.cos(a),math.sin(a),0)); h=bv.ray_cast(c+d*.6,-d,.6); r=(h[0]-c).length if h[0] else .165; return c+d*(max(r,.13)+o_),d
RB=[max(on(2*pi*(i+k)/96,z)[0].xy.length for k in(-1,0,1) for z in(1.035,1.05,1.065)) for i in range(96)]; RB=[sum(RB[(i+k)%96] for k in range(-4,5))/9 for i in range(96)]
for v in C['coat'].data.vertices:
    f=1-sm(.022,.062,abs(v.co.z-1.050))
    if f>0:
        q=V((v.co.x,v.co.y-.004,0)); r=q.length; u=(math.atan2(q.y,q.x)/(2*pi))%1*96; a_=int(u)%96; t_=RB[a_]*(1-u%1)+RB[(a_+1)%96]*(u%1)-.001; q=q*((r+(max(r,t_)-r)*f)/r); v.co.x=q.x; v.co.y=q.y+.004
C['coat'].data.update()
clothes('under',150,64,True,3600,(),LINEN,(.05,7,3),None)
cn=211; edge=lambda c0,dr:dict(n=99,at=lambda i,j:(5+i)*cn+(c0+dr*j),len=.70)
clothes('coat',210,112,False,15000,[(edge(0,1),3),(edge(210,-1),3)],CLOTH,(.07,9,5))
for S_ in('Left','Right'): clothes('sleeve'+S_,76,74,True,4600,[(dict(n=77,at=lambda i,j:(74-j)*76+i%76,len=.55),4)],cut=lambda j,i:i<17)
clothes('cape',190,46,True,7000,[(dict(n=191,at=lambda i,j:(46-j)*190+i%190,len=1.0),4)])
clothes('hood',96,60,True,5000,[(dict(n=97,at=lambda i,j:j*96+i%96,len=.5),3)])
# ---- a dark shirt under it all, creased where a body bends
cb=BVHTree.FromObject(C['coat'],bpy.context.evaluated_depsgraph_get()); RT=[[None]*64 for _ in range(27)]
for i in range(27):
    z=1.00+i*.0175
    for k in range(64):
        a=k/64*2*pi; d=V((math.cos(a),math.sin(a),0)); h=cb.ray_cast(V((0,.004,z)),d,.4); RT[i][k]=h[0].xy.length if h[0] and abs(((a+pi/2+pi)%(2*pi))-pi)>.55 else None
    for k in range(64):
        if RT[i][k] is None:
            l=next(q for q in range(1,64) if RT[i][(k-q)%64] is not None) if any(x is not None for x in RT[i]) else 0; r=next(q for q in range(1,64) if RT[i][(k+q)%64] is not None); RT[i][k]=(RT[i][(k-l)%64]*r+RT[i][(k+r)%64]*l)/(l+r)*(1-.10*min(l,r)/8)
for _ in range(3): RT=[[(RT[i][k-1]+2*RT[i][k]+RT[i][(k+1)%64]+RT[max(0,i-1)][k]+RT[min(26,i+1)][k])/6 for k in range(64)] for i in range(27)]
def shirt(u,t): i=min(26,int(round(t*26))); k=int(round(u*64))%64; a=u*2*pi; r=RT[i][k]-.013+.0030*noise.noise(V((math.cos(a)*3,math.sin(a)*3,t*16))); return V((math.cos(a)*r,.004+math.sin(a)*r,1.00+i*.0175))
tb=grid(64,26,shirt)
add(tb,LINEN,near,full=2400); log('shirt')
# ---- gloves: the skeleton's own fingers, but one skin of leather over them
g=join(hand); [bpy.data.objects.remove(h) for h in hand]; bm=bmesh.new(); bm.from_mesh(g.data); bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0); bm.to_mesh(g.data); bm.free()
mod(g,'REMESH',mode='VOXEL',voxel_size=.0026); mod(g,'SMOOTH',iterations=5,factor=.5); puff(g,lambda p:.0016+.0009*ridged(p*70,3)*.5); add(g,LEATHER,near,full=5200); log('gloves')
for s,S_ in((1,'Left'),(-1,'Right')):
    f=S_+'ForeArm'; w0,e0=J(S_+'Hand'),J(f); ax_=lambda t,w0=w0,e0=e0:w0+(e0-w0)*t; F=lambda p,f=f,S_=S_:{f:1}
    br=grid(56,26,lambda u,t:ax_(.05+t*.24)+V((0,math.cos(u*2*pi)*1.0,math.sin(u*2*pi)))*(.0365+.002*t+.0025*math.sin(t*pi)+.0008*noise.noise(V((u*9,t*7,s)))))
    if s<0: br.data.flip_normals()
    add(br,LEATHER,F)
    for t in(.13,):
        r=.0385+.004*t; N_=lambda u:V((0,math.cos(u*2*pi),math.sin(u*2*pi))); add(band(48,lambda u,t=t,r=r:ax_(t)+N_(u)*r,N_,.011,.0022,True),LEATHER,F); add(buckle(ax_(t)+V((0,1,0))*(r+.0022),(0,1,0),(0,0,1),.015,.013,.0016),METAL,F,tris=500)
    # boots: a last, a shaft that has slumped, a cuff, straps, a sole with a heel
    an,toe,kn=J(S_+'Foot'),J(S_+'ToeBase'),J(S_+'Leg'); fw=V((toe.x-an.x,toe.y-an.y,0)).normalized(); x0=an.x
    shaft=[sph(V((an.x*(1-t)+kn.x*t,(an.y*(1-t)+kn.y*t)+.006,.075+t*.40)),.052+.020*sm(.1,.9,t)+.0035*math.sin(t*38+.5*s),(1,1.04,.8),3) for t in[i/15 for i in range(16)]]
    H_=V((an.x,an.y+.030,.045)); foot=limb([H_,V((an.x,an.y-.02,.062)),V((an.x,an.y,0))+fw*.075+V((0,0,.052)),V((an.x,an.y,0))+fw*.145+V((0,0,.040)),V((an.x,an.y,0))+fw*.200+V((0,0,.034))],[.040,.047,.044,.043,.033])
    b=organic(shaft+foot,.0050,4); 
    def wr(p,s=s): z=p.z; cr=math.exp(-((z-.10)/.05)**2)+.7*math.exp(-((z-.26)/.09)**2); a=math.atan2(p.y-an.y,p.x-an.x); return .0024*cr*math.sin(z*105+2.6*math.sin(a*2+s)+7*noise.noise(p*11))+.0012*ridged(p*38,3)
    puff(b,wr)
    for v in b.data.vertices: v.co.z=max(v.co.z,.010)
    WB=lambda p,S_=S_,an=an,toe=toe:{S_+'Leg':sm(.085,.17,p.z),S_+'Foot':(1-sm(.085,.17,p.z))*(1-sm(-.02,.03,(toe.y-p.y))),S_+'ToeBase':(1-sm(.085,.17,p.z))*sm(-.02,.03,(toe.y-p.y))}
    add(b,LEATHER,WB,tris=4600)
    # sole
    ol=[]; 
    for i in range(40):
        a=2*pi*i/40; y=math.sin(a); L_=.148; w=.041+.009*sm(-.1,.7,y)-.005*(1 if y<-.2 else 0); ol.append(V((an.x,an.y-.055,0))+V((fw.y*-1,fw.x,0))*math.cos(a)*w*(1.05 if s*math.cos(a)>0 else .95)+fw*(y*L_))
    bm=bmesh.new(); vs=[bm.verts.new((p.x,p.y,0)) for p in ol]; f_=bm.faces.new(vs); r_=bmesh.ops.extrude_face_region(bm,geom=[f_]); bmesh.ops.translate(bm,verts=[v for v in r_['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,.017)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.003,segments=2,affect='EDGES'); so=new(bm); add(so,LEATHER,WB,crisp=.8)
    bvh=BVHTree.FromObject(b,bpy.context.evaluated_depsgraph_get())
    def ring(z,tilt,b_=bvh,an=an):
        def f(u):
            a=u*2*pi; c=V((an.x,an.y+.004,z)); d=V((math.cos(a),math.sin(a),0)); o_=c+d*.2+V((0,0,-d.y*tilt)); h=b_.ray_cast(o_,-d,.25); return (h[0] if h[0] else c+d*.06)+d*.001
        return f
    for z,t_ in((.115,.25),(.235,.05),(.33,-.04)):
        f=ring(z,t_); N2=lambda u:V((math.cos(u*2*pi),math.sin(u*2*pi),0)); add(band(44,f,N2,.017,.0030,True),LEATHER,WB); k=(.0 if s>0 else .5); add(buckle(f(k)+N2(k)*.004,N2(k),(0,0,1),.021,.022,.0021),METAL,WB,tris=600)
    cf=ring(.425,0); add(grid(48,5,lambda u,t:cf(u)+V((math.cos(u*2*pi),math.sin(u*2*pi),0))*(.004+.010*math.sin(t*pi)+.004*t)+V((0,0,.028-t*.060+.006*noise.noise(V((u*8,s,0)))))),LEATHER,WB)
log('boots')
# ---- belt over the coat
def bp(u,z=1.052,e=.003): i=u*96; a,f=int(i)%96,i%1; r=RB[a]*(1-f)+RB[(a+1)%96]*f+e; q=u*2*pi; return V((math.cos(q)*r,.004+math.sin(q)*r,z+.004*math.sin(q*2)))
Nn=lambda u:V((math.cos(u*2*pi),math.sin(u*2*pi),0)); HW=lambda p:dict(Hips=1)
add(band(96,bp,Nn,.046,.0060,True),LEATHER,HW); add(band(96,lambda u:bp(u,1.010+.030*math.cos((u-.62)*2*pi),.010),Nn,.024,.0045,True),LEATHER,HW)
fr=.75; add(buckle(bp(fr)+V((0,-.0095,0)),(0,-1,0),(0,0,1),.060,.058,.0046),METAL,HW,tris=1500)
for i in range(22):
    u=(fr+.05+i*.041)%1; p=bp(u)+Nn(u)*.0075; add(sph(p,.0042,(1,1,1),2),METAL,HW)
def hang(u0,z0,L,w,sw=.0):      # a strap end that lies on the coat
    def f(t): z=z0-t*L; q,d=on(u0*2*pi+sw*math.sin(t*2.6),z,.0055); return q
    return band(26,f,lambda t:on(u0*2*pi,z0-t*L)[1],w,.0036)
WS=lambda p:(lambda t,L:dict(Hips=1-.8*t,LeftUpLeg=.8*t*L,RightUpLeg=.8*t*(1-L)))(1-sm(.60,1.02,p.z),.5+.5*max(-1,min(1,p.x/.12)))
add(hang(fr+.022,1.045,.34,.030,.05),LEATHER,WS); add(hang(fr-.030,1.02,.22,.022,-.05),LEATHER,WS)
def pouch(u,z,w,h,d):
    p=bp(u,z,.004); n=Nn(u); s_=V((-n.y,n.x,0)); M=Matrix((s_,n,V((0,0,1)))).transposed().to_4x4(); M.translation=p+n*d*.5
    b=organic([box((0,0,0),(w,d,h),bev=.014),sph((0,.006,-h*.25),w*.46,(1,.62,.8))],.0035,3); puff(b,lambda q:.0016*ridged(q*40,3)); fl=grid(20,14,lambda a,t:V(((a-.5)*w*1.10*(1-.10*t**3),(-.5+min(1,t*2.0))*d*1.08+.004+.010*max(0,t-.5)*0,h*.53-(max(0,t-.5)*2)*h*.62+.004*math.sin(a*pi))),False); fl.data.flip_normals() if False else None
    kb=sph((0,d*.60,-h*.03),.0065,(1,.6,1),2)
    for o,m,k in((b,LEATHER,dict(tris=1300)),(fl,LEATHER,{}),(kb,METAL,{})): o.data.transform(M); add(o,m,HW,**k)
pouch(.545,.985,.085,.095,.046); pouch(.955,.980,.070,.080,.040)
# a small iron-bound book on the other hip, hung by two straps
u=.10; n=Nn(u); s_=V((-n.y,n.x,0)); M=Matrix((s_,n,V((0,0,1)))).transposed().to_4x4()@Matrix.Rotation(.10,4,'Y'); M.translation=bp(u,.915,.004)+n*.026
bk=[(box((0,.0185,0),(.105,.005,.145),bev=.002),LEATHER),(box((0,-.0185,0),(.105,.005,.145),bev=.002),LEATHER),(box((-.050,0,0),(.007,.040,.145),bev=.003),LEATHER),(box((.002,0,0),(.094,.031,.135)),PAGE)]
for sx in(-1,1):
    for sz in(-1,1): bk.append((box((sx*.044,.0205,sz*.064),(.019,.004,.019),bev=.0012),METAL))
bk+=[(organic([tor((0,.022,0),.020,.0022)]+limb([(-.018,.022,0),(.018,.022,0)],[.0018,.0018])+limb([(0,.022,-.018),(0,.022,.018)],[.0018,.0018]),.0011,1),METAL)]+[(box((x,.0,.082),(.013,.044,.03),bev=.002),LEATHER) for x in(-.028,.028)]+[(box((.054,.0,z),(.004,.043,.013),bev=.001),METAL) for z in(-.035,.035)]
for o,m in bk: o.data.transform(M); add(o,m,HW,tris=900 if len(o.data.polygons)>1200 else None,crisp=.7)
# three vials in loops
for i,u in enumerate((.665,.690,.715)):
    p=bp(u,.985,.013); v=lathe([(0,-.034),(.0085,-.033),(.0105,-.029),(.0105,.012),(.0085,.018),(.0050,.022),(.0050,.029),(.0062,.030)],16); v.data.transform(Matrix.Translation(p)); add(v,GLASS,HW); c=lathe([(0,.027),(.0052,.027),(.0058,.038),(0,.039)],12); c.data.transform(Matrix.Translation(p)); add(c,WOOD,HW); N3=lambda a,p=p:V((math.cos(a*2*pi),math.sin(a*2*pi),0)); add(band(16,lambda a,p=p:p+N3(a)*.0108+V((0,0,.004)),N3,.010,.0018,True),LEATHER,HW)
log('belt')
# ---- clasp and chain on the cape: a small rose window
cv_=BVHTree.FromObject(C['cape'],bpy.context.evaluated_depsgraph_get()); TW=lambda p:near(p,8,lambda n:n in('Spine2','Neck','Spine1'))
TW2=lambda p:(lambda z:dict(Spine=1-sm(1.16,1.27,z),Spine1=sm(1.16,1.27,z)*(1-sm(1.27,1.36,z)),Spine2=sm(1.27,1.36,z)))(p.z)
def chest(x,z): h=cv_.ray_cast(V((x,-.7,z)),V((0,1,0)),1.2); return h[0] if h[0] else V((x,-.13,z))
cz=J('Neck').z-.055; cc=chest(0,cz)+V((0,-.021,0)); rose=[tor((0,0,0),.034,.0042),tor((0,0,0),.0125,.0026)]
for i in range(8): a=i/8*2*pi+pi/8; rose+=[tor((math.cos(a)*.0225,0,math.sin(a)*.0225),.0078,.0019)]
rose+=[sph((0,-.002,0),.0085,(1,.7,1),3)]; ro=organic(rose,.0013,1); ro.data.transform(Matrix.Translation(cc)@Matrix.Rotation(-.18,4,'X')); add(ro,METAL,fix('Spine2'),tris=4200); gm=sph((0,-.006,0),.0062,(1,.6,1),2); gm.data.transform(Matrix.Translation(cc)); add(gm,CRYSTAL,fix('Spine2'))
for sx in(-1,1):
    pt=lambda t:chest(sx*(.030+.105*t),cz+.012+.045*t-.030*math.sin(t*pi))+V((0,-.0105,0)); n_=13
    for i in range(n_):
        a,b=pt(i/n_),pt((i+1)/n_); d=(b-a).normalized(); l=tor((0,0,0),.0052,.0013,1.35); l.data.transform(Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Rotation(pi/2*(i%2)+.3,4,'Z')); add(l,METAL,TW)
# three straps that keep the coat together over the chest
ct=BVHTree.FromObject(C['coat'],bpy.context.evaluated_depsgraph_get())
for z in(1.115,1.185,1.255):
    def cs(u,z=z):
        x=(u-.5)*.150; ys=[]
        for dx in(-.03,0,.03):
            h=ct.ray_cast(V((x+dx,-.6,z)),V((0,1,0)),.6); ys.append(h[0].y if h[0] and h[0].y<-.02 else None)
        ys=[y for y in ys if y is not None]; return V((x,(min(ys) if ys else -.135)-.004,z+.010*(u-.5)))
    yy=[cs(i/30).y for i in range(31)]
    for _ in range(40): yy=[min(yy[i],(yy[max(0,i-1)]+yy[i]+yy[min(30,i+1)])/3) for i in range(31)]
    ps=lambda t,z=z,yy=yy:(lambda i,f:V(((t-.5)*.150,yy[i]*(1-f)+yy[min(30,i+1)]*f,z+.010*(t-.5))))(min(30,int(t*30)),t*30-int(t*30))
    add(band(30,ps,lambda t:V((0,-1,0)),.017,.0030),LEATHER,TW2); add(buckle(ps(.62)+V((0,-.0040,0)),(0,-1,0),(0,0,1),.024,.023,.0022),METAL,TW2)
    for t in(.08,.92): add(sph(ps(t)+V((0,-.0030,0)),.0042,(1,.7,1),2),METAL,TW2)
# ---- under the hood: darkness, and a mask cut from old wood
hc=J('Head'); HD=fix('Head'); add(sph(hc+V((0,.022,.095)),.108,(.92,.92,1.18),4),DARK,HD,tris=700)
c=hc+V((0,-.040,.082)); mk=sph((0,0,0),.1,(.80,.86,1.34),7)
for v in mk.data.vertices:
    p=v.co; 
    if p.y>=0: continue
    x,z=p.x,p.z; ax_=abs(x); q=0
    p.x*=1-.36*sm(.02,-.13,z)*.9; p.z*=1.02                                              # narrow chin
    ez=.022+ax_*.36; ey=((ax_-.034)/.0215)**2+((z-ez)/.0072)**2; q+=.026*math.exp(-ey**1.6)                    # eyes, slanted, deep
    q-=.017*math.exp(-(x/.0095)**2)*sm(-.050,-.012,z)*(1-sm(.026,.060,z)); q-=.010*math.exp(-((z-.050-ax_*.30)/.0095)**2)*sm(.075,.02,ax_)   # nose, brow
    q+=.009*math.exp(-((ax_-.047)/.016)**2-((z+.022)/.026)**2)                           # hollow cheeks
    q+=.0075*math.exp(-((z+.062)/.0030)**2)*sm(.034,.024,ax_); q-=.004*math.exp(-((z+.062)/.013)**2)*sm(.040,.02,ax_)              # a thin mouth
    for k in range(4): q+=.0024*math.exp(-((ax_-(.018+k*.0135)-.05*abs(z+.05))/.0016)**2)*sm(-.075,-.095,z)                       # cut lines below
    for k in range(5): q+=.0022*math.exp(-((math.hypot(ax_*1.1,z-.028)-(.062+k*.0085))/.0015)**2)*sm(.045,.060,z)                      # and rays above
    q+=.0060*max(0,.05-abs(noise.noise(V((x*17+3,z*9,1)))))/.05*(1 if noise.noise(V((x*6,z*6,8)))>.12 else 0)                     # splits
    p.y+=q; p+=V((x,p.y,z)).normalized()*(.0008*ridged(V((x*60,z*14,p.y*60)),4))
mk.data.update(); bm=bmesh.new(); bm.from_mesh(mk.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().y>-.016],context='FACES'); mk=new(bm); mk.data.transform(Matrix.Translation(c)); add(mk,BONE,HD,full=6500)
for s in(-1,1):
    e=sph((0,0,0),.0062,(1.5,.5,.62),3); e.data.transform(Matrix.Translation(c+V((s*.0335,-.0585,.0345)))@Matrix.Rotation(-s*.35,4,'Y')); add(e,CRYSTAL,HD)
log('mask')
# ---- the wand in the right hand
wd,_=make_wand(False); d=V((-.42,-.9,.05)).normalized(); wd.data.transform(Matrix.Translation((-.80,.045,1.405))@d.to_track_quat('Z','X').to_matrix().to_4x4()@Matrix.Translation((0,0,-.085))); parts.append(bind(wd,fix('RightHand')))
mage=merge(parts,'mage'); log('tris',len(mage.data.polygons),'verts',len(mage.data.vertices)); openness(mage,36)
for x in mage.data.color_attributes['Color'].data:
    q=x.color
    if int(q[0]*16+.5)==BONE: x.color=(q[0],q[1],q[2],.45+.55*q[3])
log('.'); log('open')
mage.data.transform(AW.inverted()); mage.parent=xa; m_=mage.modifiers.new('Armature','ARMATURE'); m_.object=xa; xa.data.pose_position='POSE'
for ob in list(bpy.data.objects):
    if ob.name.startswith('Ico'): bpy.data.objects.remove(ob)
bpy.context.view_layer.objects.active=xa
def rot_bone(pb,name,axis,ang):
    b=pb[name]; h=b.head.copy(); b.matrix=Matrix.Translation(h)@Matrix.Rotation(ang,4,axis)@Matrix.Translation(-h)@b.matrix; bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='POSE'); ad=xa.animation_data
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
bpy.ops.object.mode_set(mode='OBJECT'); t=ad.nla_tracks.new(); t.name='grip'; t.strips.new('grip',1,act); ad.action=None
for a in list(bpy.data.actions):
    if a.name in('agree','headShake','sad_pose','sneak_pose'):
        for t in list(ad.nla_tracks):
            if any(s.action==a for s in t.strips): ad.nla_tracks.remove(t)
        bpy.data.actions.remove(a)
export([xa,mage],'/home/claude/game/raw/mage.glb',True); bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/mage.blend'); log('done')
idle=[a for a in bpy.data.actions if a.name.startswith('idle')]
if idle:
    for t in ad.nla_tracks: t.mute=True
    ad.action=idle[0]
    try: ad.action_slot=idle[0].slots[0]
    except Exception as e: print(e)
    bpy.context.scene.frame_set(12)
if 0: look([mage],'/tmp/ch/m0.jpg',(1.15,-2.9,1.45),(0,0,.92),(760,1000),18,50); look([mage],'/tmp/ch/m1.jpg',(-1.5,2.7,1.6),(0,0,.92),(760,1000),14,50); look([mage],'/tmp/ch/m2.jpg',(.35,-1.05,1.62),(0,0,1.42),(1000,1000),24,50); log('look')
