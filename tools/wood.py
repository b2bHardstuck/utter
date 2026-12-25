# Weathered oak, made from how oak grows: a plain-sawn board is a slice through slightly crooked, slightly conical year rings, so the rings themselves draw the
# grain, the cathedral arches and the eyes around the knots. Tiles in both directions. Writes assets/tex/a4.jpg and n4.jpg. usage: python3 tools/wood.py
import numpy as np,cv2
N=1024;O=__file__.rsplit('/tools/',1)[0]+'/public/assets/tex/';rng=np.random.RandomState(7);t=np.arange(N,dtype='f4')/N;U,W=np.meshgrid(t,t)
def noise(fx,fy,seed):  # periodic, fx waves along the board, fy across
    r=np.random.RandomState(seed);g=r.rand(fy,fx).astype('f4');p=np.pad(g,2,'wrap');k=cv2.resize(p,(int(N*(fx+4)/fx),int(N*(fy+4)/fy)),interpolation=cv2.INTER_CUBIC);x0=int(round(N*2/fx));y0=int(round(N*2/fy));return k[y0:y0+N,x0:x0+N]-.5
def fb(fx,fy,seed,o=4):
    a=0;k=1;s=0
    for i in range(o): a=a+noise(fx*2**i,fy*2**i,seed+i*17)*k;s+=k;k*=.55
    return a/s
# four boards' worth of grain across the tile, each cut at its own distance from the heart
B=4;v=W*B;b=np.floor(v).astype(int);y=(v-b)-.5
H=np.zeros((N,N),'f4');tone=np.zeros((N,N),'f4')
for i in range(B):
    m=b==i;d=[.10,.34,.16,.46][i];c=[.12,-.30,-.06,.22][i]
    wob=fb(2,3,40+i,4)*.16+fb(5,6,90+i,3)*.045
    yy=y-c+wob;dd=d+.10*np.sin(2*np.pi*(U+[.1,.45,.7,.3][i]))+fb(3,4,130+i,3)*.11
    r=np.sqrt(yy**2+dd**2)
    for k in range([2,1,2,1][i]):   # knots: the rings bend around a branch
        kx,ky=[(.28,.15),(.71,-.2),(.52,.1),(.12,-.12),(.83,.22),(.4,-.1)][(i*2+k)%6];dx=((U-kx+.5)%1-.5)*3.6;dy=y-ky;q=np.sqrt(dx**2+(dy*1.35)**2);r=r+.105*np.exp(-(q/.15)**2)*(1+.3*fb(6,6,300+i,2))
    H[m]=(r*[27,22,25,20][i])[m];tone[m]=[.03,-.07,.09,-.02][i]
f=H-np.floor(H);ring=np.clip(np.where(f<.72,f/.72,1-(f-.72)/.28),0,1)**2.1          # slow light spring wood, then a hard dark line
fib=fb(5,190,500,3)*1.0+fb(9,420,620,2)*.8                                          # fibres, very long and very thin
pore=np.clip((noise(70,512,700)+.6*noise(130,512,720))-.34,0,1)*2.6*(.35+.65*(1-ring))  # open pores as short dark strokes
crk=fb(3,34,800,4);crk=np.clip(1-np.abs(crk)/.0085,0,1)*np.clip(noise(4,7,810)*4+.15,0,1)
grey=np.clip(.55+fb(3,5,900,4)*1.7,0,1)
h=.55-.20*ring+.17*fib-.30*pore-.75*crk
base=np.array([.235,.150,.088],'f4');late=np.array([.105,.060,.034],'f4');silver=np.array([.250,.225,.190],'f4')
c=base[None,None]*(1-ring[...,None]*.62)+late[None,None]*ring[...,None]*.62
c=c*(1-grey[...,None]*.48)+(silver*(1-.38*ring[...,None]))*grey[...,None]*.48
c=c*(1+.55*fib[...,None]+.35*fb(4,7,1000,4)[...,None]+tone[...,None]);c*=1-.55*np.clip(pore,0,1)[...,None];c=c*(1-.86*crk[...,None])
c=np.clip(c,.006,1);srgb=np.where(c<.0031308,c*12.92,1.055*c**(1/2.4)-.055)
g=cv2.GaussianBlur(np.pad(h,8,'wrap'),(0,0),.8);dx=cv2.Sobel(g,cv2.CV_32F,1,0,ksize=3)[8:-8,8:-8]*1.15;dy=cv2.Sobel(g,cv2.CV_32F,0,1,ksize=3)[8:-8,8:-8]*1.15
n=np.stack([-dx,dy,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);ro=np.clip(.80+.10*grey-.10*ring+.12*crk,.4,1)
cv2.imwrite(O+'a4.jpg',(np.clip(srgb[...,::-1],0,1)*255).astype('u1'),[1,90]);x=np.stack([ro,n[...,1]*.5+.5,n[...,0]*.5+.5],-1);cv2.imwrite(O+'n4.jpg',(np.clip(x,0,1)*255).astype('u1'),[1,91]);print(srgb.mean((0,1)),n[...,2].mean())
