"""Outer loop canopy candidates from USGS returns. Crown peaks only.
Use the existing orchard download from roof-points.py. Orthophotos guide
the broad clearing behind the northern houses and setbacks. No images ship.
"""
from pathlib import Path
import numpy as np
import json, math
from shapely import Polygon,contains_xy
root=json.loads(Path('src/loop-roofs.json').read_bytes())
p=np.load(Path('.cache/roof-scan')/root['project']/'orchard.npy',mmap_mode='r')
x,z,y,c,t=p.T
u,z,h=p[(c==1)&(x>570)&(x<758)&(z>-1162)&(z<-995),:3].astype('f8').T
x=u.copy()
grid=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
a,b=(x+10800)/6,(z+9300)/6
i,j=a.astype(int),b.astype(int)
a-=i;b-=j
h-=((grid[j,i]*(1-a)+grid[j,i+1]*a)*(1-b)+(grid[j+1,i]*(1-a)+grid[j+1,i+1]*a)*b)*.05
keep=(h>3.25)&(h<33)&((x-681.45)**2+(z+1073.5)**2>42**2)
for home in root['homes']:
    a=home['yaw']
    l=x-home['x'];v=z-home['z']
    poly=Polygon(home['outline']).buffer(2.19)
    keep&=~contains_xy(poly,l*math.cos(a)+v*math.sin(a),v*math.cos(a)-l*math.sin(a))
# Dated surveys can disagree over a clearing. Keep the pool apron and
# the open centre of the lawn next to the sun deck free of automatic trees.
keep&=~contains_xy(Polygon([(647,-1159),(664,-1159),(666,-1144),(647,-1143)]),x,z)
bins={}
for a,b,y in zip(x[keep],z[keep],h[keep]):
    bins.setdefault((math.floor(a/2),math.floor(b/2)),[]).append([y,a,b])
peaks=[]
for samples in bins.values():
    if len(samples)<6:continue
    top=np.asarray(sorted(samples)[-4:])
    if np.ptp(top[:,0])>3.9:continue
    peaks.append(top.mean(axis=0).round(2).tolist())
out=[]
for h,u,v in sorted(peaks,reverse=True):
    if all(math.hypot(u-x,v-z)>max(4.1,H*.37) for x,z,H in out):
        out.append([u,v,h])
print(len(x),'non-ground returns,',keep.sum(),'candidates in',len(out),'peak groups')
Path('src/yard-peaks.json').write_text(json.dumps(out,indent=1)+'\n')
