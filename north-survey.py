"""Extract anonymous relief inside the North Cemetery fence from USGS 3DEP.
Run after roof-points.py woodland. No names, plot data or photos are used."""
from pathlib import Path
from collections import defaultdict, Counter
import json
import numpy as np

def groups(points, radius):
    seen = defaultdict(list)
    parents = list(range(len(points)))
    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i
    for i,(x,y,h) in enumerate(points):
        a,b = int(x//radius),int(y//radius)
        for j in range(a-1,a+2):
            for k in range(b-1,b+2):
                for q in seen[j,k]:
                    u,v,_ = points[q]
                    if (x-u)**2+(y-v)**2<radius**2:
                        parents[root(q)] = root(i)
        seen[a,b].append(i)
    out = defaultdict(list)
    for i,p in enumerate(points):
        out[root(i)].append(p)
    return list(out.values())

cloud=np.load(next(Path('.cache/roof-scan').glob('USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018/woodland.npy')),mmap_mode='r')
x,z=cloud[:,:2].T
cloud=cloud[(x>49)&(x<256)&(z>-2150)&(z<-1963)]
x,z,h,kind,last=cloud.T
# Locally normalize first returns using inverse distance weighted ground returns.
i,j=(x-45).astype(int),(z+2160).astype(int)
g=kind==2
weights=np.zeros((220,220))
sums=np.zeros_like(weights)
np.add.at(weights,(i[g],j[g]),1)
np.add.at(sums,(i[g],j[g]),h[g])
m=kind==1
base=np.zeros(m.sum())
n=np.zeros_like(base)
for du in range(-2,3):
    for dv in range(-2,3):
        u,v=i[m]+du,j[m]+dv
        w=1/(.23+(u+45.5-x[m])**2+(v-2159.5-z[m])**2)**1.6
        base+=sums[u,v]*w
        n+=weights[u,v]*w
height=h[m]-base/np.maximum(n,.001)
x,z=x[m],z[m]
U,V=(x-66)*.9895+(z+2067.2)*.1445,(z+2067.2)*.9895-(x-66)*.1445
inside=(U>8.6)&(U<166)&(V>-67)&(V<64)&(n>0)
mask=inside&(height>.24)&(height<4.1)&(last[m]==1)
points=np.stack((x[mask],z[mask],height[mask]),axis=1).tolist()
features=[]
for group in groups(points,.82):
    a,b,c=np.array(group).T
    if np.ptp(a)>1.12 or np.ptp(b)>1.85: continue
    features.append([round(a.mean(),2),round(b.mean(),2),round(c.max(),2),len(a)])
# Peaks are evidence for broad crowns, not species or individual trunks.
peaks=[]
for ix in np.argsort(-height):
    if height[ix]<4.3:break
    if not (n[ix]>0 and -1<U[ix]<175 and -76<V[ix]<71):continue
    a,b,c=float(x[ix]),float(z[ix]),float(height[ix])
    if c>37 or any((u-a)**2+(v-b)**2<max(3.3,.45*w)**2 for u,v,w in peaks):continue
    peaks.append([round(a,2),round(b,2),round(c,2)])
print(len(points),len(features),Counter(int(h) for _,_,h,n in features),len(peaks),peaks[:6])
Path('src/north-relief.json').write_text(json.dumps(dict(relief=features,crowns=peaks),separators=(',',':'))+'\n')
