# Loose flakes left over by remeshing hover beside a model. This empties their triangles in raw/*.bin (run after the Blender exports, before pack.mjs).
import json,re,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
for f in('env','objects','parts','masonry'):
    J=json.load(open(f'raw/{f}.json'));B=bytearray(open(f'raw/{f}.bin','rb').read());tot=0
    for k,e in J.items():
        if k[0]=='_' or not isinstance(e,dict) or 'lods' not in e or re.match('grass|reed|fern|coals|arrow',k): continue
        for L in e['lods']:
            a=np.frombuffer(bytes(B[L['v']:L['v']+L['nv']*12]),'<i2').reshape(-1,6)[:,:3];ty='<u2' if L['w']==2 else '<u4';I=np.frombuffer(bytes(B[L['i']:L['i']+L['ni']*L['w']]),ty).reshape(-1,3).copy()
            u,inv=np.unique(a,axis=0,return_inverse=True);T=inv.ravel()[I.astype(int)];m=len(u);nc,lab=connected_components(coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),(m,m)))
            if nc<2: continue
            cnt=np.bincount(lab[T[:,0]],minlength=nc);q=u*(L['e']/32767);tr=cKDTree(q[lab==cnt.argmax()]);lim=40 if k=='tree' else 6
            for c in range(nc):
                if 0<cnt[c]<=lim and c!=cnt.argmax() and tr.query(q[lab==c])[0].min()>(.003 if k=='tree' else .008): s=lab[T[:,0]]==c;I[s]=0;tot+=int(s.sum())
            B[L['i']:L['i']+L['ni']*L['w']]=I.astype(ty).tobytes()
    open(f'raw/{f}.bin','wb').write(bytes(B));print(f,'loose triangles removed',tot)
