import torch,numpy as np
s=torch.load('/home/claude/bench/adapter.pt');v=np.concatenate([s[k].numpy().ravel() for k in('a.weight','a.bias','c.weight','c.bias','d.weight','d.bias','b.weight','b.bias')]).astype(np.float16);v.tofile('/home/claude/bench/accent.bin');print(len(v),np.isfinite(v).all())
