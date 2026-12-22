"""Highest roof triangle over each return, using horizontal barycentric coordinates."""
import numpy as np
def cast(mesh,pts,area=.32):
    u,v,h=pts.T
    a,b,c=mesh.transpose(1,0,2)
    det=(b[:,0]-a[:,0])*(c[:,2]-a[:,2])-(b[:,2]-a[:,2])*(c[:,0]-a[:,0])
    mask=(np.abs(det)>area)&(a[:,1]>1)&(b[:,1]>1)&(c[:,1]>1)
    best=np.full(len(pts),-np.inf)
    for a,b,c in mesh[mask]:
        p,q=b-a,c-a
        d=p[0]*q[2]-p[2]*q[0]
        i=((u-a[0])*q[2]-(v-a[2])*q[0])/d
        j=((v-a[2])*p[0]-(u-a[0])*p[2])/d
        hit=(i>=0)&(j>=0)&(i+j<=1.00001)
        if hit.any():best[hit]=np.maximum(best[hit],a[1]+i[hit]*p[1]+j[hit]*q[1])
    return best
