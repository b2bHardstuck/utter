# Two more surfaces: coarse wool in a 2/2 twill, and worn leather. Height first, then colour, normal and roughness from it. Both tile.
import numpy as np;from PIL import Image;from scipy.ndimage import gaussian_filter as G
N=1024;R=np.random.default_rng(4);y,x=np.mgrid[0:N,0:N]/N
def noise(f,s=0):
    r=np.random.default_rng(s).standard_normal((N,N));k=np.fft.fftfreq(N)*N;q=np.hypot(*np.meshgrid(k,k));F=np.fft.fft2(r)*np.exp(-((q-f)/(f*.5+.5))**2);o=np.real(np.fft.ifft2(F));return o/o.std()
def out(i,h,al,ro,st):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*st;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*st;l=np.sqrt(gx*gx+gy*gy+1);n=np.stack([-gx/l*.5+.5,-gy/l*.5+.5,ro],-1)
    Image.fromarray((np.clip(al,0,1)*255).astype('u1')).save(f'public/assets/tex/a{i}.jpg',quality=90);Image.fromarray((np.clip(n,0,1)*255).astype('u1')).save(f'public/assets/tex/n{i}.jpg',quality=92)
T=48;wx=x*T+.10*noise(5,1)*.35;wy=y*T+.10*noise(5,2)*.35;ix=np.floor(wx).astype(int)%T;iy=np.floor(wy).astype(int)%T;fx=wx%1-.5;fy=wy%1-.5
up=((ix+iy)%4<2)   # warp on top
tw=lambda i,s:np.random.default_rng(s).uniform(-1,1,T)[i]
wid=.46+.05*tw(ix,3);wif=.46+.05*tw(iy,4)
A=np.sqrt(np.clip(1-(fx/wid)**2,0,1));B=np.sqrt(np.clip(1-(fy/wif)**2,0,1))
ph=lambda f:np.cos(np.pi*f)**.5
wa=A*(.72+.28*np.cos(np.pi*np.clip(fy,-.5,.5)));we=B*(.72+.28*np.cos(np.pi*np.clip(fx,-.5,.5)))
h=np.where(up,np.maximum(wa,we*.42),np.maximum(we,wa*.42))
# yarn: twisted fibres run along each thread
fib=np.where(up,np.sin((fx*3.2+wy*2.2)*2*np.pi+tw(ix,7)*9),np.sin((fy*3.2+wx*2.2)*2*np.pi+tw(iy,8)*9))
h=h+.10*fib+.05*noise(190,5)+.07*noise(22,6);h=G(h,.8,mode='wrap')
l=.40+.24*(h-h.mean())/h.std()*.5+.05*np.where(up,tw(ix,9),tw(iy,10))+.035*noise(6,11)+.03*noise(120,12)
fz=(noise(260,13)>2.1)*.12
out(8,h,np.stack([l+fz,l+fz*.95,l*.985+fz*.9],-1),np.clip(.86+.05*noise(30,14),.6,1),2.6)
# leather: pebbled grain, creases, scuffs, pores
P=R.random((1500,2));d1=np.full((N,N),9.);d2=np.full((N,N),9.)
from scipy.spatial import cKDTree
Q=np.concatenate([P+[a,b] for a in(-1,0,1) for b in(-1,0,1)]);dd,_=cKDTree(Q).query(np.stack([x.ravel(),y.ravel()],1),k=2);d1=dd[:,0].reshape(N,N);d2=dd[:,1].reshape(N,N)
g=np.clip((d2-d1)*46,0,1)**.55;cr=np.abs(noise(9,21));cr=np.clip(1-cr*9,0,1);cr2=np.clip(1-np.abs(noise(24,22))*7,0,1)
hl=.55*g+.10*noise(60,23)*.4-.75*G(cr,1.4,mode='wrap')-.35*G(cr2,1,mode='wrap')+.10*noise(4,24);hl=G(hl,.7,mode='wrap')
sc=np.clip(noise(7,25)*.5+noise(40,26)*.35-.55,0,1);b=.33+.10*(hl-hl.mean())/hl.std()+.05*noise(3,27)+.22*sc
out(9,hl,np.stack([b*1.05,b*.86,b*.70],-1),np.clip(.58-.12*g+.22*sc+.18*cr,.2,1),3.2)
