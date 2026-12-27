# merges what was learnt into the encoder, quantised as before, and writes the accent layer
import sys;out=sys.argv[1] if len(sys.argv)>1 else '/tmp/x/enc_ft.onnx';sys.argv=['x','1']
import torch,numpy as np,onnx,ft
from onnx import numpy_helper as nh
s=torch.load('ft.pt');m,W,Q=ft.load();ini={i.name:i for i in m.graph.initializer};E=s['E']
def put(n,a):
    t=nh.from_array(a,n);ini[n].CopyFrom(t)
for k,b in Q.items():
    if not k.startswith('layers'):continue
    q=k.replace('.','_');w=(W[k]+E['A.'+q]@E['B.'+q]).numpy().astype('f4');lo=min(0.,float(w.min()));hi=max(0.,float(w.max()));sc=np.float32((hi-lo)/255);zp=int(np.clip(round(-lo/sc),0,255));u=np.clip(np.round(w/sc)+zp,0,255).astype(np.uint8);put(b+'_quantized',u);put(b+'_scale',np.array(sc,'f4').reshape(nh.to_array(ini[b+'_scale']).shape));put(b+'_zero_point',np.array(zp,np.uint8).reshape(nh.to_array(ini[b+'_zero_point']).shape))
for k,v in W.items():
    q='P.'+k.replace('.','_')
    if q in E:put(k,E[q].numpy().astype('f4'))
onnx.save(m,out);A=s['A'];v=np.concatenate([A[k].numpy().ravel() for k in('a.weight','a.bias','c.weight','c.bias','d.weight','d.bias','b.weight','b.bias')]).astype(np.float16);v.tofile('/tmp/x/accent_ft.bin');print(len(v))
