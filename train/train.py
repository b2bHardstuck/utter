import json,re,random,math,time,sys,numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from safetensors.numpy import load_file
random.seed(5); np.random.seed(5); torch.manual_seed(5); torch.set_num_threads(2)
M='/home/claude/asset_src/npm/_yarflam_potion-base-8m/package/models/'
E=list(load_file(M+'model.safetensors').values())[0].astype('f4'); V=json.load(open(M+'tokenizer.json'))['model']['vocab']
keep=[(w,i) for w,i in V.items() if i<len(E) and re.fullmatch(r"(##)?[a-z0-9']+",w)]
X=E[[i for _,i in keep]]; mu=X.mean(0); U,S,Vt=np.linalg.svd((X-mu)[::2],full_matrices=False); D=128
print('kept',len(keep),'var',(S[:D]**2).sum()/(S**2).sum())
Z=(X-mu)@Vt[:D].T; nrm=np.linalg.norm(Z,axis=1,keepdims=True); Z=Z/np.maximum(nrm,1e-6)
sc=np.abs(Z).max(); Q=np.round(Z/sc*127).astype('i1'); Zq=Q.astype('f4')/127*sc; vocab={w:k for k,(w,_) in enumerate(keep)}
def wp(w):
    if w in vocab: return [vocab[w]]
    out=[];i=0
    while i<len(w):
        for j in range(len(w),i,-1):
            t=('##' if i else '')+w[i:j]
            if t in vocab: out.append(vocab[t]); i=j; break
        else: i+=1
    return out
cache={}
def wv(w):
    if w not in cache:
        t=wp(w); v=Zq[t].mean(0) if t else np.zeros(D,'f4'); n=np.linalg.norm(v); cache[w]=v/n if n>0 else v
    return cache[w]
EN=json.load(open('enums.json')); ix={k:{n:i for i,n in enumerate(v)} for k,v in EN.items()}
L={k:[] for k in 'EFOMC'}
def wl(s): 
    d={}
    for t in s.split(','):
        t=t.strip()
        if t: a,_,b=t.partition(':'); d[a]=float(b or 1)
    return d
for ln in open('lex.txt'):
    if ln[0]=='#' or not ln.strip(): continue
    p=(ln.rstrip('\n')+'||||||').split('|'); s={a.split('=')[0]:float(a.split('=')[1]) for a in p[6].split()} if p[6] and '=' in p[6] else {}
    e=dict(k=p[0],w=[x.strip() for x in p[1].split(',')],e=wl(p[2]),f=p[3].strip(),o=p[4].strip(),x=wl(p[5]),s=s,c=p[6].strip() if p[0]=='C' else (p[7].strip() if p[0]=='C' else ''))
    if p[0]=='C': e['c']=[q for q in p[2:] if q.strip()][0].strip(); e['e']={}; e['x']={}; e['f']='';e['s']={}
    for a in e['e']: assert a in ix['elem'],a
    for a in e['x']: assert a in ix['fx'],(a,ln)
    assert not e['f'] or e['f'] in ix['form'],ln; assert not e['o'] or e['o'] in ix['obj'],ln
    L[p[0]].append(e)
# neighbours for open-vocabulary generalisation
lexw={w for k in L for e in L[k] for w in e['w']}; whole=[w for w in vocab if not w.startswith('##') and len(w)>2 and w not in lexw]; WZ=np.stack([wv(w) for w in whole])
def nb(w,th=.58,k=5):
    s=WZ@wv(w); i=np.argsort(-s)[:k]; return [whole[j] for j in i if s[j]>th]
NB={w:nb(w) for w in lexw if ' ' not in w}; print('neighbours',sum(map(len,NB.values())),{w:NB.get(w) for w in('inferno','sword','wolf','tsunami','poison')})
R=random
def pick(k):
    e=R.choice(L[k]); w=R.choice(e['w'])
    if ' ' not in w and NB.get(w) and R.random()<.22: w=R.choice(NB[w])
    return w,e
def plural(w): return w if w.endswith('s') or ' ' in w else w+'s'
def combine(parts,head):
    y=dict(e={},f=None,o='none',x={},c='none',s={})
    explicit=[p for p in parts if p['k']=='E']
    for p in parts:
        m=1.0
        if p['k'] in 'FO' and explicit and p['e']: m=.35
        for a,b in p['e'].items(): y['e'][a]=max(y['e'].get(a,0),b*m)
        for a,b in p['x'].items(): y['x'][a]=max(y['x'].get(a,0),b)
        if p['c']: y['c']=p['c']
    for k in 'EOFM':   # later kinds override scalars
        for p in parts:
            if p['k']==k: y['s'].update(p['s'])
    ff=[p for p in parts if p['k']=='F' and p['f']]; oo=[p for p in parts if p['k']=='O']
    if ff: y['f']=ff[-1]['f'] if head!='of' else ff[0]['f']
    for p in ff: 
        if p['o']: y['o']=p['o']
    if oo: y['o']=oo[-1]['o'] or 'none'
    if not y['f']:
        c=[p['f'] for p in parts if p['f']]; y['f']=(oo[-1]['f'] if oo and oo[-1]['f'] else (c[-1] if c else 'bolt'))
    if not y['e']: y['e']={'arcane':1}
    m=max(y['e'].values()); y['e']={a:b/m for a,b in y['e'].items()}
    return y
FILL=['cast','i cast','summon','i summon','conjure','unleash','throw','hurl','shoot','launch','send','create','make','give me','i call upon','behold','release','drop','destroy him with','kill him with','hit him with','bury him under','spawn','bring forth','rise','drop','drop','strike him with','smash him with','i want','um','okay','now','let there be','please','']
TAIL=['','','','','','at him','at my enemy','now','from the sky','please','upon my foe','at the enemy','of doom','in his face','right now','to the ground','around me','on his head','on his head','to his head','over his head','on top of him','at his feet','for me','with my hands']
def sample():
    words=[];parts=[]
    def add(k):
        w,e=pick(k); words.append(w); parts.append(e); return e
    t=R.random(); head=''
    nm=R.choices([0,1,2],[.55,.35,.1])[0]; ne=R.choices([0,1,2,3],[.1,.5,.32,.08])[0]
    if t<.40:   # mods elems form
        for _ in range(nm): add(R.choice('MMC'))
        for _ in range(ne): add('E')
        if R.random()<.18: add('O')
        add('F')
    elif t<.58: # form of elem obj
        for _ in range(nm): add('M')
        if R.random()<.3: add('E')
        add('F'); words.append('of'); head='of'
        for _ in range(R.choice([1,1,2])): add('E')
        if R.random()<.45: add('O'); words[-1]=plural(words[-1])
    elif t<.66: # rain of swords
        add('F'); words.append('of'); head='of'
        if R.random()<.4: add(R.choice('MCE'))
        add('O'); words[-1]=plural(words[-1])
    elif t<.86: # mods elems obj
        for _ in range(nm): add(R.choice('MMC'))
        for _ in range(ne): add('E')
        add('O')
        if R.random()<.2: words[-1]=plural(words[-1])
    elif t<.93: # obj made of elem
        for _ in range(nm): add('M')
        add('O'); words+=R.choice([['made','of'],['of'],['that','is'],['covered','in'],['on']]); add('E')
    else:       # bare elements
        for _ in range(nm): add('M')
        for _ in range(max(1,ne)): add('E')
    if not parts: return sample()
    if R.random()<.15 and len(words)>2 and head!='of': 
        k=R.randrange(1,len(words)); words.insert(k,R.choice(['and','with','a','the']))
    fl=R.choice(FILL) if R.random()<.5 else ''; art=R.choice(['','a','an','the','my','some']) if fl or R.random()<.2 else ''
    s=' '.join(x for x in [fl,art,' '.join(words),R.choice(TAIL) if R.random()<.35 else ''] if x)
    return s,combine(parts,head)
MAXW=16; toks={}; 
def enc(s):
    ws=re.findall(r"[a-z0-9']+",s.lower())[:MAXW]; r=[]
    for w in ws:
        if w not in toks: toks[w]=len(toks)+1
        r.append(toks[w])
    return r+[0]*(MAXW-len(r))
NC={k:len(v) for k,v in EN.items()}
def lab(y):
    e=np.zeros(NC['elem'],'f4'); 
    for a,b in y['e'].items(): e[ix['elem'][a]]=b
    x=np.zeros(NC['fx'],'f4')
    for a,b in y['x'].items(): x[ix['fx'][a]]=b
    s=np.full(7,.5,'f4')
    for a,b in y['s'].items(): s[ix['scal'][a]]=b
    return e,ix['form'][y['f']],ix['obj'][y['o']],x,ix['color'][y['c']],s
class Net(nn.Module):
    def __init__(s,d=128,h=4,ff=256,L=3):
        super().__init__(); s.inp=nn.Linear(D,d); s.pos=nn.Parameter(torch.randn(MAXW+1,d)*.02); s.cls=nn.Parameter(torch.randn(d)*.02); s.h=h
        s.bl=nn.ModuleList([nn.ModuleDict(dict(n1=nn.LayerNorm(d),q=nn.Linear(d,3*d),o=nn.Linear(d,d),n2=nn.LayerNorm(d),a=nn.Linear(d,ff),b=nn.Linear(ff,d))) for _ in range(L)]); s.n=nn.LayerNorm(d); s.dp=nn.Dropout(.08)
        s.out=nn.Linear(d,sum(NC.values()))
    def forward(s,x,mask):
        B,T,_=x.shape; x=s.inp(x); x=torch.cat([s.cls.expand(B,1,-1),x],1)+s.pos[:T+1]; m=torch.cat([torch.ones(B,1,dtype=torch.bool),mask],1)[:,None,None]
        for b in s.bl:
            q,k,v=b['q'](b['n1'](x)).view(B,T+1,3,s.h,-1).permute(2,0,3,1,4); a=(q@k.transpose(-1,-2))/math.sqrt(q.shape[-1]); a=a.masked_fill(~m,-1e9).softmax(-1)
            x=x+s.dp(b['o']((a@v).transpose(1,2).reshape(B,T+1,-1))); x=x+s.dp(b['b'](F.relu(b['a'](b['n2'](x)))))
        return s.out(s.n(x[:,0]))
order=['elem','form','obj','fx','color','scal']; off={}; o=0
for k in order: off[k]=(o,o+NC[k]); o+=NC[k]
def split(o): return {k:o[...,a:b] for k,(a,b) in off.items()}
def table(): 
    T=np.zeros((len(toks)+1,D),'f4')
    for w,i in toks.items(): T[i]=wv(w)
    return torch.tensor(T)
TEST=open('test.txt').read().strip().split('\n')
def decode(net,s,T):
    i=torch.tensor([enc(s)]); 
    T=table(); r=split(net(T[i],i>0)[0]); e=r['elem'].sigmoid(); 
    es={EN['elem'][j]:round(float(e[j]),2) for j in e.argsort(descending=True)[:4] if e[j]>.25}
    return es,EN['form'][int(r['form'].argmax())],EN['obj'][int(r['obj'].argmax())],[EN['fx'][j] for j in range(NC['fx']) if r['fx'][j]>0],EN['color'][int(r['color'].argmax())],dict(zip(EN['scal'],[round(float(v),2) for v in r['scal'].sigmoid()]))
def evaluate(net,verbose=False):
    net.eval(); ok=[0,0,0];n=0
    with torch.no_grad():
        for ln in TEST:
            s,el,fo,ob=[a.strip() for a in ln.split('|')]; e,f,o,x,c,sc_=decode(net,s,None); a=set(el.split(',')); A=[set(a_.split('/')) for a_ in el.split(',')]
            k1=all(any(q in e for q in alt) for alt in A); k2=f in fo.split('/'); k3=o in ob.split('/'); ok[0]+=k1; ok[1]+=k2; ok[2]+=k3; n+=1
            if verbose and not(k1 and k2 and k3): print(f'  {s!r}: {e} {f} {o} {x} {c}  want {el}|{fo}|{ob}')
    net.train(); return [round(v/n,3) for v in ok]
if __name__=='__main__':
    t0=time.time(); N=int(sys.argv[1]); S=[sample() for _ in range(N)]; print(S[:6],time.time()-t0)
    I=torch.tensor([enc(s) for s,_ in S],dtype=torch.long); Y=[lab(y) for _,y in S]; Ye=torch.tensor(np.stack([y[0] for y in Y])); Yf=torch.tensor([y[1] for y in Y]); Yo=torch.tensor([y[2] for y in Y]); Yx=torch.tensor(np.stack([y[3] for y in Y])); Yc=torch.tensor([y[4] for y in Y]); Ys=torch.tensor(np.stack([y[5] for y in Y])); T=table()
    net=Net(); print('params',sum(p.numel() for p in net.parameters()),'words',len(toks)); EP=int(sys.argv[2]); B=256; steps=EP*(N//B); opt=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=.01); sch=torch.optim.lr_scheduler.OneCycleLR(opt,2.5e-3,total_steps=steps+1,pct_start=.1); st=0; t0=time.time()
    pw=torch.full((NC['elem'],),2.5); px=torch.full((NC['fx'],),1.5)
    for ep in range(EP):
        P=torch.randperm(N)
        for b in range(0,N-B+1,B):
            j=P[b:b+B]; i=I[j]; x=T[i]; x=F.normalize(x+torch.randn_like(x)*.045,dim=-1)*(i>0)[...,None]
            r=split(net(x,i>0))
            l=F.binary_cross_entropy_with_logits(r['elem'],Ye[j],pos_weight=pw)*6+F.cross_entropy(r['form'],Yf[j])+F.cross_entropy(r['obj'],Yo[j])*.8+F.binary_cross_entropy_with_logits(r['fx'],Yx[j],pos_weight=px)*4+F.cross_entropy(r['color'],Yc[j])*.6+F.mse_loss(r['scal'].sigmoid(),Ys[j])*8
            opt.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(net.parameters(),1.); opt.step(); sch.step(); st+=1
            if st%300==0: print(st,steps,round(float(l),3),evaluate(net),round(time.time()-t0),flush=True)
    print('final',evaluate(net,True)); torch.save(net.state_dict(),'net.pt')
    # export: int8 vocab vectors + f16 network
    out='/home/claude/game/raw/'; words='\n'.join(w for w,_ in keep); open(out+'vocab.txt','w').write(words); Q.tofile(out+'vectors.bin')
    man=[];buf=b''
    for k,v in net.state_dict().items(): a=v.numpy().astype('f2'); man.append([k,list(a.shape),len(buf)//2]); buf+=a.tobytes()
    open(out+'spellnet.bin','wb').write(buf); json.dump(dict(scale=float(sc),dim=D,maxw=MAXW,heads=4,layers=3,enums=EN,order=order,tensors=man),open(out+'spellnet.json','w'),separators=(',',':'))
