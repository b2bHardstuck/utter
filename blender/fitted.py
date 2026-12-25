# Stones cut to fit: arch spandrels, window heads, gate lintels, flat copings. Appended to the masonry pack.
import sys,re,base64
src=open('/home/claude/game/blender/masonry.py').read(); exec(src[:src.index('SH={}')])
P='/home/claude/game/raw/masonry'; pack.man=json.load(open(P+'.json')); pack.buf=bytearray(open(P+'.bin','rb').read()); SH=pack.man.pop('_shards')
def cut(name,x0,x1,z0,z1,dy,seed,cell=.036,tris=(1000,130),side=1,cy=0):
    """a weathered stone whose left/right/bottom/top edges are functions of height or run"""
    w=max(x1(z1)-x0(z1),x1(z0)-x0(z0)); h=z1-z0 if not callable(z0) else .4
    bm=grid_box(1,dy,1,cell/max(w,.3)); 
    # finer rows vertically follow the curve
    for v in bm.verts:
        s,t=v.co.x+.5,v.co.z+.5; z=z0+(z1-z0)*t; a,b=x0(z),x1(z); v.co=Vector((side*(a+(b-a)*s),v.co.y,z))
    finish(bm,name,seed,tris,side)
def finish(bm,name,seed,tris,side):
    if side<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    lo=[min(v.co[k] for v in bm.verts) for k in range(3)]; hi=[max(v.co[k] for v in bm.verts) for k in range(3)]; c=Vector([(a+b)/2 for a,b in zip(lo,hi)])
    for v in bm.verts: v.co-=c
    bm.normal_update(); o=obj_from_bm(bm); R=random.Random(seed); H=[(b-a)/2 for a,b in zip(lo,hi)]
    pl=[]
    for i in range(9):
        k=[R.choice((-1,1)) for _ in range(3)]; n=Vector([R.uniform(.35,1)*q for q in k]).normalized(); pl.append((n,n.dot(Vector([H[j]*k[j] for j in range(3)]))-R.uniform(.01,.06)))
    def f(p):
        q=Vector(p)
        for n,k in pl:
            s=n.dot(q)-(k+.012*noise.noise(q*9))
            if s>0: q=q-n*s
        return Vector([max(-H[j],min(H[j],q[j])) for j in range(3)])
    weather(o,f,seed,amp=.011,freq=2.4,pits=.010); pack.add(name,lods(o,tris),kind='block',at=[round(c.x,3),round(c.z,3),0]); print(name,[round(x*2,2) for x in H])
ro=2.85*.93; hw=17.3*math.sin(math.pi/20); E=hw+.05
ring=lambda z:math.sqrt(max(0,ro*ro-z*z))-.045
for side,t in((1,'r'),(-1,'l')):
    k=0 if side>0 else 40
    cut('sp0'+t,ring,lambda z:E,0.0,1.0,.57,300+k,side=side)
    cut('sp1'+t,ring,lambda z:E,1.0,1.5,.56,301+k,side=side)
    cut('sp2'+t,ring,lambda z:E,1.5,2.0,.57,302+k,side=side)
    cut('sp3a'+t,lambda z:min(ring(z),1.76),lambda z:1.84,2.0,2.5,.56,303+k,side=side)
    cut('sp3b'+t,lambda z:1.84,lambda z:E,2.0,2.5,.57,304+k,side=side)
    bm=grid_box(1,.56,1,.034)
    for v in bm.verts:
        s,u=v.co.x+.5,v.co.z+.5; x=.55+1.1*s; b=max(2.5,math.sqrt(max(0,ro*ro-x*x))-.045); v.co=Vector((side*x,v.co.y,b+(3.0-b)*u))
    finish(bm,'sp4a'+t,305+k,(1000,130),side)
    cut('sp4b'+t,lambda z:1.65,lambda z:E,2.5,3.0,.57,306+k,side=side)
bm=grid_box(1,.57,1,.034)
for v in bm.verts:
    x=1.1*v.co.x; b=math.sqrt(ro*ro-x*x)-.045; v.co=Vector((x,v.co.y,b+(3.0-b)*(v.co.z+.5)))
finish(bm,'sp4c',320,(1000,130),1)
# window heads: wall stones hugging the outside of the pointed tracery; heights are world metres above the floor
sx,sy,cy=1.34,1.206,3.60; W=1.5
arc=lambda y:sx*(math.sqrt(max(1.0001,2.13**2-max(0,((y-cy)/sy-.1))**2))-1)-.07
for side,t in((1,'r'),(-1,'l')):
    k=0 if side>0 else 40
    cut('wh0'+t,lambda y:min(arc(y),W-.05),lambda y:W+.02,3.75,5.25,.70,330+k,side=side)
    cut('wh1'+t,lambda y:max(0,arc(y)),lambda y:W+.02,5.25,6.01,.71,331+k,side=side,tris=(1300,160))
R=random.Random(5)
for i in range(2):
    bm=grid_box(4.5,.74,.76,.05); finish(bm,f'lint{i}',350+i,(2200,220),1)
for i in range(3):
    bm=grid_box(1.5,.95,.30,.036); finish(bm,f'cop{i}',360+i,(1000,130),1)
pack.save(P); d=json.load(open(P+'.json')); d['_shards']=SH; json.dump(d,open(P+'.json','w'),separators=(',',':'))
