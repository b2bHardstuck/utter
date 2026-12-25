import sys; sys.argv=['x']; 
src=open('/home/claude/game/blender/objects.py').read().split("R=random.Random(1)\n# skull")[0]; full=open('/home/claude/game/blender/objects.py').read(); exec(src); exec(full[full.index('def blade'):full.index("done('sword'")]); exec(full[full.index('def tor'):full.index("done('chain'")])
mas=open('/home/claude/game/blender/masonry.py').read(); i=mas.index('def fracture'); j=mas.index('SH={}'); exec(mas[i:j])
def done2(name,o,tris,**m):
    cav(o)
    for f in o.data.polygons: f.use_smooth=True
    out=[]
    for t in (tris if isinstance(tris,tuple) else (tris,)):
        n=sum(len(p.vertices)-2 for p in o.data.polygons); d=dup(o)
        if n>t:
            mod(d,'DECIMATE',ratio=t/n)
            for f in d.data.polygons: f.use_smooth=True
            q=d.modifiers.new('dt','DATA_TRANSFER'); q.object=o; q.use_loop_data=True; q.data_types_loops={'CUSTOM_NORMAL'}; q.loop_mapping='POLYINTERP_NEAREST'; apply_mods(d)
        out.append(d)
    pack.add(name,out,**m)
# ---- statue: hooded guardian leaning on a greatsword, 4.6 m
def robe(h0,h1,r0,r1,ry,seed,folds=11,amp=.1,open_=0):
    bm=bmesh.new(); n,m=96,40; g=[]
    for i in range(m+1):
        t=i/m; z=h0+(h1-h0)*t; row=[]
        for j in range(n):
            a=2*pi*j/n; r=r0+(r1-r0)*(t**.8); fo=(math.sin(a*folds+2.2*noise.noise(V((math.cos(a)*1.3,math.sin(a)*1.3,z*.5+seed))))**3)*amp*(1-t)**.7 + .05*amp*math.sin(a*folds*2.7+z*2)
            rr=r*(1+fo); row.append(bm.verts.new((rr*math.cos(a),rr*ry*math.sin(a),z)))
        g.append(row)
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],a[(j+1)%n],b[(j+1)%n],b[j]))
    bm.faces.new(g[0][::-1]); bm.faces.new(g[-1]); bm.normal_update(); return new(bm)
def hood(c,r):
    o=sph(c,r,(1,1.08,1.18),5)
    for v in o.data.vertices:
        p=v.co-V(c)
        if p.y>0 and p.z>0: v.co+=V((0,.25*p.y,.22*p.z*p.y/r))
        if p.y<-.2*r: v.co+=p*.12*(1-min(1,abs(p.x)/r))
    o.data.update(); return o
c=(0,0,3.95)
ST=[robe(0,2.45,.92,.5,.82,1),robe(2.2,3.55,.52,.66,.62,2,9,.05),sph((0,.02,3.35),.62,(1.12,.62,.55)),hood(c,.38)]
ST+=mirror(limb([(.62,0,3.4),(.78,-.32,2.75),(.42,-.74,2.52),(.1,-.86,2.62)],[.27,.24,.2,.13]))+mirror([robe(0,.9,.36,.2,.8,4,7,.12)])[:0]
sw=blade(2.5,.16,.05); sw.data.transform(Matrix.Translation((0,-.88,2.5))@Matrix.Rotation(pi,4,'X')); ST+=[sw,box((0,-.88,2.5),(.8,.12,.12),bev=.03),cone((0,-.88,2.5),(0,-.88,3.0),.055,.055),sph((0,-.88,3.05),.1)]
st=organic(ST,.042,2,.02,3.2,cut=[sph((0,-.5,3.9),.3,(.82,1.0,1.1),4)])
for v in st.data.vertices: v.co+=v.normal*(.022*(ridged(v.co*2.3,4)-1)*.6-.05*max(0,noise.noise(v.co*5)-.33))
st.data.update(); cav(st)
Rs=random.Random(11); pts=[V((Rs.uniform(-.7,.7)*(1 if z<2.6 else .6),Rs.uniform(-.55,.55),z+Rs.uniform(-.15,.15))) for z in(.3,.3,.9,.9,1.5,1.5,2.1,2.1,2.6,3.0,3.35,3.35,3.95)]
ids=[]
for i,p in enumerate(pts):
    bm=bmesh.new(); bm.from_mesh(st.data); fl=bm.faces.layers.float.new('fresh')
    for j,q in enumerate(pts):
        if i==j or not bm.verts: continue
        r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(p+q)/2,plane_no=(q-p),clear_outer=True); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
        if ed:
            for x in bmesh.ops.edgenet_fill(bm,edges=ed)['faces']: x[fl]=1.
    if len(bm.verts)<20: bm.free(); continue
    cc=sum((v.co for v in bm.verts),V())/len(bm.verts); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    for v in bm.verts: v.co-=cc
    o=new(bm); mod(o,'TRIANGULATE'); L=[]
    for t in(1500,260):
        d=dup(o); n=len(d.data.polygons)
        if n>t: mod(d,'DECIMATE',ratio=t/n)
        for f in d.data.polygons: f.use_smooth=True
        d.data.set_sharp_from_angle(angle=.9); L.append(d)
    nm=f'statue{len(ids)}'; pack.add(nm,L,kind='statue',at=[round(cc.x,3),round(cc.z,3),round(-cc.y,3)]); ids.append(nm)
# ---- brazier
br=[lathe([(0,.86),(.12,.84),(.3,.92),(.4,1.08),(.43,1.2),(.46,1.22),(.44,1.24),(.4,1.2),(.36,1.1),(.26,.97),(0,.92)],48)]
for k in range(3):
    a=k*2*pi/3; q=lambda r,z:(math.cos(a)*r,math.sin(a)*r,z); br+=limb([q(.38,1.12),q(.3,.8),q(.16,.45),q(.22,.18),q(.38,.02)],[.024,.026,.024,.026,.034])
br+=[tor((0,0,.45),.17,.02,1,pi/2),tor((0,0,1.22),.44,.022,1,pi/2)]+[sph((math.cos(i*pi/4)*.46,math.sin(i*pi/4)*.46,1.13),.026,sub=2) for i in range(8)]
b=organic(br,.017,1,.004,14); b.data.transform(Matrix.Translation((0,0,-.62))); done2('brazier',b,(2600,500),kind='metal')
co=[]
for i in range(34):
    a=R0=i*2.4; r=.055*math.sqrt(i); co.append(sph((math.cos(a)*r,math.sin(a)*r,.5+.05*math.sin(i*1.7)-r*r*.2),.075+.02*math.sin(i),(1,.8,.7),2))
for o in co:
    for v in o.data.vertices: v.co+=V((noise.noise(v.co*20),noise.noise(v.co*20+V((5,0,0))),noise.noise(v.co*20+V((0,5,0)))))*.03
done2('coals',join(co),1200,kind='coal')
# ---- timber beam, plank
def beam(L,w,h,seed):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=14,use_grid_fill=True); o=new(bm)
    for v in o.data.vertices:
        p=V((v.co.x*L,v.co.y*w,v.co.z*h)); n=V((0,v.co.y,v.co.z)).normalized(); g=noise.noise(V((p.x*.8+seed,p.y*14,p.z*14)))*.022+.02*noise.noise(V((p.x*3,p.y*5,p.z*5+seed))); e=max(0,abs(v.co.x)*2-.94)*3
        v.co=p+n*g+V((e*.25*noise.noise(V((seed,p.y*18,p.z*18)))*math.copysign(1,p.x),0,0))
    o.data.update(); return o
for i in range(2): done2(f'beam{i}',beam(5.6,.3,.34,i*9),(1500,200),kind='wood')
# ---- torn banner (hangs from z=0)
bm=bmesh.new(); W_,H_=1.5,3.8; nx,nz=26,60; g=[]
for i in range(nz+1):
    t=i/nz; row=[]
    for j in range(nx+1):
        u=j/nx-.5; row.append((V((u*W_*(1-.06*t),.07*math.sin(u*15+t*2)*(.3+t)+.05*math.sin(u*6+3*t),-t*H_)),t,u))
    g.append(row)
vs=[[bm.verts.new(p[0]) for p in r] for r in g]
def tear(t,u): return t>.72+.2*abs(math.sin(u*9+1))+.12*noise.noise(V((u*9,2,0))) or (noise.noise(V((u*5,t*9,4)))>.52 and t>.3)
for i in range(nz):
    for j in range(nx):
        _,t,u=g[i][j]
        bm.faces.new((vs[i][j],vs[i+1][j],vs[i+1][j+1],vs[i][j+1]))
for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
bm.normal_update(); done2('banner',new(bm),2600,kind='cloth')
# ---- promontory cliff ring (r=27.5 at top, y down 34 m)
bm=bmesh.new(); n,m=220,46; g=[]
for i in range(m+1):
    t=i/m; z=-34*t**1.15; row=[]
    for j in range(n):
        a=2*pi*j/n; d=V((math.cos(a),math.sin(a),0)); p=d*28+V((0,0,z)); s=.75*ridged(V((p.x*.09,p.y*.09,p.z*.16)),5)+.5*fbm(V((p.x*.3,p.y*.3,p.z*.5)),4); led=.6*math.sin(z*1.3+3*noise.noise(p*.08)); r=27.6+(-1.2 if t<.02 else 0)+min(1,t*9)*(2.4*(s-.6)+led*.6)+t*3.5; row.append(bm.verts.new((d.x*r,d.y*r,z-(0 if t>.0 else .35))))
    g.append(row)
for a,b in zip(g,g[1:]):
    for j in range(n): bm.faces.new((a[j],b[j],b[(j+1)%n],a[(j+1)%n]))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); cl=new(bm)
if cl.data.polygons[0].normal.dot(cl.data.polygons[0].center*V((1,1,0)))<0: cl.data.flip_normals()
done2('cliff',cl,15000,kind='back')
# ---- far crags with broken towers
for k in range(4):
    bm=bmesh.new(); n,m=90,70; g=[]; sd=k*7.7; Hh=(46,62,38,54)[k]
    for i in range(m+1):
        t=i/m; row=[]
        for j in range(n):
            a=2*pi*j/n; d=V((math.cos(a),math.sin(a),0)); z=t*Hh; p=d*10+V((sd*9,0,z)); r=(15*(1-t)**.75+1.2)*(1+.32*(ridged(V((d.x*1.5+sd,d.y*1.5,z*.05)),5)-.7)+.1*fbm(V((d.x*5,d.y*5+sd,z*.25)),4)); row.append(bm.verts.new((d.x*r+3*noise.noise(V((sd,z*.06,0))),d.y*r+3*noise.noise(V((0,sd,z*.06))),z+1.2*fbm(V((d.x*2+sd,d.y*2,z*.2)),3)-18)))
        g.append(row)
    for a,b in zip(g,g[1:]):
        for j in range(n): bm.faces.new((a[j],a[(j+1)%n],b[(j+1)%n],b[j]))
    bm.faces.new(g[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); cr=[new(bm)]
    if k%2==0:
        zt=Hh-20.5; tw=lathe([(2.6,zt-3),(2.6,zt+9),(3.0,zt+9.4),(3.0,zt+11),(2.5,zt+11),(2.5,zt+9)],26); cut=[box((math.cos(i*pi/5)*3,math.sin(i*pi/5)*3,zt+11),(.9,.9,1.3),(i*pi/5,'Z')) for i in range(10)]+[box((2,1.2,zt+10),(4,3,5),(.5,'Y'))]+[box((0,-2.6,zt+5),(.6,1.5,1.7))]
        for q in cut:
            m_=tw.modifiers.new('b','BOOLEAN'); m_.operation='DIFFERENCE'; m_.object=q; m_.solver='EXACT'; apply_mods(tw); bpy.data.objects.remove(q)
        cr.append(tw)
    done2(f'crag{k}',join(cr),7000,kind='back')
pack.save('/home/claude/game/raw/env')
