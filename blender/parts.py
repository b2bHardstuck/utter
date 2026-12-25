# Modular pieces for generated arenas: steps, battlements, standing stones, tombs, obelisks, colossal fragments, ironwork, timber, grass.
import sys; sys.argv=['x']
full=open('/home/claude/game/blender/objects.py').read(); exec(full.split("R=random.Random(1)\n# skull")[0]); exec(full[full.index('def blade'):full.index("done('sword'")]); exec(full[full.index('def tor'):full.index("done('chain'")])
mas=open('/home/claude/game/blender/masonry.py').read(); exec(mas[mas.index('def smin'):mas.index('SH={}')]); exec(mas[mas.index('def emit('):mas.index('# --- ashlar')]); exec(mas[mas.index('def lathe('):mas.index('h=.62\n')].replace('def lathe(','def turned('))
pack=Pack(); random.seed(5)
def chip(o,seed,n=14,big=.1,amp=.014,freq=2.2,pits=.012):
    P=np.array([v.co[:] for v in o.data.vertices]); lo,hi=P.min(0),P.max(0); H=(hi-lo)/2; C=Vector((lo+hi)/2); R=random.Random(seed); pl=[]
    for i in range(n):
        k=[R.choice((-1,1)) for _ in range(3)]; nn=Vector([R.uniform(.3,1)*q for q in k]).normalized(); pl.append((nn,nn.dot(Vector([H[j]*k[j] for j in range(3)])+C)-R.uniform(.05,1)**1.6*big))
    def f(p):
        q=Vector(p)
        for nn,k in pl:
            s=nn.dot(q)-(k+.02*noise.noise(q*7))
            if s>0: q=q-nn*s
        return q
    weather(o,f,seed,amp=amp,freq=freq,pits=pits); return o
def shaped(dx,dy,dz,fn,cell=.05):
    bm=grid_box(dx,dy,dz,cell)
    for v in bm.verts: v.co=Vector(fn(v.co.x,v.co.y,v.co.z))
    bm.normal_update(); return obj_from_bm(bm)
def put(name,o,tris,kind,c=True,**m):
    if c:
        P=np.array([v.co[:] for v in o.data.vertices]); q=Vector((P.min(0)+P.max(0))/2)
        for v in o.data.vertices: v.co-=q
        o.data.update(); m.setdefault('at',[round(q.x,3),round(q.z,3),round(-q.y,3)])
    emit(name,o,tris,kind=kind,**m); print(name,len(o.data.polygons),flush=True)
def vor(o,name,n,seed,kind='statue',tris=(1500,260)):
    P=np.array([v.co[:] for v in o.data.vertices]); R=random.Random(seed); pts=[]
    while len(pts)<n:
        p=Vector(P[R.randrange(len(P))])*.92+Vector((R.uniform(-.1,.1),R.uniform(-.1,.1),R.uniform(-.1,.1)))
        if all((p-q).length>.62 for q in pts) or R.random()<.02: pts.append(p)
    k=0
    for i,p in enumerate(pts):
        bm=bmesh.new(); bm.from_mesh(o.data); fl=bm.faces.layers.float.new('fresh')
        for j,q in enumerate(pts):
            if i==j or not bm.verts: continue
            r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(p+q)/2,plane_no=(q-p),clear_outer=True); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
            if ed:
                for x in bmesh.ops.edgenet_fill(bm,edges=ed)['faces']: x[fl]=1.
        if len(bm.verts)<30: bm.free(); continue
        cc=sum((v.co for v in bm.verts),Vector())/len(bm.verts); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
        for v in bm.verts: v.co-=cc
        d0=obj_from_bm(bm); mod(d0,'TRIANGULATE'); L=[]
        for t in tris:
            d=dup(d0); m=len(d.data.polygons)
            if m>t: mod(d,'DECIMATE',ratio=t/m)
            for f in d.data.polygons: f.use_smooth=True
            d.data.set_sharp_from_angle(angle=.9); L.append(d)
        pack.add(f'{name}{k}',L,kind=kind,at=[round(cc.x,3),round(cc.z,3),round(-cc.y,3)]); k+=1
    print(name,k,'pieces',flush=True)
# stairs, battlements, square piers
for i in range(3): emit(f'step{i}',block(1.5,.52,.25,400+i,cell=.034,nchip=4,big=.12,bev=.02),(1000,130),kind='block')
for i in range(2): put(f'merl{i}',chip(shaped(1.05,.7,.95,lambda x,y,z:(x,y*(1-.55*max(0,(z-.22)/.255)),z)),410+i,16,.14),(1200,150),'block')
for i in range(3): emit(f'pier{i}',block(.92,.92,.62,420+i,cell=.04,nchip=5,big=.14),(1100,140),kind='block')
o=shaped(1.3,1.3,.5,lambda x,y,z:(x*(.72+.28*min(1,max(0,(z+.25)/.32))),y*(.72+.28*min(1,max(0,(z+.25)/.32))),z)); put('pcap',chip(o,425,14,.12),(1200,150),'block')
# standing stones
for i in range(4):
    h=[3.5,3.1,3.9,2.5][i]; R=random.Random(430+i); a,b,c=R.uniform(-.14,.14),R.uniform(.70,.86),R.uniform(-.1,.12)
    o=shaped([1.5,1.75,1.35,1.6][i],[.85,.75,.95,.8][i],h,lambda x,y,z:(x*(1-(1-b)*max(0,z/h+.2))+a*z*.3+.07*math.sin(z*2.1+i),y*(1-.22*max(0,z/h+.1))+c*.2*z,z+(.16*x if z>h*.3 else 0)*(1 if i&1 else -1)),.07)
    put(f'mono{i}',chip(o,430+i,20,.42,amp=.045,freq=1.15,pits=.03),(1700,220),'statue')
for i in range(2): put(f'monol{i}',chip(shaped(3.7,.95,.72,lambda x,y,z:(x,y*(1-.05*abs(x)),z-.04*x*x*.3),.07),440+i,18,.3,amp=.038,freq=1.3,pits=.025),(1600,210),'block')
# obelisk in four drums
def tap(w0,w1,h): return lambda x,y,z:(x*(w0+(w1-w0)*(z/h+.5)),y*(w0+(w1-w0)*(z/h+.5)),z)
def glyphs(o,w,seed):
    R=random.Random(seed); S=[]
    for r in range(4):
        for k in range(2): S.append((R.uniform(-.2,.2),(r-1.5)*.42+R.uniform(-.05,.05),R.randrange(4),R.uniform(.07,.12)))
    for v in o.data.vertices:
        for ax in(0,1):
            s=v.co[ax]; u=v.co[1-ax]
            if abs(s)<w*.36: continue
            d=9
            for (cx,cz,t,r) in S:
                x,z=u-cx,v.co.z-cz
                d=min(d,abs(math.hypot(x,z)-r) if t==0 else max(abs(x)-.012,abs(z)-r) if t==1 else max(abs(z)-.012,abs(x)-r) if t==2 else abs(abs(x)+abs(z)-r))
            if d<.028: v.co[ax]-=math.copysign(.028*(1-(d/.028)**2),s)
    o.data.update(); return o
put('obA',chip(shaped(1.5,1.5,.75,lambda x,y,z:(x*(1 if z<.05 else .84),y*(1 if z<.05 else .84),z)),450,14,.14),(1300,160),'block')
put('obB',chip(glyphs(shaped(1,1,1.9,tap(1.02,.86,1.9),.03),1,451),451,10,.12,amp=.008),(2600,260),'block')
put('obC',chip(glyphs(shaped(1,1,1.9,tap(.86,.70,1.9),.03),.8,452),452,10,.12,amp=.008),(2600,260),'block')
put('obD',chip(shaped(1,1,.75,lambda x,y,z:(x*.70*max(.04,1-(z/.75+.5)*.96),y*.70*max(.04,1-(z/.75+.5)*.96),z)),453,8,.08),(900,140),'block')
# graves and tombs
def slab2(w,h,d,top,rel=None):
    o=shaped(w,d,h,lambda x,y,z:(x,y,z if z<0 else z*min(1,top(x/(w/2)))),.024)
    if rel:
        for v in o.data.vertices:
            if v.co.y<-d*.4: v.co.y+=rel(v.co.x,v.co.z)
        o.data.update()
    return o
fr=lambda w,h:lambda x,z:.028*(1 if max(abs(x)/(w/2),abs(z)/(h/2))<.78 and max(abs(x)/(w/2),abs(z)/(h/2))>.70 else 0)+.02*(1 if abs(z-.02)<.008 or abs(z-.1)<.008 or abs(z+.06)<.008 and abs(x)<w*.28 else 0)*(1 if abs(x)<w*.3 else 0)
put('grave0',chip(slab2(.82,1.15,.2,lambda u:math.sqrt(max(0,1-u*u*.62))*1.0,fr(.82,1.15)),460,9,.1,amp=.009),(1200,150),'block')
put('grave1',chip(slab2(.74,1.35,.18,lambda u:1-.42*abs(u),fr(.74,1.35)),461,10,.12,amp=.009),(1200,150),'block')
cr=organic([box((0,0,.0),(.24,.18,1.7),bev=.02),box((0,0,.38),(.86,.17,.23),bev=.02),box((0,0,-.72),(.62,.42,.28),bev=.03),tor((0,0,.38),.27,.045,'Y') if False else box((0,0,.38),(.01,.01,.01))],.02,1,.006,9); put('grave2',chip(cr,462,8,.06,amp=.008),(1500,180),'block')
put('grave3',chip(slab2(.9,.85,.22,lambda u:.92+.1*u-.35*max(0,u),fr(.9,.85)),463,9,.3,amp=.012),(1100,140),'block')
o=shaped(2.2,.95,.82,lambda x,y,z:(x,y,z),.028)
for v in o.data.vertices:
    x,y,z=v.co; e=max(abs(z)/.41,0)
    if e<.72:
        if abs(y)>.45:
            u=((x+1.1)%.55)-.275
            if abs(u)<.2 and (abs(z)<.12 or (z>=.0 and math.hypot(u,z-.08)<.2) or (z<0 and z>-.27)): v.co.y-=math.copysign(.055,y)
        if abs(x)>1.07 and abs(y)<.33: v.co.x-=math.copysign(.045,x)
o.data.update(); put('tomb',chip(o,465,10,.10,amp=.008),(2600,260),'block')
lid=[box((0,0,-.02),(2.36,1.08,.17),bev=.03),sph((.80,0,.17),.135,(1.12,.92,1)),box((.86,0,.10),(.42,.5,.1),bev=.045)]+limb([(.58,0,.13),(.1,0,.17),(-.35,0,.14),(-.92,0,.12)],[.2,.215,.18,.13])+mirror([])+[*limb([(.5,.25,.13),(.18,.27,.17),(.12,.07,.27)],[.085,.075,.06]),*limb([(.5,-.25,.13),(.18,-.27,.17),(.12,-.07,.27)],[.085,.075,.06]),box((-.38,0,.27),(1.15,.075,.035),bev=.012),box((.17,0,.28),(.05,.32,.045),bev=.012),sph((-.98,.1,.2),.075,(.9,.8,1.4)),sph((-.98,-.1,.2),.075,(.9,.8,1.4))]
put('tombl',chip(organic(lid,.022,2,.006,7),466,8,.08,amp=.007),(3000,300),'block')
for i in range(1): put('tombf',chip(shaped(2.36,1.08,.2,lambda x,y,z:(x,y,z+(.05*(1-abs(y)/.54) if z>0 else 0))),467,14,.2),(1100,140),'block')
o=organic([box((0,0,.42),(2.5,1.05,.2),bev=.03),box((0,0,.29),(2.3,.88,.1),bev=.03)]+[box((x,0,-.12),(.42,.74,.78),bev=.03) for x in(-.8,.8)]+[box((0,0,-.16),(1.0,.42,.7),bev=.03)],.026,1,.004,9); put('altar',chip(o,468,12,.12,amp=.009),(2400,260),'block')
# well head: eight curved stones
o=shaped(math.pi/4*.985,.34,.75,lambda a,r,z:(math.sin(a)*(1.25-r),-math.cos(a)*(1.25-r)+1.25,z),.03); put('well',chip(o,470,8,.09),(1100,140),'block')
o=turned([(.0,-.52),(.26,-.52),(.28,-.46),(.16,-.36),(.2,-.28),(.4,-.02),(.42,.14),(.34,.30),(.22,.37),(.24,.43),(.34,.5),(.33,.53),(.22,.5),(.0,.46)][1:],64,cell=.03); put('urn',chip(o,471,7,.07,amp=.008),(1500,200),'statue')
# iron
bars=[]
for i in range(9): x=(i-4)*.225; bars+=[cone((x,0,-.68),(x,0,.52),.017,.017,8),cone((x,0,.52),(x,0,.74),.036,.002,8),sph((x,0,.52),.032)]
bars+=[box((0,0,z),(1.98,.028,.055),bev=.004) for z in(-.52,.36)]+[box((x,0,-.02),(.06,.06,1.5),bev=.006) for x in(-.99,.99)]+[sph((x,0,.78),.058) for x in(-.99,.99)]
for i in range(8):
    x=(i-3.5)*.225; bars+=curve(lambda t:(x+.095*math.cos(t*2*pi),0,.44+.0+.06*math.sin(t*2*pi)-.16),14,lambda t:.010)
o=organic(bars,.0145,0,.0015,20); put('fence',(curvature(o),o)[1],(2600,420),'metal')
L=[cone((0,0,-1.45),(0,0,1.15),.045,.032,16),lathe([(0,-1.5),(.24,-1.5),(.24,-1.42),(.13,-1.34),(.07,-1.18),(0,-1.18)],24),box((.24,0,1.12),(.56,.04,.05),bev=.006)]+curve(lambda t:(.05+.40*t,0,.80+.30*t**.5),14,lambda t:.016)+[cone((.44,0,1.1),(.44,0,.98),.012,.012,8),lathe([(0,.98),(.05,.97),(.17,.86),(.17,.84),(0,.84)],8),box((.44,0,.52),(.27,.27,.03),bev=.004)]
L[-2].data.transform(Matrix.Translation((.44,0,0)))
L+=[box((.44+x*.115,y*.115,.69),(.022,.022,.32),bev=.003) for x in(-1,1) for y in(-1,1)]
o=organic(L,.0145,0,.0015,20); put('lamp',(curvature(o),o)[1],(2200,420),'metal',False,at=[0,0,0])
# colossal sword, three lengths of iron
b=blade(6.4,.44,.13); b.data.transform(Matrix.Rotation(pi,4,'X')); 
o=organic([b],.036,1,.006,3); mod(o,'SMOOTH',iterations=1,factor=.4)
P=[v.co.z for v in o.data.vertices]; print('blade',min(P),max(P))
hilt=organic([box((0,0,.1),(2.0,.26,.28),bev=.05),cone((0,0,.2),(0,0,1.65),.13,.11,24),sph((0,0,1.82),.25),*mirror([sph((1.02,0,.1),.2)])]+[tor((0,0,.35+.16*i),.125,.022) for i in range(8)],.03,1,.005,6); 
def zcut(o,a,b,name):
    bm=bmesh.new(); bm.from_mesh(o.data)
    for co,no in(((0,0,a),(0,0,-1)),((0,0,b),(0,0,1))):
        r=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True); ed=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
        if ed: bmesh.ops.holes_fill(bm,edges=ed)
    bmesh.ops.triangulate(bm,faces=bm.faces[:]); q=obj_from_bm(bm); curvature(q); put(name,q,(1200,180),'metal')
top=max(P); zcut(o,-3.0+top-0,top,'csw2'); zcut(o,top-5.6,top-3.0,'csw1'); curvature(hilt); 
for v in hilt.data.vertices: v.co.z+=top-.05
put('csw3',hilt,(2200,260),'metal')
# colossal hand breaking out of the ground
F=[]
W0=limb([(0,.05,-.6),(0,.0,.5),(0,0,1.1)],[.56,.5,.55])+[sph((0,.0,1.55),.68,(1.05,.55,1.0)),sph((0,.06,1.95),.62,(1.12,.48,.7))]
for i,(x,l,c) in enumerate([(-.56,1.0,.55),(-.19,1.22,.45),(.19,1.16,.6),(.53,.9,.8)]):
    k=[(x,.0,2.05),(x*1.12,-.10*c,2.05+.45*l),(x*1.16,-.42*c,2.05+.85*l),(x*1.13,-.85*c,2.05+1.05*l)]; F+=limb(k,[.215,.195,.175,.12]); F+=[sph(k[1],.205),sph(k[2],.185),sph((k[3][0],k[3][1]-.02,k[3][2]+.07),.10,(.9,.6,1.1))]
F+=limb([(-.5,-.02,1.3),(-.92,-.22,1.62),(-1.08,-.5,2.0),(-1.0,-.72,2.3)],[.26,.23,.19,.12])
o=organic(W0+F,.05,2,.02,2.6)
for v in o.data.vertices: v.co+=v.normal*(.03*(ridged(v.co*2.1,4)-1)*.6-.05*max(0,noise.noise(v.co*4)-.3))
o.data.update(); curvature(o); vor(o,'chand',13,21)
# fallen colossal head
c=Vector((0,0,0)); H=[sph((0,-.10,.18),1.08,(.86,1.06,1.05)),sph((0,.36,-.52),.74,(.92,.9,1.0)),sph((0,.52,-.98),.5,(1.05,.92,.6)),cone((-.5,.80,.18),(.5,.80,.18),.2,.2,16),cone((0,.93,.12),(0,1.24,-.34),.12,.21,14),cone((0,-.15,-.9),(0,-.25,-1.7),.62,.7,24),box((0,.98,-.74),(.56,.2,.09),bev=.04),box((0,.97,-.86),(.46,.18,.09),bev=.04)]+mirror([sph((.5,.52,-.3),.32),sph((.90,-.02,-.12),.2,(.4,.9,1.3)),box((.36,.90,.02),(.32,.12,.03),bev=.012)])+[tor((0,-.12,.62),.98,.10)]
hd=organic(H,.055,2,.02,2.4,cut=mirror([sph((.36,.98,.03),.17,(1.2,.8,.62))])+[box((0,1.08,-.80),(.42,.12,.02))])
for v in hd.data.vertices: v.co+=v.normal*(.03*(ridged(v.co*2.0,4)-1)*.6-.06*max(0,noise.noise(v.co*3.4+Vector((4,0,0)))-.3))
hd.data.update(); curvature(hd); hd.data.transform(Matrix.Rotation(math.radians(-38),4,'X')@Matrix.Rotation(math.radians(24),4,'Y')); vor(hd,'chead',10,33)
# timber
def timber(dx,dy,dz,seed):
    o=block(dx,dy,dz,seed,cell=.03,nchip=3,big=.05,amp=.005,bev=.012)
    for v in o.data.vertices: v.co+=v.normal*(.007*noise.noise(Vector((v.co.x*1.2,v.co.y*22,v.co.z*22)))+.004*noise.noise(Vector((v.co.x*3,v.co.y*60,v.co.z*60))))
    o.data.update(); return o
for i in range(3): put(f'plank{i}',timber(2.4,.46,.09,480+i),(700,110),'wood')
put('post',timber(3.0,.24,.24,485),(800,120),'wood')
# grass: single-sided blades in tufts, tapered and bent; lit from both sides in the shader
def tuft(name,n,h,w,rad,seed,seg=3,droop=.5,flower=0):
    R=random.Random(seed); bm=bmesh.new(); cv=bm.verts.layers.float.new('cav')
    for i in range(n):
        a=R.uniform(0,6.283); r=rad*math.sqrt(R.random()); x,y=math.cos(a)*r,math.sin(a)*r; f=R.uniform(0,6.283); H=h*R.uniform(.5,1.1)*(1-.35*r/rad); d=droop*R.uniform(.4,1.3)*H; ww=w*R.uniform(.7,1.2); row=[]
        for k in range(seg+1):
            t=k/seg; b=t*t; px=x+math.cos(a+.6*math.sin(f))*d*b; py=y+math.sin(a+.6*math.sin(f))*d*b; q=ww*(1-t)**.7*(.6+.8*t if t<.5 else 1); vs=[]
            for s in((-1,1) if k<seg else (0,)):
                v=bm.verts.new((px-math.sin(f)*q*s,py+math.cos(f)*q*s,H*(t-.12*b))); v[cv]=t; vs.append(v)
            row.append(vs)
        for p,q in zip(row,row[1:]):
            bm.faces.new((p[0],p[1],q[1],q[0]) if len(q)==2 else (p[0],p[1],q[0]))
    bm.normal_update(); o=obj_from_bm(bm)
    for f in o.data.polygons: f.use_smooth=True
    pack.add(name,[o],kind='grass',at=[0,0,0]); print(name,len(o.data.polygons))
tuft('grass0',46,.42,.012,.30,1); tuft('grass1',40,.62,.013,.26,2,droop=.7); tuft('grass2',34,.24,.014,.34,3,droop=.35); tuft('reed0',20,1.25,.016,.22,4,seg=4,droop=.28); tuft('fern0',26,.55,.05,.12,5,seg=4,droop=1.05)
pack.save('/home/claude/game/raw/parts')
