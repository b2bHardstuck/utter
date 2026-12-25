# Seven throats. Takes the plain spoken lines (Kokoro, Apache-2.0) and gives each rival a body to speak with, then lays them on one strip per rival.
# Nothing is doubled, combed or distorted: every glottal pulse of the recording is cut out and laid down again where these vocal folds would have closed,
# as evenly or unevenly as they do it, through a throat of this length, pushed as hard as somebody pushes who shouts across a ruin. Then it breathes.
# usage: python3 voices.py <folder with lines.json and raw/> <game folder> [rival]
import numpy as np,json,sys,subprocess,os,pyworld as pw
from scipy.signal import butter,sosfilt,sosfiltfilt,resample_poly
D,G=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/';ONLY=int(sys.argv[3]) if len(sys.argv)>3 else None;SR=24000;L=json.load(open(D+'lines.json'))
fl=lambda x,t,f,o=2:sosfilt(butter(o,np.array(f)/(SR/2),t,output='sos'),x)
z=lambda x,t,f,o=2:sosfiltfilt(butter(o,np.array(f)/(SR/2),t,output='sos'),x)
shelf=lambda x,f,g:x+fl(x,'high',f,1)*(g-1)
#    tract: length of the throat (formants), f0: pitch, expr: how far the melody swings, jit/shim: unsteadiness of the folds, dip: every second closure weaker (gravel),
#    air: breath that escapes between the closures, push: effort, chest: how much of the body rings along
V=[dict(tract=.97,f0=.95,expr=1.28,jit=.007,shim=.05,dip=.00,air=.09,push=1.25,chest=1.05),
   dict(tract=.92,f0=.90,expr=.92,jit=.010,shim=.07,dip=.00,air=.26,push=.95,chest=1.15),
   dict(tract=1.02,f0=1.06,expr=1.42,jit=.008,shim=.06,dip=.00,air=.06,push=1.45,chest=.95),
   dict(tract=.94,f0=.88,expr=1.12,jit=.013,shim=.09,dip=.10,air=.30,push=1.0,chest=1.0),
   dict(tract=.86,f0=.76,expr=1.10,jit=.013,shim=.09,dip=.17,air=.14,push=1.0,chest=1.5),
   dict(tract=.86,f0=.80,expr=1.18,jit=.015,shim=.10,dip=.20,air=.10,push=1.3,chest=1.4),
   dict(tract=.99,f0=1.0,expr=1.32,jit=.007,shim=.05,dip=.03,air=.15,push=1.1,chest=1.05)]
def drift(n,rng,s):# unsteadiness has a memory: slow wander plus a little that is new each time
    a=np.cumsum(rng.standard_normal(n));k=max(3,min(n,25));a=a-np.convolve(np.pad(a,(k,k),'edge'),np.ones(2*k+1)/(2*k+1),'valid')[:n];a=a/(a.std()+1e-9);return s*(.6*a+.8*rng.standard_normal(n))
def closures(x,f0,fr=.005):# where the vocal folds of the recording closed
    lo=z(x,'low',900);t=0;M=[];n=len(x);F=lambda s:f0[min(len(f0)-1,int(s/SR/fr))];sg=-1 if -lo.min()>lo.max() else 1
    while t<n-1:
        f=F(t)
        if f<=0: t+=int(.0025*SR);continue
        T=SR/f
        if not M or t-M[-1]>1.8*T: a=int(t);b=int(min(n,t+1.1*T));m=a+int(np.argmax(sg*lo[a:b]))
        else:
            c=M[-1]+T;a=int(c-.22*T);b=int(min(n,c+.22*T))
            if b-a<4: break
            w=1-.35*np.abs(np.linspace(-1,1,b-a));m=a+int(np.argmax(sg*lo[a:b]*w+1e-9*w))
        if M and m<=M[-1]: t+=int(T/2);continue
        M.append(m);t=m+int(T*.5)
    return np.array(M,int)
def psola(x,v,rng,shout,ends):
    f0,tt=pw.harvest(x,SR,f0_floor=60,f0_ceil=520,frame_period=5);f0=pw.stonemask(x,f0,tt,SR);M=closures(x,f0);n=len(x);vo=f0>0;mean=np.exp(np.log(f0[vo]).mean());k=v['tract'];y=np.zeros(n+4000);wsum=np.zeros(n+4000)
    # what has no pitch stays as it is
    un=np.ones(n);
    for i,m in enumerate(M):
        T=SR/max(60,f0[min(len(f0)-1,int(m/SR/.005))]);a,b=int(max(0,m-T)),int(min(n,m+T));un[a:b]=0
    s=int(.004*SR);un=np.convolve(un,np.hanning(2*s+1)/np.hanning(2*s+1).sum(),'same');y[:n]+=x*un
    # runs of voice, each laid down again with the new timing
    if len(M)<3:return y[:n],f0,M
    runs=[];st=0
    for i in range(1,len(M)):
        if M[i]-M[i-1]>.022*SR: runs.append(M[st:i]);st=i
    runs.append(M[st:]);out=[];q=0
    for r in runs:
        if len(r)<3: 
            for m in r:
                T=int(SR/mean);a,b=max(0,m-T),min(n,m+T);w=np.hanning(b-a);y[a:b]+=x[a:b]*w*(1-un[a:b])
            continue
        N=int((r[-1]-r[0])/SR*mean*3)+20;J=drift(N,rng,v['jit']);S=drift(N,rng,v['shim']);t=float(r[0]);j=0;dur=r[-1]-r[0]
        while t<=r[-1]:
            i=int(np.argmin(np.abs(r-t)));m=r[i];T0=(r[min(i+1,len(r)-1)]-r[max(i-1,0)])/max(1,min(i+1,len(r)-1)-max(i-1,0));f=SR/T0;u=t/n
            g=mean*v['f0']*(f/mean)**v['expr']*(1+(.10*np.sin(np.pi*min(1,u*1.05))+.03 if shout else 0))*(1-.05*u)
            fry=np.clip((t-(r[-1]-.10*SR))/(.10*SR),0,1) if ends and r is runs[-1] and dur>.12*SR else 0
            g*=1-.30*fry;P=SR/g*(1+J[j%N]);dip=(j&1)*min(.7,v['dip']*(1+1.6*fry)+.35*fry);P*=1+(.10*dip if j&1 else -.10*dip)
            # a longer throat rings lower: the pulse itself is stretched
            W=int(T0);src=np.arange(-W,W+1);h=np.hanning(2*W+3)[1:-1];gr=np.interp(m+src,np.arange(n),x)*h;ln=int(W/k);tt_=np.arange(-ln,ln+1)*k;gr=np.interp(tt_,src,gr);w=(1+S[j%N])*(1-dip)*min(1.25,np.sqrt(P/T0)**.6)
            a=int(round(t))-ln;aa=max(0,a);bb=min(len(y),a+len(gr))
            if bb>aa:y[aa:bb]+=gr[aa-a:bb-a]*w
            out.append((t,P,f));t+=P;j+=1
    return y[:n],f0,out
def breathnoise(n,rng,env,k,lo=300):# air through an open mouth: turbulent, coloured by the resonances of a neutral vowel
    e=rng.standard_normal(n);y=np.zeros(n)
    for f,b,g in[(560,260,.55),(1480,420,1.),(2550,600,.75),(3700,900,.40),(5600,1800,.22)]:
        c=f*k;y+=fl(e,'band',[max(80,c-b/2),min(SR/2-200,c+b/2)],1)*g
    y=fl(y,'high',lo);return y/np.sqrt((y**2).mean()+1e-12)*env
def speak(x,i,key,rng):
    v=V[i];shout=key=='spells';x=x/np.abs(x).max()*.8;y,f0,P=psola(x,v,rng,shout,not shout);n=len(y)
    # air leaks in step with the folds, strongest just after they open
    e=np.sqrt(np.maximum(1e-9,np.convolve(y**2,np.hanning(481)/240,'same')));A=np.zeros(n)
    for t,Pd,_ in P:
        a=int(t);l=int(Pd);b=min(n,a+l);A[a:b]=np.maximum(A[a:b],.35+.65*np.sin(np.pi*np.linspace(0,1,l))[:b-a]**2)
    amt=v['air']*(.32 if shout else .58);air=breathnoise(n,rng,1,v['tract'],1400)*e*A*amt;y=y*(1-.25*amt)+air
    # effort: whoever pushes closes the folds faster, and the voice gets edge rather than just loudness; the chest rings along
    pu=v['push']*(1.22 if shout else 1);y=shelf(y,1900,pu**1.4);y=y+fl(y,'band',[95,240],1)*(v['chest']-1)*1.1;y=fl(y,'high',62)
    h=int(.05*SR);w=np.sqrt(np.convolve(y**2,np.ones(h)/h,'same'));lv=np.sqrt(np.mean(w[w>.18*w.max()]**2));y=y*(.18/lv)
    # breath before the words, and what is left of it after them
    dl=int((.20 if shout else .34)*SR) if key!='hurt' else int(.22*SR);u=np.linspace(0,1,dl);inh=breathnoise(dl,rng,np.sin(np.pi*u**.62)**1.6*u**.3,v['tract']*1.06,450)*(.008+.016*v['air']+(.007 if shout or key=='hurt' else 0));gap=int(.035*SR)
    el=int(.26*SR);ue=np.linspace(0,1,el);exh=breathnoise(el,rng,(1-ue)**2.2*np.minimum(1,ue*9),v['tract']*.94,260)*(.006+.016*v['air'])
    o=np.zeros(dl+gap+n+el);o[:dl]+=inh;f=min(120,n);y[:f]*=np.linspace(0,1,f);y[-400:]*=np.linspace(1,0,400);o[dl+gap:dl+gap+n]+=y;s=dl+gap+n-int(.05*SR);o[s:s+el]+=exh
    # peaks are rounded off the way air itself does it, only at the very top
    a=np.abs(o);T=.62;o=np.where(a>T,np.sign(o)*(T+(.93-T)*np.tanh((a-T)/(.93-T))),o);return o
if __name__=='__main__':
    os.makedirs(G+'public/assets/snd',exist_ok=True);out=json.load(open(G+'src/voices.json')) if ONLY is not None else []
    for i,r in enumerate(L):
        if ONLY is not None and i!=ONLY: continue
        T=[np.zeros(int(.02*SR)),np.sin(np.arange(int(.03*SR))*2*np.pi*1000/SR)*.5,np.zeros(int(.10*SR))];t=.15;J={};rng=np.random.default_rng(71+i)
        for k in ['hello','win','lose','hurt','back','spells']:
            for j,txt in enumerate(r[k]):
                x=np.fromfile(D+f'raw/{i}_{k}_{j}.f32',np.float32).astype(float);e=np.abs(x);q=np.nonzero(e>.012*e.max())[0];x=x[max(0,q[0]-240):q[-1]+900]
                y=speak(x,i,k,rng);J.setdefault(txt if k=='spells' else k,[]).append([round(t,3),round(len(y)/SR,3)]+([] if k=='spells' else [txt]));zz=np.zeros(int(.10*SR));T+=[y,zz];t+=(len(y)+len(zz))/SR
        a=np.concatenate(T);J['_on']=round(float(np.nonzero(np.abs(a)>.08)[0][0]/SR),4);f=G+f'public/assets/snd/voice_{i}.mp3'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','56k',f],input=a.astype(np.float32).tobytes(),check=True)
        if ONLY is None: out.append(J)
        else: out[i]=J
        print(r['n'],round(t,1),'s',os.path.getsize(f)//1024,'KB',flush=True)
    json.dump(out,open(G+'src/voices.json','w'),separators=(',',':'),ensure_ascii=False)
