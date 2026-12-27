# teaches a small layer between the frozen ear and the frozen reader to undo accents
import onnx,numpy as np,torch,torch.nn as nn,torch.nn.functional as F,json,sys,random,math,time
from onnx import numpy_helper as nh
m=onnx.load('/home/claude/game/raw/models/ear/decoder.onnx');g=m.graph;I=[n for n in g.node if n.op_type=='If'][0];b=[a.g for a in I.attribute if a.name=='else_branch'][0];ini={i.name:nh.to_array(i) for i in g.initializer}
W={}
def dq(n): return torch.tensor((ini[n+'_quantized'].astype(np.float32)-np.float32(ini[n+'_zero_point']))*ini[n+'_scale'])
for n in b.node:
    if n.op_type=='MatMulInteger' and n.input[1].endswith('_quantized'): W[n.name.replace('/model/decoder/','').replace('/MatMul_quant','').replace('/','.')]=dq(n.input[1][:-10])
for k,v in ini.items():
    if k.startswith('model.decoder.') and v.dtype==np.float32 and v.ndim: W[k.replace('model.decoder.','').replace('_merged_0','')]=torch.tensor(v)
E=dq('model.decoder.embed_tokens.weight_merged_0');
def att(q,k,p,mask=None):
    B,T,_=q.shape;S=k.shape[1];h=lambda x,n:x.view(B,n,8,64).transpose(1,2)
    Q=h(q@W[p+'.q_proj']+W[p+'.q_proj.bias'],T);K=h(k@W[p+'.k_proj'],S);V=h(k@W[p+'.v_proj']+W[p+'.v_proj.bias'],S)
    return F.scaled_dot_product_attention(Q,K,V,attn_mask=mask).transpose(1,2).reshape(B,T,512)@W[p+'.out_proj']+W[p+'.out_proj.bias']
ln=lambda x,p:F.layer_norm(x,(512,),W[p+'.weight'],W[p+'.bias'])
def dec(ids,enc,em):
    B,T=ids.shape;x=E[ids]+W['embed_positions.weight'][:T];cm=torch.ones(T,T,dtype=torch.bool).tril()
    for l in range(6):
        p=f'layers.{l}.';y=ln(x,p+'self_attn_layer_norm');x=x+att(y,y,p+'self_attn',cm);x=x+att(ln(x,p+'encoder_attn_layer_norm'),enc,p+'encoder_attn',em[:,None,None,:]);y=ln(x,p+'final_layer_norm');x=x+F.gelu(y@W[p+'fc1']+W[p+'fc1.bias'])@W[p+'fc2']+W[p+'fc2.bias']
    return ln(x,'layer_norm')@E.T
class Ad(nn.Module):
    def __init__(s,r=128):
        super().__init__();s.a=nn.Conv1d(512,r,1);s.c=nn.Conv1d(r,r,5,padding=2,groups=r);s.d=nn.Conv1d(r,r,1);s.b=nn.Conv1d(r,512,1);nn.init.zeros_(s.b.weight);nn.init.zeros_(s.b.bias);nn.init.dirac_(s.c.weight,groups=r);nn.init.zeros_(s.c.bias)
    def forward(s,h): x=s.a(h.transpose(1,2));x=F.dropout(F.gelu(x),.1,s.training);x=F.gelu(s.d(s.c(x)))+x;return s.b(x).transpose(1,2)
if __name__=='__main__':
    torch.set_num_threads(2)
    D=[]
    for sh in(0,1,2,3):
        L=json.load(open(f'feat{sh}.json'));M=np.memmap(f'feat{sh}.bin',dtype=np.float16,mode='r').reshape(-1,512)
        for t,ac,v,p,n in L: D.append((t,ac,v,M,p,n))
    tk=json.load(open('tok.json'));  # text -> ids
    random.seed(5);txt=sorted({d[0] for d in D});random.shuffle(txt);hold=set(txt[:110]);TR=[d for d in D if d[0] not in hold];VA=[d for d in D if d[0] in hold];print(len(TR),len(VA),flush=True)
    PRE=tk['_pre'];EOT=50257
    def batch(B,aug):
        S=max(d[5] for d in B);S=S if S<=700 else 700;h=np.zeros((len(B),S,512),'f4');em=np.zeros((len(B),S),bool);ids=[]
        for i,d in enumerate(B):
            a=np.asarray(d[3][d[4]:d[4]+d[5]],'f4');h[i,:len(a)]=a;em[i,:len(a)]=True;ids.append(PRE+tk[d[0]]+[EOT])
        T=max(map(len,ids));X=np.full((len(B),T-1),EOT);Y=np.full((len(B),T-1),-100)
        for i,s in enumerate(ids): X[i,:len(s)-1]=s[:-1];Y[i,len(PRE)-1:len(s)-1]=s[len(PRE):]
        h=torch.tensor(h);
        if aug:
            h=h+torch.randn_like(h)*.03*h.std()
            for i in range(len(B)):
                if random.random()<.5: q=random.randrange(8,60);n=B[i][5];u=random.randrange(0,max(1,n-q));h[i,u:u+random.randrange(2,9)]=0
        return h,torch.tensor(em),torch.tensor(X),torch.tensor(Y)
    A=Ad();opt=torch.optim.AdamW(A.parameters(),lr=2e-3,weight_decay=.05);BS=12;EP=int(sys.argv[1]) if len(sys.argv)>1 else 14;tot=EP*math.ceil(len(TR)/BS);step=0;t0=time.time();best=9
    def ev():
        A.eval()
        r={}
        with torch.no_grad():
            for i in range(0,len(VA),BS):
                B=VA[i:i+BS];h,em,X,Y=batch(B,False);dl=A(h)
                for nm,k in(('0',0),('1',1.)):
                    l=F.cross_entropy(dec(X,h+k*dl,em).transpose(1,2),Y,ignore_index=-100,reduction='none');l=l.sum(1)/(Y>=0).sum(1)
                    for d,x in zip(B,l): r.setdefault((d[1],nm),[]).append(float(x))
        A.train(); return {f'{a}{b}':round(float(np.mean(v)),3) for (a,b),v in sorted(r.items())}
    print('start',ev(),flush=True)
    for ep in range(EP):
        random.shuffle(TR);tl=0;TR.sort(key=lambda d:d[5]//60+random.random()*3);bs=[TR[i:i+BS] for i in range(0,len(TR),BS)];random.shuffle(bs)
        for B in bs:
            for q in opt.param_groups: q['lr']=2e-3*min(1,step/40)*(.5+.5*math.cos(math.pi*step/tot))
            h,em,X,Y=batch(B,True);dl=A(h);o=dec(X,h+dl,em);ce=F.cross_entropy(o.transpose(1,2),Y,ignore_index=-100,label_smoothing=.05);reg=((dl**2).mean(-1)*em).sum()/em.sum()/(h**2).mean();loss=ce+.6*reg
            opt.zero_grad();loss.backward();nn.utils.clip_grad_norm_(A.parameters(),1.);opt.step();tl+=float(ce);step+=1
        e=ev();v=np.mean([x for k,x in e.items() if k.endswith('1')]);print(ep,round(tl/len(bs),3),round(float(reg),4),e,round(time.time()-t0),flush=True)
        if v<best: best=v;torch.save(A.state_dict(),'adapter.pt')
