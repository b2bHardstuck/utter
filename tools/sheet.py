import cv2,sys,numpy as np
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); I=[cv2.imread(f) for f in sys.argv[4:]]; I=[cv2.resize(i,(w,int(i.shape[0]*w/i.shape[1])),interpolation=cv2.INTER_AREA) for i in I]
while len(I)%c: I.append(np.zeros_like(I[0]))
cv2.imwrite(o,np.vstack([np.hstack(I[r:r+c]) for r in range(0,len(I),c)]),[1,88])
