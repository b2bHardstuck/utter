# Fine cloud structure for the 1K evening sky: the photo's own high band, reused one and two octaves down and scaled by local contrast.
import cv2,numpy as np
s=cv2.imread('public/assets/tex/sky.png',-1).astype(np.float32)/255
c=(s[...,:3]*s[...,3:])**2*24; L=np.log(c@np.float32([.0722,.7152,.2126])+1e-3)[:256]
H,W=L.shape; K=4
wrap=lambda a,p:np.concatenate([a[:,-p:],a,a[:,:p]],1)
def blur(a,sg):
    p=int(sg*4)+2; p=min(p,a.shape[1]-1); return cv2.GaussianBlur(wrap(a,p),(0,0),sg,borderType=cv2.BORDER_REFLECT)[:,p:-p]
hp=L-blur(L,7); sd=np.sqrt(blur(hp*hp,9))+1e-3; tx=np.clip(hp/sd,-3,3)          # unit-variance cloud texture
band=np.sqrt(blur((L-blur(L,3))**2,7))                                        # how much detail belongs here
rows=slice(24,216); T=tx[rows]; T=T[:, :]                                     # skip zenith squeeze and horizon haze
def lay(scale,seed):                                                           # tile the texture at 4K, feature size / scale
    h,w=H*K,W*K; t=cv2.resize(T,None,fx=K/scale,fy=K/scale,interpolation=cv2.INTER_CUBIC); th,tw=t.shape; out=np.zeros((h,w),np.float32); wt=np.zeros((h,w),np.float32); r=np.random.default_rng(seed)
    n=th*3//4; yy=np.minimum(np.arange(th)+1,np.arange(th)[::-1]+1)/(th/3.); wy=np.clip(yy,0,1)**2*(3-2*np.clip(yy,0,1))
    pw=min(tw,th*2); xx=np.minimum(np.arange(pw)+1,np.arange(pw)[::-1]+1)/(pw/3.); wx=np.clip(xx,0,1)**2*(3-2*np.clip(xx,0,1)); win=(wy[:,None]*wx[None]).astype(np.float32)
    for y in range(-th//2,h,n//2):
        for x in range(0,w,pw//3):
            sx=r.integers(0,tw); p=np.take(t,np.arange(sx,sx+pw)%tw,1); p=p[::-1] if r.random()<.5 else p; p=p[:,::-1] if r.random()<.5 else p
            y0,y1=max(0,y),min(h,y+th); xs=(np.arange(x,x+pw))%w; out[y0:y1][:,xs]; out[np.ix_(range(y0,y1),xs)]+=(p*win)[y0-y:y1-y]; wt[np.ix_(range(y0,y1),xs)]+=(win**2)[y0-y:y1-y]
    return out/np.sqrt(np.maximum(wt,1e-3))
B=cv2.resize(band,(W*K,H*K),interpolation=cv2.INTER_CUBIC); B=np.clip(B,0,None)
D=(lay(3.2,1)*.62+lay(7,2)*.36+lay(14,3)*.18)*np.clip(B*1.25+.012,0,.30)
fade=np.clip((np.arange(H*K)/(H*K)-.02)/.10,0,1)[:,None]; D=D*fade
o=np.clip(D/1.2+.5,0,1)*255; cv2.imwrite('public/assets/tex/skyd.jpg',o.astype(np.uint8),[1,86]); print(o.shape,o.std())
up=cv2.resize(c[:256],(W*K,H*K),interpolation=cv2.INTER_CUBIC)*np.exp(D)[...,None]; t=np.clip(up/ up.mean()/3,0,1)**.45*255; a=cv2.resize(c[:256],(W*K,H*K),interpolation=cv2.INTER_LINEAR);a=np.clip(a/a.mean()/3,0,1)**.45*255
cv2.imwrite('/tmp/k.jpg',np.vstack([a[300:760,600:1900],t[300:760,600:1900]]))
