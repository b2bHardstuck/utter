# Frost on glass. Ice grows from the rim inwards as feathers: a stem, side arms at sixty degrees, arms on the arms. The picture stores WHEN each point freezes (red)
# and how thick the crystal is there (green), so the game can let it creep in and melt away again. usage: python3 frost.py out.jpg
import cairocffi as C,numpy as np,sys,math,random
from scipy.ndimage import distance_transform_edt,gaussian_filter
from PIL import Image
W,H=1024,576;R=random.Random(11);seg=[]
def arm(x,y,a,L,w,t,d):
    n=max(2,int(L/R.uniform(6,10)));sp=L/n;cu=R.uniform(-.03,.03);side=R.random()<.5
    for i in range(n):
        u=i/n;x2=x+math.cos(a)*sp;y2=y+math.sin(a)*sp;ww=w*(1-u*.85);seg.append((t,x,y,x2,y2,ww,d));t+=sp*(1.0+.35*d)*R.uniform(.9,1.15);x,y=x2,y2;a+=cu+R.uniform(-.02,.02)
        if d<3 and i>0:
            for s in((1,-1) if d<2 else ((1,) if side else (-1,))):
                l=L*(.44 if d==0 else .36)*(1-u)**.8*R.uniform(.35,1.25)
                if l>5 and R.random()<(.92 if d<2 else .7): arm(x,y,a+s*math.radians(R.uniform(38,66)),l,w*.55,t,d+1)
        if x<-60 or x>W+60 or y<-60 or y>H+60: return
per=2*(W+H);k=0
while k<per:
    s=k
    if s<W: p=(s,0,math.pi/2)
    elif s<W+H: p=(W,s-W,math.pi)
    elif s<2*W+H: p=(2*W+H-s,H,-math.pi/2)
    else: p=(0,per-s,0)
    c=max(0,1-min(math.hypot(p[0]-a,p[1]-b) for a in(0,W) for b in(0,H))/330)
    arm(p[0],p[1],p[2]+R.uniform(-.75,.75),R.uniform(70,170)*(1+1.25*c)*(1.7 if R.random()<.16 else 1),R.uniform(4.2,7.5),R.uniform(0,70),0);k+=R.uniform(16,34)
print(len(seg));tm=max(s[0] for s in seg);seg.sort(key=lambda s:-s[0])
def layer(col,wm):
    S=C.ImageSurface(C.FORMAT_RGB24,W,H);c=C.Context(S);c.set_line_cap(C.LINE_CAP_ROUND)
    for t,x,y,x2,y2,w,d in seg: v=col(t,d);c.set_source_rgb(v,v,v);c.set_line_width(max(.7,w*wm));c.move_to(x,y);c.line_to(x2,y2);c.stroke()
    return np.frombuffer(S.get_data(),np.uint8).reshape(H,W,4)[...,0].astype(np.float32)/255
T=layer(lambda t,d:.03+.92*t/tm,1.25);hit=T>.01;D,ix=distance_transform_edt(~hit,return_indices=True);T=T[ix[0],ix[1]]+D*.012
Z=layer(lambda t,d:1-.15*d,.85);Z=np.maximum(gaussian_filter(Z,.6),gaussian_filter(Z,2.2)*.8);g=np.random.default_rng(3).random((H,W)).astype(np.float32);g=gaussian_filter(g,.8);g=(g-g.min())/(g.max()-g.min())
y,x=np.mgrid[0:H,0:W];e=np.minimum(np.minimum(x,W-1-x),np.minimum(y,H-1-y))/H;T=np.clip(T*.62+np.clip(e*2.0,0,1)*.40,0,1)
Image.fromarray((np.stack([gaussian_filter(T,.7),np.clip(Z,0,1),g],-1)*255).astype(np.uint8)).save(sys.argv[1],quality=90)
