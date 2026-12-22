"""Conservative downtown wall heights from USGS returns inside mapped roofprints.
Requires numpy, shapely and the output of roof-points.py. No source classification
for buildings is present. Reject missing coverage, steep and complex rooflines.
"""
import json
from collections import Counter
from pathlib import Path
import numpy as np
from shapely import Polygon,contains_xy
name='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
src=Path('.cache/roof-scan')/name
points=np.load(src/'downtown.npy',mmap_mode='r')
survey=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
def ground(x,z):
    u,v=(x+10800)/6,(z+9300)/6
    i,j=int(u),int(v)
    return np.array([1-v+j,v-j])@survey[j:j+2,i:i+2]@np.array([1-u+i,u-i])*.05
def block(a,b):
    x,z=points[:,0],points[:,1]
    return points[(x>=144*a-90)&(x<=144*a+234)&(z>=144*b-90)&(z<=144*b+234)]
buildings=json.loads(Path('src/map.json').read_text())['buildings']
rows=[]
for a in range(-5,-1):
  for b in range(8,14):
    sites=[r for r in buildings if r[0]//144==a and r[1]//144==b and r[7]]
    if not sites:continue
    data=block(a,b)
    for x,z,w,d,yaw,levels,label,coords in sites:
        p=Polygon(np.array(coords).reshape(-1,2)).buffer(-1.5)
        if p.is_empty:continue
        xx,zz,h,c,last=data.T
        inner=contains_xy(p,xx,zz)
        heights=h[inner&(last==1)&(c==1)]-ground(x,z)
        high=heights[(heights>2.8)&(heights<60)]
        stats=dict(x=x,z=z,name=label,levels=levels,samples=len(high),area=round(p.area,1))
        status='accepted'
        if len(high)<max(75,p.area*.85) or len(high)<.78*inner.sum():status='coverage'
        if len(high):
            q=np.percentile(high,[10,50,90,99])
            stats.update(zip(['q10','median','q90','q99'],[round(float(t),2) for t in q]))
            if status=='accepted' and (q[2]-q[0]>2.2 or q[3]-q[1]>4.2):status='complex'
            if status=='accepted' and levels and not 2.65<q[1]/levels<5.4:status='levels'
            if status=='accepted' and not 3.85<q[1]<31:status='height'
        if label=='Amherst Town Hall':status='custom'
        stats['status']=status
        rows.append(stats)
print(Counter(r['status'] for r in rows))
for r in rows:
 if r['status']=='custom' or -480<r['x']<-360 and 1280<r['z']<1440:print(r)
assert len(rows)==100 and len({(r['x'],r['z']) for r in rows})==len(rows)
out=Path('src/downtown-roofs.json')
out.write_text(json.dumps({'source':name,'maxDepth':9,'results':rows},indent=2)+'\n')
Path('src/downtown-tiles.json').write_bytes((src/'downtown.json').read_bytes())
