# The skeleton under the robe, grown as one distance field per bone and turned into a mesh. y up, the face looks along +z, metres; joints are those of the mage's own rig.
import json,sys,numpy as np
from skimage.measure import marching_cubes
J={k:np.array(v) for k,v in json.load(open('/home/claude/game/blender/joints.json')).items()}; A=np.array; rng=np.random.default_rng(4)
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
class F:
    def __init__(s,lo,hi,h): s.lo=A(lo,float); s.h=h; s.n=np.ceil((A(hi)-s.lo)/h).astype(int)+1; s.d=np.full(s.n,.05,np.float32)
    def box(s,lo,hi,pad):
        a=np.clip(np.floor((A(lo)-pad-s.lo)/s.h).astype(int),0,s.n); b=np.clip(np.ceil((A(hi)+pad-s.lo)/s.h).astype(int)+1,0,s.n); sl=tuple(slice(x,y) for x,y in zip(a,b))
        g=np.meshgrid(*[s.lo[i]+np.arange(a[i],b[i])*s.h for i in range(3)],indexing='ij'); return sl,np.stack(g,-1).astype(np.float32)
    def put(s,sl,d,k,cut=False): 
        if s.d[sl].size: s.d[sl]=smax(s.d[sl],-d,k) if cut else smin(s.d[sl],d,k)
    def cap(s,p,q,r0,r1=None,k=.004,cut=False,sq=None):   # round cone; sq=(axis,factor): flattened along an axis
        p,q=A(p,float),A(q,float); r1=r0 if r1 is None else r1; R=max(r0,r1); sl,g=s.box(np.minimum(p,q),np.maximum(p,q),R*(1 if not sq else max(1,1/sq[1]))+k*2+.004)
        if not g.size: return s
        v=g-p; e=q-p
        if sq:
            ax=A(sq[0],float); ax/=np.linalg.norm(ax); f=1/sq[1]-1; v=v+ax*((v@ax)[...,None]*f); e=e+ax*(e@ax)*f
        L=e@e+1e-12; t=np.clip(v@e/L,0,1); d=np.linalg.norm(v-t[...,None]*e,axis=-1)-(r0+(r1-r0)*t); s.put(sl,d*(sq[1]**.5 if sq else 1),k,cut); return s
    def path(s,P,R,k=.004,**o):
        R=R if hasattr(R,'__len__') else [R]*len(P)
        for a,b,x,y in zip(P,P[1:],R,R[1:]): s.cap(a,b,x,y,k,**o)
        return s
    def ell(s,c,r,k=.004,cut=False,rot=None):
        c,r=A(c,float),A(r,float); R=r.max(); sl,g=s.box(c,c,R+k*2+.004)
        if not g.size: return s
        v=g-c
        if rot is not None: v=v@rot
        l=np.linalg.norm(v/r,axis=-1); m=np.linalg.norm(v/(r*r),axis=-1); d=l*(l-1)/np.maximum(m,1e-6); s.put(sl,d,k,cut); return s
    def rough(s,a,f):  # the grain of old bone
        n=[int(x) for x in s.n]; from scipy.ndimage import gaussian_filter
        w=gaussian_filter(rng.standard_normal(n).astype(np.float32),f/s.h); s.d+=a*w/w.std(); return s
    def mesh(s): v,f,_,_=marching_cubes(s.d,0); return v*s.h+s.lo,f[:,::-1]
def rx(a): c,s=np.cos(a),np.sin(a); return A([[1,0,0],[0,c,-s],[0,s,c]])
def rz(a): c,s=np.cos(a),np.sin(a); return A([[c,-s,0],[s,c,0],[0,0,1]])
def ry(a): c,s=np.cos(a),np.sin(a); return A([[c,0,s],[0,1,0],[-s,0,c]])
def bez(P,n):  # smooth line through points
    P=A(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]; m=len(P)-1
    for i in range(n+1):
        u=i/n*m; k=min(int(u),m-1); t=u-k; a,b,c,d=Q[k:k+4]; o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return o
OUT={}
def done(n,bone,f): v,t=f.mesh(); OUT[n]=(bone,v,t); print(n,len(t),v.min(0).round(3),v.max(0).round(3),flush=True)
# ---- head. Origin between the ears
H=J['Head']+A([0,.062,.012]); hh=lambda *p:H+A(p)
def skull():
    f=F(H-A([.09,.10,.115]),H+A([.09,.115,.115]),.0015)
    f.ell(hh(0,.036,-.020),(.0690,.067,.086),.01).ell(hh(0,.038,.024),(.0535,.052,.057),.022).ell(hh(0,.010,-.055),(.055,.044,.043),.02).ell(hh(0,.050,-.055),(.061,.050,.046),.02)   # the brain case: high, longer than wide
    f.ell(hh(0,-.004,.012),(.050,.030,.050),.02).ell(hh(0,-.014,.046),(.0445,.034,.034),.012)                      # the floor of it, and the block the face is cut from
    for s in(1,-1):
        f.path(bez([hh(.010*s,.0105,.0795),hh(.026*s,.0165,.0785),hh(.043*s,.0095,.0660),hh(.0495*s,-.004,.0545)],10),[.0045,.0052,.0052,.0050,.0048,.0046,.0045,.0044,.0044,.0044,.0044],.010)   # brow
        f.path(bez([hh(.0490*s,-.006,.0540),hh(.0480*s,-.021,.0560),hh(.036*s,-.030,.0640),hh(.018*s,-.026,.0730)],10),[.0046]*4+[.0056]*4+[.0045]*3,.008)    # under the eye, the cheekbone
        f.path(bez([hh(.0480*s,-.023,.054),hh(.0610*s,-.024,.034),hh(.0665*s,-.019,.010),hh(.0600*s,-.0145,-.012)],10),.0040,.004,sq=((1,0,0),.60))  # cheek arch, free of the skull
        f.path([hh(.040*s,-.030,.056),hh(.030*s,-.046,.050)],[.0075,.006],.010)
        f.path([hh(.054*s,-.010,-.028),hh(.050*s,-.036,-.022)],[.0105,.0058],.010)                                # behind the ear
        f.path([hh(.0100*s,-.004,.0800),hh(.0135*s,-.022,.0790),hh(.0110*s,-.036,.0800)],[.0040,.0042,.0040],.006)  # beside the nose
    f.path([hh(0,.012,.0815),hh(0,-.0095,.0935)],[.0052,.0036],.007)
    f.path(bez([hh(-.0265,-.0425,.030),hh(-.0245,-.0425,.056),hh(0,-.0415,.0745),hh(.0245,-.0425,.056),hh(.0265,-.0425,.030)],16),.0070,.010).cap(hh(0,-.034,.046),hh(0,-.034,.062),.0165,.012,.012)  # upper jaw
    for s in(1,-1):
        f.ell(hh(.0262*s,-.0060,.078),(.0172,.0152,.024),.0030,cut=True,rot=rz(.20*s)).ell(hh(.0225*s,-.007,.054),(.0115,.0105,.022),.006,cut=True)
        f.path([hh(.0050*s,-.0320,.0800),hh(.0058*s,-.0270,.0800),hh(.0022*s,-.0145,.0860)],[.0050,.0054,.0026],.002,cut=True).cap(hh(.004*s,-.026,.062),hh(.004*s,-.026,.09),.0052,.0052,.002,cut=True)
        f.ell(hh(.0665*s,.002,.022),(.0105,.026,.030),.016,cut=True)          # temples
        f.cap(hh(.053*s,-.012,-.012),hh(.075*s,-.012,-.012),.0032,.0032,.002,cut=True).cap(hh(.0305*s,-.0335,.066),hh(.0305*s,-.0335,.080),.0016,.0016,.001,cut=True)
    f.cap(hh(0,-.036,-.030),hh(0,-.070,-.030),.015,.017,.006,cut=True)
    f.path(bez([hh(-.001,.107,-.02),hh(.012,.098,.02),hh(.009,.078,.055)],12),.0007,.0012,cut=True).path(bez([hh(-.055,.074,.022),hh(-.02,.099,.026),hh(.02,.0985,.028),hh(.055,.074,.022)],16),.0006,.001,cut=True)   # seams
    for i in range(16):
        a=(i-7.5)/7.5*1.30; p=hh(np.sin(a)*.0288,-.0445,.033+np.cos(a)*.0470); w=.0043 if abs(a)>.80 else .0036 if abs(a)<.22 else .0031
        if i in(3,12): continue
        f.path([p+A([0,.006,-.001]),p,p+A([0,-.0055,.0004]),p+A([0,-.0132 if abs(a)<.80 else -.0110,-.0004])],[w*.80,w*.86,w,w*.80],.0008,sq=((np.sin(a),0,np.cos(a)),.72))
    f.rough(.00018,.005); done('skull','Head',f)
def jaw():
    f=F(H-A([.075,.112,.045]),H+A([.075,-.005,.090]),.0015)
    P=bez([hh(-.0495,-.018,-.006),hh(-.0465,-.056,.002),hh(-.0365,-.0790,.032),hh(-.0170,-.0860,.0680),hh(0,-.0870,.0745),hh(.0170,-.0860,.0680),hh(.0365,-.0790,.032),hh(.0465,-.056,.002),hh(.0495,-.018,-.006)],36)
    f.path(P,[.0046+.0022*np.sin(np.pi*i/36)**2 for i in range(37)],.005); f.path([p*A([.93,1,1])+A([0,.0115,-.001]) for p in P[9:28]],.0046,.008)
    f.cap(hh(-.007,-.0935,.0765),hh(.007,-.0935,.0765),.0062,.0062,.008)
    for s in(1,-1): f.path([hh(.0455*s,-.045,.008),hh(.0455*s,-.012,.018)],[.0060,.0034],.006,sq=((1,0,0),.50)).path([hh(.0465*s,-.050,.000),hh(.0445*s,-.056,.014)],.010,.008,sq=((1,0,0),.40)).path([hh(.0485*s,-.036,-.002),hh(.0455*s,-.036,.014)],.0085,.007,sq=((1,0,0),.34)).ell(hh(.0500*s,-.0165,-.007),(.0085,.0046,.0050),.004)
    for i in range(16):
        a=(i-7.5)/7.5*1.27; p=hh(np.sin(a)*.0272,-.0735,.033+np.cos(a)*.0440); w=.0040 if abs(a)>.80 else .0027 if abs(a)<.4 else .0030
        if i in(9,): continue
        f.path([p+A([0,-.004,-.001]),p,p+A([0,.0055,.0]),p+A([0,.0122 if abs(a)<.80 else .0105,-.0004])],[w*.8,w*.86,w,w*.80],.0008,sq=((np.sin(a),0,np.cos(a)),.72))
    f.rough(.00018,.005); done('jaw','Head',f)
# ---- the column: a gentle S from the pelvis to the skull
CO=bez([(0,1.055,-.030),(0,1.10,-.018),(0,1.17,-.012),(0,1.25,-.026),(0,1.33,-.054),(0,1.42,-.064),(0,1.49,-.045),(0,1.555,-.024),(0,1.622,-.020)],240); CO=A(CO)
def col(y): i=np.argmin(abs(CO[:,1]-y)); a,b=CO[max(0,i-3)],CO[min(len(CO)-1,i+3)]; t=(b-a)/np.linalg.norm(b-a); return CO[i],t
def vert(f,y,h,r,sp,down,tr,bk=0):   # body, arch, spine behind, wings
    c,t=col(y); b=np.cross((1,0,0),t); b=b if b[2]<0 else -b; X=A((1.,0,0))
    f.cap(c-t*h*.40,c-t*h*.05,r,r*.76,.002,sq=((0,0,1),.86)).cap(c+t*h*.05,c+t*h*.40,r*.76,r,.002,sq=((0,0,1),.86))
    o=c+b*(r+.010); f.path([c+X*r*.6+b*r*.7,o+X*r*.55+b*.004,o+b*.012,o-X*r*.55+b*.004,c-X*r*.6+b*r*.7],r*.24,.003)
    f.path([o+b*.008,o+b*(.010+sp*.6)-t*down*.5,o+b*(.010+sp)-t*down],[r*.24,r*.20,r*.26],.003,sq=((1,0,0),.7))
    for s in(1,-1): f.path([o+X*r*.5*s-b*.002,o+X*(r*.6+tr)*s+b*(.004+bk)],[r*.26,r*.24],.003)
def neck():
    f=F((-.045,1.495,-.095),(.045,1.628,.02),.0018)
    for i in range(7): vert(f,1.505+i*.0172,.0150,.0098,.012,.006,.009)
    f.rough(.0002,.004); done('neck','Neck',f)
def lumbar(n,bone,ys):
    f=F((-.06,min(ys)-.028,-.12),(.06,max(ys)+.028,.03),.0021)
    for y in ys: vert(f,y,.031,.0200,.022,.005,.022,.004)
    f.rough(.0003,.005); done(n,bone,f)
def ribs():
    f=F((-.165,1.19,-.150),(.165,1.52,.115),.0023)
    for i in range(9): vert(f,1.268+i*.0262,.0218,.0135+.0032*(1-i/8),.019,.017,.016,.008)
    W=[.050,.080,.098,.109,.116,.120,.121,.118,.112,.103]; Y=[1.486,1.462,1.437,1.412,1.386,1.360,1.334,1.308,1.283,1.262]; D=[.018,.034,.046,.056,.064,.070,.074,.074,.068,.050]; ST=[1.462,1.440,1.421,1.402,1.384,1.367,1.352]
    for i in range(10):
        c,_=col(Y[i]); w=W[i]; fr=[.030,.044,.054,.062,.068,.071,.072,.068,.058,.040][i]; back=c[2]-.012; m=(back+fr)/2; dz=(fr-back)/2+.004; e=2.65 if i<7 else (2.35 if i==7 else 2.15 if i==8 else 1.75)
        for s in(1,-1):
            P=[]
            for q in range(27):
                a=.16+(e-.16)*q/26; x=np.sin(a)**.88*w; z=m-np.cos(a)*dz-.016*np.exp(-((a-.62)/.34)**2); y=Y[i]+.010*np.sin(min(a,1.)*1.57)-D[i]*((a-.16)/2.5)**1.25; P.append(A((x*s,y,z)))
            R=[.0034+.0010*np.sin(q/26*np.pi) for q in range(27)]; f.path([p+A((0,.0024,0)) for p in P],R,.003).path([p-A((0,.0024,0)) for p in P],R,.003)
            if i<7: f.path(bez([P[-1],(P[-1]*.45+A((.012*s,ST[i],.066))*.55)+A((0,-.006 if i>2 else 0,.004)),A((.010*s,ST[i],.067-.002*(i==0)))],8),.0044,.004)
            elif i<9: f.path(bez([P[-1],A((.040*s-.006*(i-7)*-s,1.338-.012*(i-7),.066)),A((.018*s,1.352,.067))],8),.0038,.004)
    f.path([(0,1.478,.052),(0,1.448,.062)],[.0150,.0120],.005,sq=((0,0,1),.42)).path([(0,1.440,.064),(0,1.358,.070)],[.0105,.0125],.005,sq=((0,0,1),.45)).path([(0,1.352,.070),(0,1.328,.071)],[.006,.0035],.005,sq=((0,0,1),.6))
    f.rough(.0003,.006); done('ribs','Spine2',f)
def pelvis():
    f=F((-.155,.915,-.105),(.155,1.105,.085),.0023); 
    for s in(1,-1):
        X=lambda x,y,z:A((x*s,y,z)); C=X(.0821,.9724,.0048)
        crest=bez([X(.030,1.058,-.064),X(.066,1.087,-.052),X(.108,1.090,-.012),X(.122,1.062,.032),X(.112,1.034,.050)],26); f.path(crest,.0062,.005)
        base=bez([X(.028,1.020,-.052),X(.050,1.010,-.036),X(.066,1.004,-.012),X(.076,1.002,.012),X(.086,1.002,.030)],26)   # the wing: a thin, bowed sheet between crest and socket
        for a,b in zip(crest,base): mid=(a+b)/2+A((.006*s,0,-.004)); f.path([a,mid,b],[.0048,.0030,.0056],.005)
        f.ell(C+A((-.008*s,.004,0)),(.030,.031,.030),.012).ell(C+A((.010*s,-.001,.002)),(.0235,.0235,.0235),.003,cut=True)
        f.path(bez([X(.070,.985,.026),X(.040,.978,.054),X(.012,.968,.060)],10),[.0095]*3+[.0075]*5+[.0085]*3,.007).path(bez([X(.012,.968,.060),X(.028,.944,.044),X(.050,.930,.010),X(.056,.936,-.018),X(.062,.965,-.024)],14),[.0080,.0070]+[.0068]*5+[.0085]*4+[.011]*4,.007)
        f.path([X(.030,1.040,-.060),X(.052,.990,-.050),X(.062,.968,-.026)],[.0095,.0075,.010],.008).ell(X(.110,1.030,.050),(.008,.010,.008),.008)
    for i in range(6): y=1.062-i*.0165; z=-.040-.030*np.sin(i/5*2.0); w=.036*(1-i/6.4); f.path([(-w,y,z-.004),(0,y-.002,z-.002),(w,y,z-.004)],[.0085-.0008*i,.0105-.0010*i,.0085-.0008*i],.006); f.cap((0,y,z-.010),(0,y-.004,z-.020+.002*i),.0042,.0034,.004)
    f.path([(0,.972,-.062),(0,.955,-.052),(0,.945,-.042)],[.006,.0045,.003],.004).cap((0,.966,.060),(0,.972,.060),.007,.007,.005)
    f.rough(.0003,.006); done('pelvis','Hips',f)
def girdle(s,S):
    X=lambda x,y,z:A((x*s,y,z)); f=F(np.minimum(X(.008,1.285,-.150),X(.180,1.285,-.150)),np.maximum(X(.008,1.500,.075),X(.180,1.500,.075)),.0022)
    f.path(bez([X(.016,1.472,.052),X(.050,1.484,.052),X(.095,1.478,.012),X(.140,1.470,-.044)],18),[.0088,.0072]+[.0058]*13+[.0066,.0074,.0080,.0080],.004)
    a,b,c=X(.070,1.446,-.112),X(.076,1.305,-.116),X(.136,1.430,-.070)
    for q in np.linspace(0,1,40):     # the blade
        m=a*(1-q)+b*q; e=c*(1-q)+(b+A((.012*s,.006,.004)))*q; f.path([m,(m+e)/2+A((0,0,-.006*(1-q))),e],[.0040,.0026,.0046],.005)
    f.path([a,b],.0042,.004).path(bez([X(.072,1.428,-.116),X(.110,1.448,-.112),X(.148,1.470,-.084),X(.152,1.468,-.050)],14),[.0042]*6+[.0055]*5+[.0075]*4,.005,sq=((0,1,0),.8))
    f.ell(X(.137,1.434,-.064),(.012,.019,.015),.006).ell(X(.1516,1.4378,-.0503),(.0205,.0205,.0205),.002,cut=True).path([X(.128,1.446,-.058),X(.132,1.455,-.026)],[.0065,.0060],.005)
    f.rough(.0003,.005); done('girdle'+S,S+'Shoulder',f)
def long_(n,bone,fn,lo,hi,h=.002,r=.00028):
    f=F(lo,hi,h); fn(f); f.rough(r,.006); done(n,bone,f)
def limbs(s,S):
    g=lambda k:J[S+k]; X=lambda x,y,z:A((x*s,y,z)); a,e,w=g('Arm'),g('ForeArm'),g('Hand')
    def bx(p,q,m): return np.minimum(p,q)-m,np.maximum(p,q)+m
    def hum(f):
        f.ell(a+X(.002,.002,.002),(.0205,.0215,.0205),.004).ell(a+X(.018,.012,.006),(.014,.013,.015),.008)
        f.path(bez([a+X(.012,0,0),a+X(.05,-.002,0),(a+e)/2+X(0,.003,-.003),e-X(.045,0,0)],20),[.0165,.0145,.0128,.0118]+[.0106]*12+[.0102,.0106,.0115,.0125,.0135],.006)
        f.path([e+X(-.030,0,0),e+X(-.008,0,-.026)],[.010,.0072],.008).path([e+X(-.030,0,0),e+X(-.008,0,.026)],[.010,.0080],.008).path([e+X(-.004,0,-.018),e+X(-.004,0,.020)],[.0105,.0095],.006).cap(e+X(-.004,0,.0),e+X(-.004,0,.004),.0085,.0085,.004)
    long_('humerus'+S,S+'Arm',hum,*bx(a,e,.036))
    def fore(f):   # radius on the thumb side (forward), ulna behind
        f.path(bez([e+X(.010,-.002,.016),e+X(.040,.001,.012),(e+w)/2+X(0,.004,.026),w+X(-.045,.0,.020),w+X(-.010,0,.012)],24),[.0098,.0100,.0078,.0066,.0066]+[.0072]*12+[.0080,.0088,.0098,.0110,.0122,.0130,.0132,.0118],.005)
        f.path(bez([e+X(-.016,.0,-.012),e+X(.012,.0,-.013),e+X(.070,.002,-.012),(e+w)/2+X(0,-.004,-.014),w+X(-.012,0,-.018)],24),[.0092,.0118,.0122,.0112,.0100,.0092]+[.0074]*11+[.0062]*5+[.0072,.0076],.005)
        f.ell(e+X(-.002,.0,-.001),(.0125,.0125,.018),.003,cut=True).path([w+X(-.010,0,-.018),w+X(-.002,.002,-.022)],[.007,.0035],.004)
    long_('fore'+S,S+'ForeArm',fore,*bx(e,w,.034))
    def hand(f):
        c=lambda *p:w+X(*p)
        for p,r in[((.014,.002,.014),.0088),((.013,.002,-.001),.0086),((.014,.0,-.015),.0076),((.028,-.002,.022),.0080),((.029,.001,.008),.0078),((.029,.001,-.007),.0084),((.028,-.001,-.021),.0078)]: f.ell(c(*p),(r,r*.86,r),.0012)
        for k in('Index','Middle','Ring','Pinky'):
            q=[g('Hand'+k+str(i)) for i in(1,2,3,4)]; st=c(.040,-.001,{'Index':.020,'Middle':.006,'Ring':-.009,'Pinky':-.021}[k]); th=.0052 if k!='Pinky' else .0044
            for A_,B_,t in[(st,q[0],th*1.05),(q[0],q[1],th),(q[1],q[2],th*.86),(q[2],q[3]*.7+q[2]*.3,th*.74)]:
                d=(B_-A_); u=A_+d*.09; v=B_-d*.07; f.path([u,u+d*.22,u+d*.5,v-d*.14,v],[t*1.30,t*.86,t*.74,t*.90,t*1.22],.0012)
        q=[g('HandThumb'+str(i)) for i in(1,2,3,4)]
        for A_,B_,t in[(q[0],q[1],.0058),(q[1],q[2],.0054),(q[2],q[3]*.8+q[2]*.2,.0046)]: d=B_-A_; u=A_+d*.09; v=B_-d*.07; f.path([u,u+d*.25,u+d*.5,v-d*.14,v],[t*1.30,t*.88,t*.78,t*.92,t*1.22],.0012)
    lo=np.minimum(w,g('HandMiddle4'))-A((.014,.05,.05)); hi=np.maximum(w,g('HandMiddle4'))+A((.014,.03,.085)); long_('hand'+S,S+'Hand',hand,lo,hi,.00165,.0001)
    u,k,t=g('UpLeg'),g('Leg'),g('Foot')
    def fem(f):
        f.ell(u+X(.0,.002,0),(.0225,.0225,.0225),.004).path([u+X(.004,0,0),u+X(.034,-.020,-.002)],[.0145,.0165],.007).ell(u+X(.046,-.018,-.008),(.0165,.022,.019),.008).ell(u+X(.030,-.062,-.016),(.010,.013,.010),.008)
        f.path(bez([u+X(.040,-.035,-.004),u+X(.034,-.11,.004),(u+k)/2+X(.018,0,.016),k+X(.004,.085,.006),k+X(0,.030,.0)],24),[.0200,.0180,.0162]+[.0146]*15+[.0152,.0162,.0180,.0205,.0230,.0245,.0250],.008)
        for q in(1,-1): f.ell(k+X(.021*q,.012,-.006),(.0185,.0215,.0285),.010)
        f.cap(k+X(0,.004,-.040),k+X(0,.004,-.012),.0115,.009,.005,cut=True).cap(k+X(0,.022,.034),k+X(0,.002,.028),.012,.012,.008,cut=True)
    long_('femur'+S,S+'UpLeg',fem,np.minimum(u,k)-A((.075,.035,.05)),np.maximum(u,k)+A((.075,.035,.06)),.0023)
    def shin(f):
        f.path([k+X(-.022,-.022,-.004),k+X(.022,-.022,-.004)],.0195,.010).cap(k+X(0,-.028,.0),k+X(0,-.060,.004),.0255,.0190,.012).ell(k+X(0,-.052,.022),(.010,.017,.010),.009)
        f.path(bez([k+X(0,-.050,.003),k+X(-.003,-.14,.010),(k+t)/2+X(-.004,0,.006),t+X(-.002,.07,.003),t+X(-.002,.018,.0)],24),[.0205,.0185,.0165,.0150]+[.0128]*13+[.0116,.0118,.0126,.0140,.0158,.0172,.0180,.0180],.007,sq=((1,0,0),.92))
        f.path([t+X(-.020,.022,.002),t+X(-.024,-.004,.002)],[.009,.0068],.007)
        f.path(bez([k+X(.034,-.040,-.016),k+X(.036,-.10,-.016),(k+t)/2+X(.030,0,-.012),t+X(.024,.05,-.006),t+X(.026,-.010,-.004)],24),[.0098,.0080,.0062]+[.0052]*16+[.0058,.0066,.0074,.0082,.0084,.0066],.0025)
        f.ell(k+X(0,.010,.040),(.0185,.0205,.0095),.003).path([k+X(0,-.008,.038),k+X(0,-.045,.028)],[.0055,.0055],.004)   # kneecap and its band
    long_('shin'+S,S+'Leg',shin,np.minimum(k,t)-A((.06,.03,.05)),np.maximum(k,t)+A((.06,.04,.06)),.0022)
    def foot(f):
        c=lambda *p:t+X(*p); f.path([c(0,-.016,-.004),c(0,-.018,.018)],[.0165,.0125],.006).path([c(.002,-.040,-.036),c(.004,-.042,.006)],[.0175,.0150],.008).path([c(.002,-.050,-.046),c(.002,-.058,-.040)],[.0140,.0110],.008)
        for p,r in[((-.012,-.030,.036),.0125),((-.016,-.036,.054),.0100),((-.002,-.034,.056),.0092),((.014,-.044,.036),.0112),((.010,-.040,.056),.0086)]: f.ell(c(*p),(r,r*.85,r),.0016)
        for i in range(5):
            x0=-.017+i*.0098; x1=-.026+i*.0145; z1=[.112,.118,.114,.106,.096][i]; r=[.0078,.0052,.0050,.0048,.0050][i]; p,q=c(x0,-.044-.0016*i,.066-.003*i),c(x1,-.068,z1); d=q-p; f.path([p,p+d*.2,p+d*.5,q-d*.15,q],[r*1.3,r,r*.8,r*.95,r*1.3],.0014)
            m=q+A((.001*s*(i-1),-.004,.004)); l=[.030,.026,.024,.021,.018][i]; e_=m+A((0,-.002,l)); f.path([m,m+(e_-m)*.5,e_],[r*1.05,r*.72,r*.95],.0012); e2=e_+A((0,-.002,l*.62)); f.path([e_+A((0,0,.004)),e2],[r*.9,r*.72],.0012)
    long_('foot'+S,S+'Foot',foot,t+A((-.062,-.090,-.070)),t+A((.062,.010,.180)),.0019,.00012)
skull(); jaw(); neck(); ribs(); lumbar('lumbar1','Spine1',[1.205,1.238]); lumbar('lumbar0','Spine',[1.105,1.139,1.172]); pelvis()
for s,S in((1,'Left'),(-1,'Right')): girdle(s,S); limbs(s,S)
import pickle; pickle.dump(OUT,open('/tmp/bones.pkl','wb'))
