"""Measured front yard boundaries and tree candidates on the four streets.
The old tree layer supplies positions. Lidar constrains heights and picks up
large gaps between recorded trees. A crown position is only a trunk estimate.
"""
from amherst_2009 import *
from shapely.affinity import rotate,translate
from collections import Counter
import json,math,subprocess
src=Path('src')
def load(n):return json.loads((src/(n+'.json')).read_bytes())
homes=load('neighborhood-roofs')
lots=load('valley-lots')
plan=load('lane-fronts')
meta=json.loads(subprocess.check_output(['node','scripts/valley-boundaries.mjs']))
core=s.union_all([s.LineString(np.array(row)[:,:2])for row in meta['lanes'][:5]])
bounds=(22,-1010,560,-1670)
field=core.buffer(45).intersection(s.box(*bounds))
walk=s.union_all([s.Polygon(p,h)for _,p,h in plan['walks']])
hardware=s.MultiPoint([entry[2:]for entry in plan['hardware']])
drive=s.union_all([s.Polygon(row['ring'])for row in lots.values()if 'ring' in row])
path=s.union_all([s.Polygon(row['walk']['ring'])for row in lots.values()])
from maple_plans import shape
walls=[]
for h in homes['homes']:
    area=shape(h)
    walls.append(translate(rotate(area,h['yaw'],origin=(0,0),use_radians=True),h['x'],h['z']))
bank=s.union_all(walls)
occupied=s.union_all([drive,path,walk])
old={(i,t) for i,t,_ in load('pleasant-fronts')['bounds']}
fences=[]
avoid=s.union_all([occupied.buffer(.86),bank.buffer(.52),hardware.buffer(1.03),core.buffer(5.33)])
for source in ('WALL','FENCE'):
    for i,t,g in read(source,bounds):
        if t=='GUARDRAIL' or (i,t) in old or (t=='RETWALL' and i==1138):continue
        for segment in s.get_parts(g.intersection(field).difference(avoid)):
            if segment.geom_type!='LineString' or segment.length<1.17:continue
            fences.append([i,t,s.get_coordinates(segment.simplify(.055)).round(3).tolist()])
wood=s.union_all([s.LineString(p) for _,_,p in fences])
# Limit the detector to off-road points. Reject roof edges, wires and
# weak returns. The point height is relative to ungraded USGS terrain.
raw=np.load(Path('.cache/roof-scan')/homes['project']/'orchard.npy',mmap_mode='r')
x,z,y,c,tag=raw.T
x,z,y=raw[(x>17)&(x<563)&(z>-1675)&(z<-1005)&(c==1),:3].astype(float).T
dem=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
a,b=(x+10800)/6,(z+9300)/6
i,j=a.astype(int),b.astype(int)
a-=i;b-=j
y-=((dem[j,i]*(1-a)+dem[j,i+1]*a)*(1-b)+(dem[j+1,i]*(1-a)+dem[j+1,i+1]*a)*b)*.05
mask=(y>3.1)&(y<32)
x,z,y=x[mask],z[mask],y[mask]
keep=s.contains_xy(field,x,z)&~s.contains_xy(bank.buffer(2.3),x,z)
x,z,y=x[keep],z[keep],y[keep]
cell=np.floor(x/2).astype(int)*1000+np.floor(-z/2).astype(int)
order=np.lexsort((y,cell))
cell=cell[order]
ends=np.flatnonzero(np.r_[cell[1:]!=cell[:-1],True])
a=ends[np.diff(np.r_[-1,ends])>=7]
idx=order[a[:,None]-np.arange(4)]
idx=idx[np.ptp(y[idx],axis=1)<3.3]
X,Z,H=x[idx].mean(1),z[idx].mean(1),y[idx].mean(1)
clear=field.difference(s.union_all([core.buffer(5.68),bank.buffer(3.32),occupied.buffer(1.44),hardware.buffer(2.68),wood.buffer(.8)]))
trees=[]
def propose(i,x,z,h):
    for _,u,v,t in trees:
        if (x-u)**2+(z-v)**2<max(4.6,1.42+min(h,t)*.32)**2:return
    trees.append([i,round(float(x),2),round(float(z),2),round(float(h),2)])
source=[]
for i,t,p in read('TREE',bounds):
    if not clear.contains(p):continue
    x,z=p.coords[0]
    d=(X-x)**2+(Z-z)**2
    tops=H[d<3.5**2]
    if tops.size<2:continue
    source.append([float(np.percentile(tops,73)),i,x,z])
for h,i,x,z in sorted(source,reverse=True):propose(i,x,z,h)
mask=s.contains_xy(clear,X,Z)
for h,x,z in sorted(zip(H[mask],X[mask],Z[mask]),reverse=True):
    if h<5.25:continue
    if min((x-u)**2+(z-v)**2 for _,u,v,t in trees)<max(6.1,h*.4)**2:continue
    propose(0,x,z,h)
# Fictional parked vehicles. Fit the whole body within the actual drive.
cars=[]
for n in [3,4,6,8,10,11,13,17,19,20,22,25,27,28,30,31,34,35,37,38,39,40,42,45,46,47,49,52,53,54,56,57,58,60,62,64,65]:
    row=lots[str(n)]
    d=s.Polygon(row['ring'])
    pts=np.array(row['line'])[:,:2]
    if n%4==0 and n not in [20,28,56,64]:continue
    for j in range(8,26):
        delta=pts[j+3]-pts[j-3]
        a=math.atan2(delta[0],-delta[1])+(math.pi if n%2 else 0)
        x,z=pts[j]
        car=translate(rotate(s.box(-1.04,-2.57,1.04,2.57),a,origin=(0,0),use_radians=True),x,z)
        if car.distance(bank)<1.52 or car.distance(path)<.38 or car.distance(core)<6.85 or car.distance(walk)<1.27:continue
        if not d.contains(car.buffer(.25)):continue
        cars.append([n,44+(n*5+j)%6,round(float(x),4),round(float(z),4),round(a,6)])
        break
print(len(trees),sum(i>0 for i,*_ in trees),'recorded',len(cars),'cars',Counter(t for i,t,p in fences),round(wood.length,2))
(src/'valley-green.json').write_text(json.dumps(dict(trees=trees,fences=fences,cars=cars),separators=(',',':'))+'\n')
