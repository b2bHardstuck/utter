# Seven throats. Takes the plain spoken lines (Kokoro, Apache-2.0) and gives each rival a voice of their own, then lays them on one strip per rival.
# usage: python3 voices.py <folder with lines.json and raw/> <game folder>
import numpy as np,json,sys,subprocess,os
from scipy.signal import butter,sosfilt,resample_poly
D,G=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/';SR=24000;L=json.load(open(D+'lines.json'));out=[]
fl=lambda x,t,f,o=2:sosfilt(butter(o,np.array(f)/(SR/2),t,output='sos'),x)
def pitch(x,r): return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def mix(a,b,g,d=0):
    n=max(len(a),len(b)+d);y=np.zeros(n);y[:len(a)]+=a;y[d:d+len(b)]+=b*g;return y
def shelf(x,f,g): return x+fl(x,'high',f)*(g-1)
def comb(x,ms,g):
    d=int(ms*SR/1000);y=np.concatenate([x,np.zeros(d*5)]);
    for k in range(1,5): y[d*k:d*k+len(x)]+=x*g**k*(-1)**k
    return y
sat=lambda x,g:np.tanh(x*g)/np.tanh(g)
V=[lambda x:sat(shelf(pitch(x,.96),3200,1.25),1.6),
   lambda x:mix(fl(pitch(x,.90),'low',7000),pitch(x,.895),.35,int(.021*SR)),
   lambda x:shelf(sat(pitch(x,1.02),1.3),2800,1.5),
   lambda x:mix(shelf(pitch(x,.93),2500,1.4),fl(pitch(x,.80),'low',2600),.45,int(.019*SR)),
   lambda x:comb(mix(mix(pitch(x,.80),pitch(x,.62),.50,int(.012*SR)),fl(pitch(x,.98),'high',1800),.16,int(.034*SR)),7.3,.28),
   lambda x:sat(mix(pitch(x,.84),fl(pitch(x,.60),'low',500),.35),2.4),
   lambda x:mix(pitch(x,1.0),pitch(x,1.006),.5,int(.014*SR))]
os.makedirs(G+'public/assets/snd',exist_ok=True)
for i,r in enumerate(L):
    T=[np.zeros(int(.05*SR))];t=.05;J={}
    for k in ['hello','win','lose','hurt','back','spells']:
        for j,txt in enumerate(r[k]):
            x=np.fromfile(D+f'raw/{i}_{k}_{j}.f32',np.float32).astype(float);e=np.abs(x);q=np.nonzero(e>.012*e.max())[0];x=x[max(0,q[0]-240):q[-1]+900]
            y=V[i](x/e.max()*.8);y=fl(y,'high',70);h=int(.05*SR);w=np.sqrt(np.convolve(y**2,np.ones(h)/h,'same'));lv=np.sqrt(np.mean(w[w>.18*w.max()]**2));y=np.tanh(y*(.17/lv)*1.15);y[-300:]*=np.linspace(1,0,300);y[:60]*=np.linspace(0,1,60)
            J.setdefault(txt if k=='spells' else k,[]).append([round(t,3),round(len(y)/SR,3)]+([] if k=='spells' else [txt]));z=np.zeros(int(.14*SR));T+=[y,z];t+=(len(y)+len(z))/SR
    a=np.concatenate(T);J['_on']=round(float(np.nonzero(np.abs(a)>.08)[0][0]/SR),4);f=G+f'public/assets/snd/voice_{i}.mp3'
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','48k',f],input=a.astype(np.float32).tobytes(),check=True);out.append(J);print(r['n'],round(t,1),'s',os.path.getsize(f)//1024,'KB')
json.dump(out,open(G+'src/voices.json','w'),separators=(',',':'),ensure_ascii=False)
