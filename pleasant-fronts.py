"""Roadside control points for East Pleasant. Use roof-points.py avenues.
Tree points in the historical base plan need independent support from 3DEP.
Fill dense stands with local high returns. Never infer trunks on a bare lot.
"""
from amherst_2009 import *
import json
roads=[r for r in json.loads(Path("src/map.json").read_bytes())["roads"] if r[1]>=0]
line=s.LineString(np.array(roads[2529][2]+roads[565][2][2:]).reshape((-1,2)))
def select(kind,width=30):
    for i,t,p in read(kind,(-180,-908,163,-1842)):
        if p.distance(line)<=width:yield i,t,p
def in_area(x,z):
    return -1690<z<-1004 and abs(x-np.interp(z,[-1690,-1629,-1371,-1165,-1090,-1004],[17,10,-29,-59,-63,-61]))<33
ground=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
data=np.load(next(Path('.cache/roof-scan').glob('USGS*/avenues.npy')),mmap_mode='r')
peak=np.zeros((720,180),np.float32)
hits=np.zeros(peak.shape,np.int32)
multi=np.zeros_like(hits)
for k in range(0,len(data),200000):
    a=data[k:k+200000]
    x,z,y,_,last=a[(a[:,3]==1)&(a[:,1]<-990)&(a[:,1]>-1710)&(a[:,0]>-114)&(a[:,0]<66)].T
    u,v=(x+10800)/6,(z+9300)/6
    i,j=u.astype('i4'),v.astype('i4')
    u,v=u-i,v-j
    y=y-.05*((1-v)*((1-u)*ground[j,i]+u*ground[j,i+1])+v*((1-u)*ground[j+1,i]+u*ground[j+1,i+1]))
    keep=(y>=3)&(y<38)
    rc=((z[keep]+1710).astype('i4'),(x[keep]+114).astype('i4'))
    np.maximum.at(peak,rc,y[keep])
    np.add.at(hits,rc,1)
    np.add.at(multi,rc,last[keep]==0)
trees=[]
def accept(i,x,z):
    if not in_area(x,z):return
    r,c=int(z+1710),int(x+114)
    patch=np.s_[r-2:r+3,c-2:c+3]
    n=hits[patch].sum()
    if n<14 or multi[patch].sum()<max(6,n*.11) or np.count_nonzero(peak[patch])<9:return
    y=round(float(np.partition(peak[patch].ravel(),-3)[-3]),1)
    if y<4.8 or (not i and y<7):return
    for _,a,b,h in trees:
        if np.hypot(x-a,z-b)<max(4.3,min(8.3,(.19 if i else .26)*(y+h))):return
    trees.append([i,round(x,3),round(z,3),y])
for i,t,p in select("TREE",37):accept(i,p.x,p.y)
for ix in np.argsort(-peak.ravel(),kind="stable"):
    j,k=np.unravel_index(ix,peak.shape)
    if peak[j,k]<7:break
    accept(0,float(k)-113.5,float(j)-1709.5)
ids=[3939,4031,4030,4029,4003,3994,3995,3996,4004,3997]
poles={i:[i,t,round(p.x,3),round(p.y,3)] for i,t,p in select("INFRA",13) if i in ids}
owned=set(p[0] for p in json.loads(Path('src/gable-yards.json').read_bytes())['fences'])
bounds=[]
for name in ["FENCE","WALL"]:
    for i,t,p in select(name,24):
        if i in owned or not -1630<p.centroid.y< -1035:continue
        for q in s.get_parts(p):
            if q.length<2:continue
            bounds.append([i,t,s.get_coordinates(q.simplify(.075)).round(3).tolist()])
Path('src/pleasant-fronts.json').write_text(json.dumps(dict(trees=trees,poles=[poles[i] for i in ids],bounds=bounds),separators=(',',':'))+'\n')
print(len(trees),'canopy points,',sum(bool(i) for i,*_ in trees),'from town survey, edges',[(i,t) for i,t,_ in bounds])
