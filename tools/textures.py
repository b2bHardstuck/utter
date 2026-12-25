import cv2,numpy as np,os
G='/home/claude/asset_src/git/'; P=G+'playcanvas_engine/examples/assets/textures/'; O='/home/claude/game/public/assets/tex/'; os.makedirs(O,exist_ok=True)
rd=lambda f:cv2.resize(cv2.imread(f)[...,:3],(1024,1024),interpolation=cv2.INTER_AREA).astype('f4')/255
def norm_from(h,k):
    dx=cv2.Sobel(np.pad(h,8,'wrap'),cv2.CV_32F,1,0,3)[8:-8,8:-8]*k; dy=cv2.Sobel(np.pad(h,8,'wrap'),cv2.CV_32F,0,1,3)[8:-8,8:-8]*k; n=np.stack([-dx,dy,np.ones_like(dx)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
def grade(a,mean,sat,con): # bgr linear-ish regrade toward target mean colour
    g=a.mean(-1,keepdims=True); m=g.mean(); a=g+(a-g)*sat; a=(a-a.mean((0,1)))*con+np.array(mean[::-1]); return np.clip(a,.015,1)
def flat(a,s=200):  # remove large-scale brightness so tiling does not read
    l=a.mean(-1); b=cv2.GaussianBlur(np.pad(l,256,'wrap'),(0,0),s/2)[256:-256,256:-256]; return a*(l.mean()/np.maximum(b,.02))[...,None]
def save(i,a,n,r):
    cv2.imwrite(O+f'a{i}.jpg',(np.clip(a,0,1)*255).astype('u1'),[1,88]); x=np.stack([r,n[...,1]*.5+.5,n[...,0]*.5+.5],-1); cv2.imwrite(O+f'n{i}.jpg',(np.clip(x,0,1)*255).astype('u1'),[1,90])
def nmap(f,flipy=False,k=1.):
    x=rd(f)*2-1; n=np.stack([x[...,2]*k,x[...,1]*k*(-1 if flipy else 1),np.maximum(x[...,0],.1)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
L=lambda a:a.mean(-1)
# 0 limestone  1 dark rock  2 mud  3 moss  4 timber  5 ice  6 sand  7 cracked crust
a=flat(rd(P+'terrain/rock_face_03_diff_1k.jpg')); save(0,grade(a,(.43,.42,.395),.30,1.12),nmap(P+'terrain/rock_face_03_nor_1k.jpg'),np.clip(.92-(L(a)-L(a).mean())*.5,.5,1))
a=flat(rd(P+'terrain/aerial_rocks_02_diff_1k.jpg'),300); save(1,grade(a,(.27,.265,.25),.38,1.0),nmap(P+'terrain/aerial_rocks_02_nor_1k.jpg'),np.clip(.88-(L(a)-L(a).mean())*.4,.5,1))
a=flat(rd(P+'terrain/dirt_aerial_02_diff_1k.jpg'),120); save(2,grade(a,(.20,.165,.125),.6,.7),nmap(P+'terrain/dirt_aerial_02_nor_1k.jpg'),np.full((1024,1024),.8,'f4'))
a=flat(rd(P+'terrain/aerial_grass_rock_diff_1k.jpg')); save(3,grade(a,(.17,.195,.085),.62,.9),nmap(P+'terrain/aerial_grass_rock_nor_1k.jpg'),np.full((1024,1024),.95,'f4'))
w=cv2.imread(G+'mrdoob_three.js/examples/textures/hardwood2_diffuse.jpg').astype('f4')/255; h_=w.shape[0]//8; pl=w[int(h_*1.08):int(h_*1.92),500:1400]; pl=cv2.resize(pl,(1024,512),interpolation=cv2.INTER_CUBIC); pl=np.vstack([pl,pl[::-1]]); m=np.linspace(0,1,128)[None,:,None]; pl[:,:128]=pl[:,:128]*m+pl[:,-128:][:,::-1]*(1-m)
a=flat(pl); save(4,grade(a,(.20,.135,.085),.7,1.3),norm_from(L(a),1.6),np.clip(.78-(L(a)-L(a).mean()),.4,1))
T=G+'mrdoob_three.js/examples/textures/ambientcg/Ice002_1K-JPG_'; a=rd(T+'Color.jpg'); save(5,grade(a,(.55,.70,.76),.8,1.1),nmap(T+'NormalGL.jpg'),L(rd(T+'Roughness.jpg'))*.6)
a=flat(rd(P+'ground092c/color.webp')); save(6,grade(a,(.52,.42,.29),.9,.8),nmap(P+'ground092c/normal.webp'),L(rd(P+'ground092c/roughness.webp')))
a=flat(rd(P+'rock_boulder_cracked_diff_1k.jpg')); g=cv2.GaussianBlur(L(a),(0,0),1.2); save(7,grade(a,(.30,.27,.24),.35,1.5),norm_from(g,2.2),np.clip(.9-(L(a)-L(a).mean())*.5,.4,1))
# water ripples + sky + flipbooks + blue noise
cv2.imwrite(O+'water.jpg',cv2.resize(cv2.imread(G+'mrdoob_three.js/examples/textures/waternormals.jpg'),(1024,1024)),[1,90])
h=cv2.imread(G+'BabylonJS_Assets/ibl/evening_road_01_puresky_1k.hdr',-1)
print('sun',np.unravel_index(np.argmax(cv2.GaussianBlur(h.mean(-1),(0,0),3)),h.shape[:2]))
rgbm=np.clip(h[...,::-1],0,24); M=np.clip(np.sqrt(rgbm.max(-1,keepdims=True)/24),1/255,1); M=np.ceil(M*255)/255; c=np.sqrt(rgbm/24)/M; cv2.imwrite(O+'sky.png',(np.concatenate([c[...,::-1],M],-1)*255).round().astype('u1')[:300])
for k in('fire','explosion','smoke'):
    im=cv2.imread(f'/home/claude/game/build/{k}.png',-1); cv2.imwrite(O+f'{k}.png',im); print(k,im.shape,im.max((0,1)))
# void-and-cluster style blue noise, 64x64 x 4 channels
def blue(n,seed):
    r=np.random.RandomState(seed); from numpy.fft import fft2,ifft2; f=np.fft.fftfreq(n); R=np.hypot(*np.meshgrid(f,f)); x=r.rand(n,n)
    for _ in range(60): x=np.real(ifft2(fft2(x)*np.clip(R*3.2,0,1)**1.3)); o=np.argsort(np.argsort(x.ravel())); x=(o.reshape(n,n)+.5)/(n*n)
    return x
cv2.imwrite(O+'blue.png',(np.stack([blue(128,i) for i in range(4)],-1)*255).astype('u1'))
