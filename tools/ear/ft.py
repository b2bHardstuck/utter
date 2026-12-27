# fine-tunes the ear itself (low-rank changes to every matrix of the encoder) together with the accent layer, on spoken spells
import sys,os,json,math,random,time,numpy as np,torch,torch.nn as nn,torch.nn.functional as F,onnx,re
from onnx import numpy_helper as nh
sys.argv=[sys.argv[0]]+sys.argv[1:]
import adapt as AD
SRC='/home/claude/game/raw/models/ear/encoder.onnx'
def load():
    m=onnx.load(SRC);ini={i.name:nh.to_array(i) for i in m.graph.initializer};W={};Q={}
    dq=lambda n:torch.tensor((ini[n+'_quantized'].astype('f4')-np.float32(ini[n+'_zero_point']))*ini[n+'_scale'])
    for n in m.graph.node:
        if n.op_type in('MatMulInteger','ConvInteger') and n.input[1].endswith('_quantized'):
            k=n.name.strip('/').replace('/MatMul_quant','').replace('/Conv_quant','').replace('/','.');b=n.input[1][:-10];W[k]=dq(b);Q[k]=b
    for k,v in ini.items():
        if v.dtype==np.float32 and v.ndim and not k.endswith('_scale'):W[k]=torch.tensor(v)
    return m,W,Q
class Enc(nn.Module):
    def __init__(s,r=24):
        super().__init__();_,s.W,s.Q=load();s.A=nn.ParameterDict();s.B=nn.ParameterDict();s.P=nn.ParameterDict()
        for k in s.Q:
            if k.startswith('layers'):
                a,b=s.W[k].shape;q=k.replace('.','_');s.A[q]=nn.Parameter(torch.randn(a,r)*.01);s.B[q]=nn.Parameter(torch.zeros(r,b))
        for k,v in s.W.items():
            if v.ndim==1 and k.startswith('layer'):s.P[k.replace('.','_')]=nn.Parameter(v.clone())
    def m(s,x,k):q=k.replace('.','_');b=k+'.bias';y=x@s.W[k]+(F.dropout(x,.05,s.training)@s.A[q])@s.B[q];return y+s.P[b.replace('.','_')] if b in s.W else y
    def ln(s,x,p):q=p.replace('.','_');return F.layer_norm(x,(512,),s.P[q+'_weight'],s.P[q+'_bias'])
    def forward(s,mel,mask=None):
        x=F.gelu(F.conv1d(mel,s.W['conv1'],s.W['conv1.bias'],padding=1));x=F.gelu(F.conv1d(x,s.W['conv2'],s.W['conv2.bias'],stride=2,padding=1)).transpose(1,2);T=x.shape[1];x=x+s.W['embed_positions.weight'][:T];Bn=x.shape[0];h=lambda z:z.view(Bn,T,8,64).transpose(1,2)
        for l in range(6):
            p=f'layers.{l}.';y=s.ln(x,p+'self_attn_layer_norm');a=F.scaled_dot_product_attention(h(s.m(y,p+'self_attn.q_proj')),h(s.m(y,p+'self_attn.k_proj')),h(s.m(y,p+'self_attn.v_proj'))).transpose(1,2).reshape(Bn,T,512);x=x+s.m(a,p+'self_attn.out_proj');y=s.ln(x,p+'final_layer_norm');x=x+s.m(F.gelu(s.m(y,p+'fc1')),p+'fc2')
        return s.ln(x,'layer_norm')
def data(prefix,n=2):
    D=[]
    for sh in range(n):
        f=f'{prefix}{sh}'
        if not os.path.exists(f+'.json'):continue
        M=np.memmap(f+'.bin',dtype=np.float16,mode='r')
        for t,ac,v,p,C,k in json.load(open(f+'.json')):D.append((t,ac,v,M,p,C,k))
    return D
def batch(B,tk,aug):
    C=max(d[5] for d in B);mel=np.full((len(B),80,C*2),-1.,'f4');em=np.zeros((len(B),C),bool);PRE=tk['_pre'];ids=[]
    for i,d in enumerate(B):
        a=np.asarray(d[3][d[4]:d[4]+d[5]*160],'f4').reshape(80,-1);lo=a.min();mel[i]=lo;mel[i,:,:a.shape[1]]=a;em[i,:d[6]]=True;ids.append(PRE+tk[d[0]]+[50257])
        if aug:
            for _ in range(2):
                f=random.randrange(0,14);q=random.randrange(0,80-f);mel[i,q:q+f]=lo
            for _ in range(2):
                w=random.randrange(0,14);q=random.randrange(0,max(1,d[6]*2-w));mel[i,:,q:q+w]=lo
            mel[i]+=random.uniform(-.12,.12)
    T=max(map(len,ids));X=np.full((len(B),T-1),50257);Y=np.full((len(B),T-1),-100)
    for i,s in enumerate(ids):X[i,:len(s)-1]=s[:-1];Y[i,len(PRE)-1:len(s)-1]=s[len(PRE):]
    return torch.tensor(mel),torch.tensor(em),torch.tensor(X),torch.tensor(Y)
def run(E,A,b):
    mel,em,X,Y=b;S=int(em.sum(1).max())+4;h=E(mel)[:,:S];em=em[:,:S]
    if A is not None:h=h+A(h)
    return AD.dec(X,h,em),Y,h
if __name__=='__main__':
    torch.set_num_threads(2);EP=float(sys.argv[1]);LR=float(sys.argv[2]) if len(sys.argv)>2 else 4e-4;tk=json.load(open('tok3.json'));TR=[d for d in data('mel') if d[0] in tk];VA=[d for d in data('/tmp/tt',1) if d[0] in tk];print('train',len(TR),'val',len(VA),flush=True)
    E=Enc();A=AD.Ad();A.load_state_dict(torch.load('adapter.pt'));BS=8;random.seed(3)
    def ev():
        E.eval();A.eval();o=[]
        with torch.no_grad():
            for i in range(0,len(VA),BS):
                l,Y,_=run(E,A,batch(VA[i:i+BS],tk,False));c=F.cross_entropy(l.transpose(1,2),Y,ignore_index=-100,reduction='none');o+=(c.sum(1)/(Y>=0).sum(1)).tolist()
        E.train();A.train();return round(float(np.mean(o)),3)
    print('start',ev(),flush=True);P=[{'params':list(E.A.values())+list(E.B.values()),'lr':LR,'k':1,'weight_decay':.02},{'params':list(E.P.values()),'k':.1,'weight_decay':0.},{'params':A.parameters(),'k':.7,'weight_decay':.02}];
    for g in P:g['lr']=LR
    O=torch.optim.AdamW(P);n=math.ceil(len(TR)/BS);tot=int(EP*n);step=0;t0=time.time();best=ev();ls=0
    while step<tot:
        random.shuffle(TR);TR.sort(key=lambda d:d[5]//40+random.random()*2);bs=[TR[i:i+BS] for i in range(0,len(TR),BS)];random.shuffle(bs)
        for B in bs:
            f=min(1,step/50)*(.5+.5*math.cos(math.pi*step/tot))
            for g in O.param_groups:g['lr']=LR*g['k']*f
            l,Y,_=run(E,A,batch(B,tk,True));L=F.cross_entropy(l.transpose(1,2),Y,ignore_index=-100,label_smoothing=.05);O.zero_grad();L.backward();nn.utils.clip_grad_norm_([p for g in P for p in g['params']],1.);O.step();ls+=float(L);step+=1
            if step%60==0 or step>=tot:
                v=ev();print(step,tot,round(ls/60,3),v,round(time.time()-t0),flush=True);ls=0
                if v<best:best=v;torch.save({'E':{k:p.detach() for k,p in E.state_dict().items()},'A':A.state_dict()},'ft.pt')
            if step>=tot:break
