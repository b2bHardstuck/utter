import sys; sys.path.insert(0,'/home/claude/game/blender')
from lib import *
clear(); random.seed(3); pack=Pack(); pi=math.pi; V=Vector
def new(bm): return obj_from_bm(bm)
def sph(p,r,s=(1,1,1),sub=3):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r); bmesh.ops.scale(bm,verts=bm.verts,vec=s); bmesh.ops.translate(bm,verts=bm.verts,vec=p); return new(bm)
def box(p,s,rot=None,bev=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,verts=bm.verts,vec=s)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=2,affect='EDGES')
    if rot is not None: bmesh.ops.rotate(bm,verts=bm.verts,matrix=Matrix.Rotation(rot[0],3,rot[1]))
    bmesh.ops.translate(bm,verts=bm.verts,vec=p); return new(bm)
def cone(a,b,r0,r1,seg=20):
    a,b=V(a),V(b); bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r0,radius2=max(r1,1e-4),depth=(b-a).length); bmesh.ops.transform(bm,verts=bm.verts,matrix=Matrix.Translation((a+b)/2)@(b-a).to_track_quat('Z','Y').to_matrix().to_4x4()); return new(bm)
def limb(pts,rs):   # tapered chain with round joints
    o=[]
    for i,(p,r) in enumerate(zip(pts,rs)):
        o.append(sph(p,r)); 
        if i: o.append(cone(pts[i-1],p,rs[i-1],r))
    return o
def curve(f,n,r,**k): # f(t)->pos , r(t)
    P=[V(f(i/n)) for i in range(n+1)]; return limb(P,[r(i/n) for i in range(n+1)])
def lathe(prof,seg=40):
    bm=bmesh.new(); rings=[]
    for r,z in prof: rings.append([bm.verts.new((r*math.cos(2*pi*j/seg),r*math.sin(2*pi*j/seg),z)) for j in range(seg)] if r>1e-4 else [bm.verts.new((0,0,z))])
    for a,b in zip(rings,rings[1:]):
        for j in range(seg):
            k=(j+1)%seg
            if len(a)==1: bm.faces.new((a[0],b[k],b[j]))
            elif len(b)==1: bm.faces.new((a[j],a[k],b[0]))
            else: bm.faces.new((a[j],a[k],b[k],b[j]))
    for ring,s in((rings[0],0),(rings[-1],1)):
        if len(ring)>1: bm.faces.new(ring if s else ring[::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return new(bm)
def extrude(poly,d,bev=.01):
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,-d/2,z)) for x,z in poly]); r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,d,0)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=2,affect='EDGES')
    bmesh.ops.triangulate(bm,faces=bm.faces); return new(bm)
def cav(o):
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); bm.normal_update(); raw=[]
    for v in bm.verts:
        nb=[e.other_vert(v).co for e in v.link_edges]; raw.append((v.co-sum(nb,V())/len(nb)).dot(v.normal)/max(1e-5,sum((n-v.co).length for n in nb)/len(nb)) if nb else 0)
    bm.free(); a=me.attributes.new('cav','FLOAT','POINT') if 'cav' not in me.attributes else me.attributes['cav']; a.data.foreach_set('value',[max(-1,min(1,x*4)) for x in raw])
def organic(parts,vox,smooth=2,disp=0,freq=6,cut=None):
    o=join(parts); mod(o,'REMESH',mode='VOXEL',voxel_size=vox)
    if cut:
        c=join(cut); c.data.materials.clear(); m=o.modifiers.new('b','BOOLEAN'); m.operation='DIFFERENCE'; m.object=c; m.solver='FLOAT' if 'FLOAT' in [e.identifier for e in m.bl_rna.properties['solver'].enum_items] else 'FAST'; c.hide_set(True); apply_mods(o); mod(o,'REMESH',mode='VOXEL',voxel_size=vox)
    if smooth: mod(o,'SMOOTH',iterations=smooth,factor=.5)
    if disp:
        for v in o.data.vertices: v.co+=v.normal*disp*fbm(v.co*freq,4)
        o.data.update()
    return o
def done(name,o,tris=1400,size=1.0,smooth=True,**m):
    # normalise: longest side = 1, centred
    bb=np.array([v.co[:] for v in o.data.vertices]); lo,hi=bb.min(0),bb.max(0); s=size/(hi-lo).max(); c=V((lo+hi)/2)
    for v in o.data.vertices: v.co=(v.co-c)*s
    o.data.update(); mod(o,'TRIANGULATE'); n=len(o.data.polygons); cav(o)
    for f in o.data.polygons: f.use_smooth=True
    d=o
    if n>tris:
        d=dup(o); mod(d,'DECIMATE',ratio=tris/n)
        for f in d.data.polygons: f.use_smooth=True
        t=d.modifiers.new('dt','DATA_TRANSFER'); t.object=o; t.use_loop_data=True; t.data_types_loops={'CUSTOM_NORMAL'}; t.loop_mapping='POLYINTERP_NEAREST'; apply_mods(d)
    elif smooth=='auto': 
        try: bpy.context.view_layer.objects.active=d; d.data.set_sharp_from_angle(angle=.6)
        except Exception as e: print(e)
    pack.add(name,[d],**m)
def mirror(parts): 
    r=[]
    for o in parts:
        n=dup(o); n.data.transform(Matrix.Diagonal((-1,1,1,1))); n.data.flip_normals(); r.append(n)
    return parts+r
R=random.Random(1)
# skull
done('skull',organic([sph((0,.06,.18),.42,(.88,1.08,.95)),sph((0,-.3,-.02),.25,(1.1,.7,.9)),sph((0,-.33,-.25),.2,(1,.8,.65))]+mirror([sph((.27,-.22,-.02),.12,(1,1,.7)),cone((.28,-.1,-.02),(.24,-.2,-.35),.05,.07)])+[box((0,-.42,-.33),(.25,.1,.1),bev=.03)],.022,3,.008,7,cut=mirror([sph((.155,-.5,.02),.125,(1,1,.95)),sph((.27,.02,-.2),.12,(.6,1.2,1))])+[cone((0,-.62,-.13),(0,-.38,-.05),.075,.035,12),box((0,-.5,-.29),(.3,.1,.012))]+[box((x*.05,-.49,-.29),(.008,.1,.08)) for x in range(-2,3)]),2600)
# weapons (point along +z)
def blade(L,w,t,n=16,tip=.18):
    bm=bmesh.new(); rows=[]
    for i in range(n+1):
        k=i/n; W=w*(1-.25*k)*(1 if k<1-tip else max(0,(1-k)/tip)**.7); f=t*(1-.4*k)*(1 if k<1-tip else max(.05,(1-k)/tip)); z=k*L
        nick=1-.03*abs(noise.noise(V((k*23,1.2,0)))); rows.append([bm.verts.new(p) for p in((-W*nick,0,z),(-W*.35,-f,z),(-W*.15,-f*.55,z),(W*.15,-f*.55,z),(W*.35,-f,z),(W*nick,0,z),(W*.35,f,z),(W*.15,f*.55,z),(-W*.15,f*.55,z),(-W*.35,f,z))])
    for a,b in zip(rows,rows[1:]):
        for j in range(10): bm.faces.new((a[j],a[(j+1)%10],b[(j+1)%10],b[j]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return new(bm)
grip=lambda z0,z1,r:lathe([(r*(1+.16*math.sin(i*2.2)),z0+(z1-z0)*i/24) for i in range(25)],14)
done('sword',join([blade(1.5,.085,.022),grip(-.36,-.03,.032)]+limb([(-.26,0,-.06),(-.1,0,-.0),(.1,0,0),(.26,0,-.06)],[.03,.035,.035,.03])+[sph((0,0,-.41),.06,(1,.7,1))]),1500,smooth='auto')
done('knife',join([blade(.75,.07,.018,10,.4),grip(-.3,-.03,.034),box((0,0,-.02),(.17,.06,.04),bev=.01)]),700,smooth='auto')
def axehead(s): return extrude([(s*.03,.1),(s*.2,.16),(s*.42,.36),(s*.5,.12),(s*.5,-.12),(s*.4,-.34),(s*.2,-.12),(s*.03,-.1)],.05,.012)
a=axehead(1); 
for v in a.data.vertices: v.co.y*=max(.12,1-abs(v.co.x)*1.9); v.co.z+=.62
b=dup(a); b.data.transform(Matrix.Diagonal((-1,1,1,1))); b.data.flip_normals()
done('axe',join([a,b,grip(-.7,.8,.035),cone((0,0,.8),(0,0,1.0),.03,.002)]),900,smooth='auto')
done('hammer',join([box((0,0,.45),(.72,.34,.36),bev=.045),box((.37,0,.45),(.05,.4,.42),bev=.02),box((-.37,0,.45),(.05,.4,.42),bev=.02),grip(-.75,.3,.05),sph((0,0,-.78),.075)]),900,smooth='auto')
done('spear',join([blade(.5,.09,.025,10,.5),grip(-1.7,.02,.024),cone((0,0,-.02),(0,0,.08),.045,.03)]+[cone((0,0,-.03),(s*.12,0,.1),.02,.004) for s in(-1,1)]),800,smooth='auto')
fl=[]
for k in range(3):
    f=extrude([(.012,-.95),(.07,-1.0),(.07,-.78),(.012,-.7)],.006,0); f.data.transform(Matrix.Rotation(k*2.094,4,'Z')); fl.append(f)
done('arrow',join([cone((0,0,-1),(0,0,0),.012,.012,8),blade(.16,.045,.014,6,.9)]+fl),300,smooth='auto')
done('shield',organic([lathe([(0,.1),(.2,.09),(.4,.045),(.56,-.03),(.6,-.05),(.6,-.09),(.5,-.05),(.3,.02),(0,.04)],64),lathe([(.0,.2),(.1,.18),(.15,.1),(.15,.05),(0,.05)],32),lathe([(.55,0),(.61,-.03),(.61,-.09),(.55,-.07)],64)]+[sph((.5*math.cos(i*pi/6),.5*math.sin(i*pi/6),.02),.025) for i in range(12)],.014,1,.004,9),2000)
done('anvil',organic([box((0,0,.3),(.9,.34,.22),bev=.03),cone((.42,0,.3),(.88,0,.36),.13,.012),box((-.5,0,.33),(.25,.26,.14),bev=.02),box((0,0,.08),(.4,.24,.3),bev=.05),box((0,0,-.15),(.72,.44,.18),bev=.05)],.022,2,.006,8),1200)
# hand (open, reaching along +z palm toward -y)
def finger(b,d,L,r,curl):
    P=[V(b)];d=V(d).normalized(); ax=V((1,0,0))
    for k,l in enumerate((.42,.33,.25)): P.append(P[-1]+d*L*l); d=Matrix.Rotation(curl,3,ax)@d
    return limb(P,[r,r*.95,r*.86,r*.7])
H=[box((0,0,0),(.42,.15,.44),bev=.06),sph((-.14,-.05,-.1),.13),cone((0,0,-.55),(0,0,-.15),.13,.15)]
for i,(x,L,r) in enumerate(((-.17,.44,.055),(-.055,.5,.058),(.06,.46,.055),(.165,.36,.048))): H+=finger((x,0,.2),(x*.45,0,1),L,r,-(-.32))
H+=limb([(-.2,-.03,-.1),(-.33,-.1,.05),(-.36,-.17,.19),(-.33,-.24,.29)],[.085,.07,.058,.046])
done('hand',organic(H,.02,4,.005,9),2200)
# serpent
f=lambda t:(math.sin(t*9)*.22*(1-t*.2),(t-.5)*2.2,.05*math.sin(t*14))
S=curve(f,44,lambda t:.03+.085*math.sin(min(1,t*1.25+.02)*pi*.62)); h=V(f(1)); S+=[sph(h+V((0,.1,.02)),.12,(1,1.5,.6))]+[cone(h+V((s*.05,.18,-.02)),h+V((s*.05,.23,-.14)),.018,.002) for s in(-1,1)]+[sph(h+V((s*.07,.13,.07)),.028) for s in(-1,1)]
done('serpent',organic(S,.022,2,.012,16),2600)
def wing(sg,span,root,sweep,drop=0,th=.012,fingers=4,feather=False):
    # membrane or feather wing in x
    bm=bmesh.new(); n=18; m=8; g=[]
    for i in range(n+1):
        t=i/n; row=[]
        for j in range(m+1):
            u=j/m; x=t*span; le=sweep*math.sin(t*pi)*.5+ -.18*t*t*span; ch=root*(1-t**1.7)*.95+.03
            sc=(1-.28*abs(math.sin(t*pi*fingers))**.7) if not feather else (1-.22*abs(math.sin(t*pi*9))**.5)
            y=le-u*ch*sc; z=.22*math.sin(t*pi*.8)*span*.5-.12*math.sin(u*pi)*root*(.5+.5*abs(math.sin(t*pi*fingers)))+drop*t; row.append(bm.verts.new((sg*(x+.03),y,z)))
        g.append(row)
    for a,b in zip(g,g[1:]):
        for j in range(m): bm.faces.new((a[j],b[j],b[j+1],a[j+1]) if sg>0 else (a[j],a[j+1],b[j+1],b[j]))
    bm.normal_update(); o=new(bm); m_=o.modifiers.new('s','SOLIDIFY'); m_.thickness=th; apply_mods(o)
    sp=limb([V((sg*(t*span+.03),sweep*math.sin(t*pi)*.5-.18*t*t*span,.22*math.sin(t*pi*.8)*span*.5+drop*t)) for t in(0,.25,.5,.75,1)],[.035*span,.028*span,.02*span,.014*span,.005]) if not feather else limb([V((sg*(t*span+.03),sweep*math.sin(t*pi)*.5-.18*t*t*span,.22*math.sin(t*pi*.8)*span*.5)) for t in(0,.3,.6)],[.05*span,.04*span,.015])
    return [o]+sp
W=lambda **k:wing(1,**k)+wing(-1,**k)
# dragon facing +y
f=lambda t:(0,-1.25+t*2.1,.02+.22*math.sin(t*pi*1.1-.4)+(.5*(max(0,t-.72)/.28)**1.4))
D=curve(f,30,lambda t:.015+.21*math.exp(-((t-.55)/.2)**2)+.05*min(1,t*2)); h=V(f(1))
D+=[sph(h+V((0,.07,.02)),.1,(.9,1.3,.85)),cone(h+V((0,.1,.0)),h+V((0,.36,-.06)),.085,.045)]+mirror([cone(h+V((.05,0,.07)),h+V((.13,-.26,.2)),.03,.003),sph(h+V((.055,.12,.05)),.024),*limb([(.12,.0,.0),(.27,.05,-.18),(.24,.1,-.42),(.26,.22,-.45)],[.09,.06,.04,.02]),*limb([(.12,-.42,-.02),(.28,-.36,-.2),(.24,-.5,-.42),(.26,-.36,-.46)],[.1,.075,.045,.02])])
D+=[cone(V(f(t))+V((0,0,.1*0)),V(f(t))+V((0,-.06,.14+.2*math.exp(-((t-.55)/.2)**2))),.03,.002,8) for t in np.linspace(.08,.97,20)]
w=W(span=1.25,root=.85,sweep=.35)
for o in w: o.data.transform(Matrix.Translation((0,.12,.2)))
done('dragon',organic(D+w,.021,1,.008,14),5200)
def quad(head,ear,tail,leg=1.,neck=.0,body=1.,snout=.2):
    q=[sph((0,-.28,.0),.19,(.85,1.15,1)),sph((0,.18,.03),.22,(.85,1.1,1.05)),cone((0,-.3,0),(0,.2,.02),.17,.2)]
    q+=limb([(0,.3,.1),(0,.46,.24+neck),(0,.56,.3+neck)],[.15,.115*body,.1]); q+=[sph((0,.6,.32+neck),.115*head,(.9,1.1,.9)),cone((0,.62,.3+neck),(0,.66+snout,.25+neck),.085*head,.04*head)]
    q+=mirror([cone((.05,.56,.39+neck),(.08,.53,.39+neck+ear),.038,.004),sph((.05,.7,.345+neck),.016),*limb([(.1,.24,-.08),(.12,.2,-.3*leg),(.11,.26,-.52*leg),(.11,.3,-.55*leg)],[.085,.05,.036,.035]),*limb([(.1,-.33,-.05),(.13,-.28,-.27*leg),(.12,-.42,-.42*leg),(.12,-.34,-.55*leg),(.12,-.3,-.56*leg)],[.12,.07,.04,.034,.034])])
    return q+limb(tail,[.045,.06,.05,.012])
def furry(o,a=.018,fr=22):
    for v in o.data.vertices: v.co+=v.normal*a*ridged(V((v.co.x*fr,v.co.y*fr*.35,v.co.z*fr*.7)),3)*.5
    o.data.update(); return o
done('wolf',furry(organic(quad(1.,.12,[(0,-.45,.04),(0,-.6,.0),(0,-.78,-.1),(0,-.95,-.14)]),.018,3)),3400)
done('horse',organic(quad(1.05,.08,[(0,-.45,.08),(0,-.55,.02),(0,-.6,-.2),(0,-.62,-.42)],1.45,.24,1.1,.24)+[cone((0,.3+.03*i,.2+.05*i),(0,.22+.03*i,.3+.055*i),.035,.012) for i in range(7)],.02,3,.004,9),3000)
done('cow',organic(quad(1.15,.05,[(0,-.48,.1),(0,-.52,.0),(0,-.53,-.2),(0,-.53,-.34)],.95,-.06,1.3,.14)+mirror([cone((.07,.56,.33),(.2,.6,.42),.03,.004)])+[sph((0,0,-.06),.24,(.95,1.5,.95)),sph((0,-.3,-.2),.09)],.02,3,.004,9),2800)
B=[sph((0,0,0),.13,(.85,1.7,.85)),sph((0,.24,.07),.085),cone((0,.3,.07),(0,.42,.04),.03,.003),cone((0,.12,.02),(0,.24,.07),.1,.07)]+mirror([sph((.045,.28,.095),.014)])
tl=extrude([(-.03,0),(.03,0),(.13,-.3),(.05,-.33),(0,-.31),(-.05,-.33),(-.13,-.3)],.015,0); tl.data.transform(Matrix.Translation((0,-.18,0))@Matrix.Rotation(pi/2,4,'X')@Matrix.Rotation(0,4,'Z'))
tl.data.transform(Matrix.Identity(4))
def wmesh(n,o,t): done(n,o,t)
wmesh('bird',organic(B+W(span=.75,root=.3,sweep=.2,feather=True,th=.014)+[cone((0,-.18,0),(0,-.46,-.01),.05,.1,8)],.013,1),2000)
wmesh('bat',organic([sph((0,0,0),.1,(.9,1.4,.9)),sph((0,.16,.04),.075)]+mirror([cone((.035,.17,.08),(.07,.16,.2),.03,.003),sph((.03,.22,.055),.012)])+W(span=.72,root=.42,sweep=.18,th=.012,fingers=3),.0125,1),1900)
def bw(s):
    P=[(0,.03),(.12,.3),(.36,.48),(.52,.42),(.46,.16),(.3,.0),(.44,-.14),(.38,-.36),(.2,-.42),(.06,-.2)]; o=extrude([(s*x,z) for x,z in(P if s>0 else P)],.008,0); o.data.transform(Matrix.Rotation(-pi/2,4,'X')); 
    for v in o.data.vertices: v.co.z+=abs(v.co.x)*.25
    o.data.update(); return o
done('butterfly',join([bw(1),bw(-1)]+limb([(0,-.25,.01),(0,0,.02),(0,.16,.02)],[.014,.03,.026])+mirror(limb([(0,.18,.03),(.06,.3,.08)],[.005,.008]))),700,smooth='auto')
f=lambda t:(0,-1+2*t,0)
done('shark',organic(curve(f,24,lambda t:.02+.24*math.sin(min(1,t*1.02)**.75*pi)**.8)+[extrude([(0,0),(.0,.0),(-.28,.42),(-.34,.4),(-.3,0)],.05,0)][:0]+[cone((0,.05,.1),(0,-.18,.52),.14,.012,10),cone((0,-.92,0),(0,-1.25,.46),.09,.01,10),cone((0,-.92,0),(0,-1.15,-.26),.08,.01,10)]+mirror([cone((.12,.3,-.05),(.62,.0,-.2),.12,.01,10),sph((.13,.72,.06),.022)]),.024,3,cut=[box((0,.8,-.13),(.34,.3,.035),(.18,'X'))]),2200)
def leg(a,s): return limb([V((s*.08,a*.09,0)),V((s*.32,a*.2,.2)),V((s*.5,a*.36,-.02)),V((s*.56,a*.42,-.2))],[.03,.026,.018,.006])
done('spider',organic([sph((0,-.26,.05),.2,(1,1.25,.9)),sph((0,.06,0),.12)]+[x for a in(-1.4,-.5,.5,1.5) for s in(-1,1) for x in leg(a,s)]+mirror([cone((.04,.16,0),(.03,.24,-.09),.022,.003)]),.0145,1,.006,20),2600)
f=lambda t:(.28*math.sin(t*5.2)*t,.22*math.sin(t*3.6+1)*t,t*2)
T=curve(f,36,lambda t:.2*(1-t)**.8+.012)+[sph(V(f(t))+V((-.17*(1-t)**.8,0,0)),.055*(1-t)+.012,(1.3,1,.8)) for t in np.linspace(.08,.92,18)]
done('tentacle',organic(T,.022,2,.008,10),2600)
P=[(-.75,-.45),(.75,-.45),(.75,.1),(.72,.5),(.5,.75),(.2,.8),(-.05,.95),(-.2,1.35),(-.5,1.5),(-.72,1.35),(-.75,.9)]
body=extrude(P,.26,.015); body.data.transform(Matrix.Rotation(-pi/2,4,'X')); lid=extrude([(x*1.02,z*1.01) for x,z in P[4:]+[(-.75,.5),(.6,.5)]],.03,.006); lid.data.transform(Matrix.Translation((0,0,.42))@Matrix.Rotation(.45,4,'Y')@Matrix.Rotation(-pi/2,4,'X'))
keys=[box((-.7+i*.0425,-.52,.06),(.036,.2,.035)) for i in range(34)]+[box((-.68+i*.0425,-.47,.09),(.018,.12,.035)) for i in range(33) if i%7 not in(2,6)]
done('piano',join([body,lid,box((0,-.52,-.0),(1.5,.24,.07),bev=.01)]+keys+[cone((x,y,-.75),(x,y,-.1),.04,.065) for x,y in((-.6,-.3),(.6,-.3),(-.45,1.1))]),3200,smooth='auto')
done('bell',organic([lathe([(0,.62),(.1,.62),(.2,.56),(.27,.4),(.3,.15),(.36,-.1),(.5,-.3),(.56,-.38),(.5,-.38),(.33,-.12),(.26,.15),(.2,.38),(0,.5)],64),sph((0,0,-.36),.1),cone((0,0,.45),(0,0,-.36),.02,.02)]+[x for x in limb([(-.1,0,.62),(-.08,0,.76),(.08,0,.76),(.1,0,.62)],[.035]*4)],.019,1,.004,9),2200)
def tor(p,R0,r,sx=1,rot=0,ax='X'):
    bm=bmesh.new(); n,m=28,10; g=[[bm.verts.new((math.cos(2*pi*i/n)*(R0+r*math.cos(2*pi*j/m)),r*math.sin(2*pi*j/m),math.sin(2*pi*i/n)*(R0*sx+r*math.cos(2*pi*j/m)))) for j in range(m)] for i in range(n)]
    for i in range(n):
        for j in range(m): bm.faces.new((g[i][j],g[i][(j+1)%m],g[(i+1)%n][(j+1)%m],g[(i+1)%n][j]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.rotate(bm,verts=bm.verts,matrix=Matrix.Rotation(rot,3,ax)); bmesh.ops.translate(bm,verts=bm.verts,vec=p); return new(bm)
done('chain',join([tor((0,0,i*.26),.1,.032,1.6,(i%2)*pi/2,'Z') for i in range(-3,4)]),1600)
ck=[tor((0,0,0),.5,.045),lathe([(0,-.03),(.48,-.03),(.48,.0),(0,.0)],48)]; ck[1].data.transform(Matrix.Rotation(pi/2,4,'X'))
ck+=[box((math.sin(i*pi/6)*.4,-.035,math.cos(i*pi/6)*.4),(.03,.03,.1),(i*pi/6,'Y')) for i in range(12)]+[box((.09,-.055,.12),(.03,.015,.34),(.62,'Y')),box((-.12,-.055,.02),(.025,.015,.28),(-1.4,'Y')),sph((0,-.05,0),.04)]+[box((math.sin(i*pi/9)*.56,0,math.cos(i*pi/9)*.56),(.07,.07,.09),(i*pi/9,'Y')) for i in range(18)]
done('clock',join(ck),2000,smooth='auto')
done('crown',join([lathe([(.42,-.15),(.44,-.15),(.44,.0),(.42,.0)],60)]+[tor((0,0,z),.43,.022,1,pi/2) for z in(-.15,0)]+[x for i in range(8) for x in(cone((math.cos(i*pi/4)*.43,math.sin(i*pi/4)*.43,0),(math.cos(i*pi/4)*.5,math.sin(i*pi/4)*.5,.32),.07,.012,6),sph((math.cos(i*pi/4)*.51,math.sin(i*pi/4)*.51,.34),.035,sub=2),sph((math.cos(i*pi/4)*.45,math.sin(i*pi/4)*.45,-.07),.035,(1,1,1.2),2))]),2400,smooth='auto')
done('coin',join([lathe([(0,-.04),(.42,-.04),(.43,-.06),(.5,-.05),(.5,.05),(.43,.06),(.42,.04),(0,.04)],40)]+[extrude([(math.sin(i*pi/5)*(.28 if i%2==0 else .12),math.cos(i*pi/5)*(.28 if i%2==0 else .12)) for i in range(10)],.11,.005)][:0]+[sph((0,0,.03),.2,(1,1,.2),2),sph((0,0,-.03),.2,(1,1,.2),2)]),500,smooth='auto')
bk=[box((0,.0,0),(.62,.12,.84),bev=0),box((0,.075,0),(.7,.02,.92),bev=.006),box((0,-.075,0),(.7,.02,.92),bev=.006),box((-.34,0,0),(.03,.16,.92),bev=.01)]+[box((-.355,0,z),(.03,.18,.04),bev=.01) for z in(-.3,0,.3)]+[box((x,y,z),(.1,.03,.1),bev=.006) for x in(.31,-.31) for z in(-.42,.42) for y in(.08,-.08)]
done('book',join(bk),900,smooth='auto')
bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=5,radius=.5); rk=new(bm); PL=[(V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(),R.uniform(.28,.44)) for _ in range(10)]
for v in rk.data.vertices:
    for n,k in PL:
        s=n.dot(v.co)-k
        if s>0: v.co-=n*s*.9
    v.co+=v.co.normalized()*(.05*fbm(v.co*3,5)-.06*max(0,noise.noise(v.co*4)-.15))
rk.data.update(); done('rock',rk,2000)
def shard(p,d,L,r,seg=6):
    d=V(d).normalized(); a=V(p); b=a+d*L*.72; c=a+d*L; bm=bmesh.new(); q=d.to_track_quat('Z','Y').to_matrix(); of=[R.uniform(.8,1.2) for _ in range(seg)]
    rr=[[bm.verts.new(base+q@V((math.cos(2*pi*j/seg)*rad*of[j],math.sin(2*pi*j/seg)*rad*of[j],0))) for j in range(seg)] for base,rad in((a,r*.7),(a+d*L*.15,r),(b,r*.85))]; t=bm.verts.new(c+q@V((r*.15,0,0)))
    for x,y in zip(rr,rr[1:]):
        for j in range(seg): bm.faces.new((x[j],x[(j+1)%seg],y[(j+1)%seg],y[j]))
    for j in range(seg): bm.faces.new((rr[2][j],rr[2][(j+1)%seg],t))
    bm.faces.new(rr[0][::-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return new(bm)
def flat(name,o,**m):
    for f in o.data.polygons: f.use_smooth=False
    mod(o,'BEVEL',width=.012,segments=1,limit_method='ANGLE'); done(name,o,1200,smooth='auto',**m)
flat('crystal',join([shard((0,0,-.4),(0,0,1),1.3,.17)]+[shard((math.cos(a)*.1,math.sin(a)*.1,-.38),(math.cos(a)*s,math.sin(a)*s,1),R.uniform(.5,.95),R.uniform(.07,.12)) for a,s in((.3,.5),(1.6,.8),(2.9,.45),(4.1,.9),(5.3,.6))]))
f=lambda t:(.03*math.sin(t*6),.03*math.cos(t*5),t*1.6)
done('icicle',organic(curve(f,30,lambda t:(.17*(1-t)**.9+.006)*(1+.12*math.sin(t*38)))+[cone((.1,.04,0),(.13,.06,.75),.08,.004),cone((-.09,-.06,0),(-.12,-.08,.5),.08,.004)],.019,1),1500)
f=lambda t:(.34*math.sin(t*4),.26*math.cos(t*4)-.26,t*1.8)
th=curve(f,36,lambda t:.1*(1-t)**.7+.012)
for i in range(34):
    t=i/35; p=V(f(t)); a=i*2.4; d=V((math.cos(a),math.sin(a),.35)); r=.1*(1-t)**.7; th.append(cone(p+d*r*.7,p+d*(r+.14*(1-t*.5)),.026,.001,7))
done('thorn',organic(th,.0165,1,.008,14),3000)
tr=[]; tips=[]
def grow(p,d,L,r,lv):
    pts=[V(p)];q=V(d)
    for k in range(4): q=(q+V((R.gauss(0,.16),R.gauss(0,.16),.08))).normalized(); pts.append(pts[-1]+q*L/4)
    tr.extend(limb(pts,[r*(1-.12*k) for k in range(5)]))
    if lv==0: tips.append(pts[-1]); return
    for k in range(3 if lv>1 else 2): a=R.uniform(0,2*pi); grow(pts[-1-(k%2)],(q+V((math.cos(a),math.sin(a),.35))*R.uniform(.6,.95)).normalized(),L*.68,r*.52,lv-1)
grow((0,0,0),(0,0,1),.9,.12,3)
for k in range(6): a=k*pi/3+R.uniform(-.2,.2); tr.extend(limb([(0,0,.12),(math.cos(a)*.2,math.sin(a)*.2,.02),(math.cos(a)*.42,math.sin(a)*.42,-.09)],[.08,.06,.02]))
done('tree',organic(tr,.021,1,.014,9),6000)
done('mushroom',organic([lathe([(0,.72),(.2,.69),(.4,.57),(.52,.4),(.54,.33),(.48,.32),(.3,.38),(0,.4)],56),*limb([(0,0,-.3),(.03,0,0),(0,0,.45)],[.15,.1,.09]),lathe([(.09,.2),(.2,.12),(.19,.1),(.09,.15)],30)]+[sph((math.cos(a)*q*.44,math.sin(a)*q*.44,.72-q*q*.3),.05,(1,1,.4)) for a,q in((0,.1),(1,.7),(2.4,.55),(3.6,.8),(4.6,.45),(5.6,.8))],.018,2,.004,9),1900)
pt=[]
for ring_,(n,r,t,z) in enumerate(((5,.16,.25,.1),(7,.3,.7,.06),(9,.46,1.12,0))):
    for i in range(n):
        o=sph((0,0,0),1,(.16*(1+ring_*.3),.035,.26*(1+ring_*.12)),2)
        for v in o.data.vertices: v.co.y+=.5*v.co.x**2*3+.35*max(0,v.co.z)**2
        o.data.transform(Matrix.Rotation(i*2*pi/n+ring_*.4,4,'Z')@Matrix.Translation((0,-r*.55,z+.12))@Matrix.Rotation(t,4,'X')@Matrix.Translation((0,0,.12))); pt.append(o)
done('flower',organic(pt+[sph((0,0,.1),.1)],.016,1),2600)
done('bone',organic([cone((0,0,-.6),(0,0,.6),.07,.07),*[sph((s*.085,0,z*.66),.11) for s in(-1,1) for z in(-1,1)]],.02,3,.006,8),900)
eo=sph((0,0,0),.5,sub=5)
for v in eo.data.vertices:
    d=math.acos(max(-1,min(1,-v.co.y/.5)))
    if d<.5: v.co*=1+.05*math.cos(d/.5*pi/2)-(.09 if d<.2 else 0)
done('eye',eo,2200,mark='eye')
ht=[sph((s*.2,0,.16),.3,(1,.75,1)) for s in(-1,1)]+[sph((s*(.32-.32*t),0,.1-.72*t),.26*(1-t)+.03,(1,.75,1)) for s in(-1,1) for t in np.linspace(0,1,9)]
done('heart',organic(ht,.024,4),1300)
sp=[(math.sin(i*pi/5)*(.5 if i%2==0 else .21),math.cos(i*pi/5)*(.5 if i%2==0 else .21)) for i in range(10)]
so=extrude(sp,.05,.0)
bm=bmesh.new(); c0=bm.verts.new((0,-.13,0)); c1=bm.verts.new((0,.13,0)); rg=[bm.verts.new((x,0,z)) for x,z in sp]
for i in range(10): bm.faces.new((c0,rg[i],rg[(i+1)%10])); bm.faces.new((c1,rg[(i+1)%10],rg[i]))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); flat('star',new(bm))
mo=sph((0,0,0),.5,sub=6); CR=[(V((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized(),R.uniform(.05,.3)) for _ in range(46)]
for v in mo.data.vertices:
    n=v.co.normalized(); h=.006*fbm(n*5,4)
    for c,r in CR:
        d=(n-c).length/r
        if d<1.4: h+=r*.09*((d*d-1) if d<1 else .35*math.exp(-((d-1)*7)**2)*1.0) if d<1 else r*.03*math.exp(-((d-1)*6)**2)
    v.co=n*(.5+h)
mo.data.update(); done('moon',mo,7000)
done('planet',join([sph((0,0,0),.36,sub=5),lathe([(.46,.004),(.62,.006),(.63,0),(.62,-.006),(.46,-.004)],90),lathe([(.65,.004),(.8,.004),(.81,0),(.8,-.004),(.65,-.004)],90)]),3600,smooth='auto')
sn=sph((0,0,0),.5,sub=5)
for v in sn.data.vertices: n=v.co.normalized(); v.co=n*(.5+.025*ridged(n*4,4))
sn.data.update(); done('sun',sn,3000)
flat('cube',box((0,0,0),(1,1,1),bev=.05)); done('ball',sph((0,0,0),.5,sub=4),1600)
done('bomb',organic([sph((0,0,0),.42),lathe([(0,.5),(.13,.5),(.13,.36),(0,.36)],24)]+curve(lambda t:(.1*math.sin(t*3),0,.48+t*.3),8,lambda t:.025),.022,1),1300)
pk=sph((0,0,0),.5,sub=5)
for v in pk.data.vertices: a=math.atan2(v.co.y,v.co.x); r=math.hypot(v.co.x,v.co.y); k=1-.1*abs(math.cos(a*5))**6; v.co.x*=k; v.co.y*=k; v.co.z*=.78; v.co.z-=.13*math.exp(-(r/.14)**2)*math.copysign(1,v.co.z)
face=[cone((s*.16,-.7,.08),(s*.13,-.3,.06),.1,.07,3) for s in(-1,1)]+[box((x,-.45,-.13+abs(x)*.35),(.1,.4,.09),(x*1.5,'Y')) for x in(-.2,-.1,0,.1,.2)]
done('pumpkin',organic([pk]+limb([(0,0,.25),(.03,0,.4),(.09,.02,.48)],[.06,.045,.04]),.02,1,cut=face),2600)
hull=[]; bm=bmesh.new(); g=[]
for i in range(25):
    t=i/24; w=.26*math.sin(min(1,t*1.15+.12)*pi)**.6*(1 if t<.9 else 1); w=max(.01,.26*(1-abs(2*t-.85)**3.2)); row=[]
    for j in range(13): a=pi*(j/12); sh=.22*(2*t-1)**2; row.append(bm.verts.new((-math.cos(a)*w,(t-.5)*1.9,-math.sin(a)**.7*.3*(.5+.5*math.sin(t*pi))+sh)))
    g.append(row)
for a,b in zip(g,g[1:]):
    for j in range(12): bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
    bm.faces.new((a[12],a[0],b[0],b[12]))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); hull=new(bm)
sails=[]
for y,h_ in((-.45,.8),(.05,1.),(.5,.7)):
    sails.append(cone((0,y,0),(0,y,h_+.3),.025,.012,10))
    for k in range(2):
        bm=bmesh.new(); G=[[bm.verts.new((x*(.34-.06*k)*(1-.1*z),y+.03+.12*math.sin((z+.0)*pi)*math.cos(x*pi/2),.2+h_*.5*k+z*h_*.44)) for x in np.linspace(-1,1,9)] for z in np.linspace(0,1,7)]
        for a,b in zip(G,G[1:]):
            for j in range(8): bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
        o=new(bm); m_=o.modifiers.new('s','SOLIDIFY'); m_.thickness=.012; apply_mods(o); sails.append(o); sails.append(cone((-.38,y,.2+h_*.5*k+h_*.45),(.38,y,.2+h_*.5*k+h_*.45),.014,.014,8))
done('ship',join([hull,box((0,-.8,.24),(.36,.3,.16),bev=.02),cone((0,.88,.2),(0,1.35,.42),.025,.008)]+sails),4200,smooth='auto')
carp=[(-1,-.1),(-.98,.12),(-.62,.2),(-.42,.44),(.22,.46),(.5,.2),(.95,.1),(1,-.1),(.95,-.16),(-.95,-.16)]
cb=extrude(carp,.84,.05); whe=[]
for x in(-.62,.62):
    for y in(-.4,.4): o=lathe([(0,-.07),(.12,-.07),(.2,-.08),(.21,-.05),(.21,.05),(.2,.08),(.12,.07),(0,.07)],24); o.data.transform(Matrix.Translation((x,y,-.17))@Matrix.Rotation(pi/2,4,'X')); whe.append(o)
done('car',join([cb]+whe+[box((x,0,.33),(.5,.86,.16),(r_,'Y'),.02) for x,r_ in((-.1,0),)]+[box((1.0,0,-.06),(.05,.8,.08),bev=.01),box((-1.0,0,-.06),(.05,.8,.08),bev=.01)]+[sph((.95,s*.3,.03),.06,sub=2) for s in(-1,1)]),2400,smooth='auto')
done('candle',organic([lathe([(0,.35),(.05,.34),(.13,.4),(.15,.36),(.15,-.4),(0,-.4)],32)]+[sph((math.cos(a)*.15,math.sin(a)*.15,z),.03,(1,1,2.5)) for a,z in((0,.2),(1.3,.05),(2.5,.24),(4,.1),(5.2,.2))]+[cone((0,0,.3),(.01,0,.46),.014,.01,6)],.017,1),1100)
pack.save('/home/claude/game/raw/objects'); bpy.ops.wm.save_as_mainfile(filepath='/home/claude/game/blender/objects.blend')
