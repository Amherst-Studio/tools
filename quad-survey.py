"""Amherst College Main Quad. East, south and elevations above the game datum in metres."""
from amherst_2009 import *
import json,math
out=Path('output/quad-study')
out.mkdir(parents=True,exist_ok=True)
catalog=json.loads(Path('src/map.json').read_text())
origin=(-380,2016)
clip=s.box(*origin,-65,2258)
bounds=(-409,2330,4,1940)
def layer(k):
    return [(i,t,g.buffer(0)if k in ['ROAD','SWALK','PARKING'] else g)for i,t,g in read(k,bounds)]
asphalt=s.union_all([g for i,t,g in layer('ROAD')if t=='RD-PAV'])
profiles=[]
tape=[]
roads=[q for q in catalog['roads'] if q[1]>=0]
for id in (786,2191,493,973,2192):
    name,kind,p=roads[id]
    line=s.LineString(np.reshape(p,(-1,2)))
    samples=[]
    for offset in np.arange(.7,line.length,1.6):
        x,z=line.interpolate(offset).coords[0]
        dx,dz=np.subtract(line.interpolate(offset+1.5).coords[0],line.interpolate(max(0,offset-1.5)).coords[0])
        u,v=-dz/math.hypot(dx,dz),dx/math.hypot(dx,dz)
        q=s.LineString([(x-17*u,z-17*v),(x+17*u,z+17*v)])
        for part in s.get_parts(q.intersection(asphalt)):
            if part.is_empty or part.geom_type!="LineString" or part.distance(s.Point(x,z))>.015:continue
            l=17-q.project(s.Point(part.coords[0]))
            r=q.project(s.Point(part.coords[-1]))-17
            if min(l,r)<1.26 or max(l,r)>5.25 or l+r>8.92:continue
            # Parking edges remain in the paving mask. Only the part
            # usable on both sides of the graph belongs to the lane.
            span=max(3.55,min(2*min(l,r),4.46 if id==2191 else 6.15))
            if id in (493,973,2192):
                if not clip.contains(s.Point(x,z)):continue
                span=l+r
            samples.append([offset,span])
            tape.append([id,*np.round([offset,x,z,l,r],3)])
    def estimate(k):
        if id in (493,973,2192) and not clip.buffer(1).contains(line.interpolate(k)):return 8.6
        # The short upper loop is outside the surviving road polygon.
        # It has a narrow service surface today. Reject the flared fork.
        if id==786 and k<65:return 4.35 if k>1 else 5.08
        w=[a for t,a in samples if abs(t-k)<12]
        if not w:w=[min(samples,key=lambda pair:abs(pair[0]-k))[1]]
        return round(float(np.median(w)),3)
    values=[estimate(line.project(s.Point(a)))for a in line.coords]
    print(name,len(samples),values)
    profiles.append([id,json.loads(Path('src/road-survey.json').read_bytes())['wayIds'][id],values])
# Retain the approach where the street exits the survey crop. The
# approach to the memorial runs behind the south residences.
drive=asphalt.intersection(clip)
walks=layer('SWALK')
walk=s.union_all([g for i,t,g in walks if t!='BITUMINOUS']).intersection(clip)
trail=s.union_all([g for i,t,g in walks if t=='BITUMINOUS']).intersection(clip)
parking=s.union_all([g for i,t,g in layer('PARKING')]).intersection(clip)
# Keep road links and paths at crop boundaries, including the driveway
# under the southeast portico. OSM and town outlines disagree at flares.
buildings=s.union_all([s.Polygon(np.reshape(p,(-1,2))).buffer(0)for x,z,w,d,a,k,n,p in catalog['buildings']if -440<x<0 and 1940<z<2320 and p])
bands=[]
for id,(n,k,p) in enumerate(roads):
    if abs(p[0]+200)>500 or abs(p[1]-2120)>600:continue
    line=s.LineString(np.reshape(p,(-1,2))).intersection(clip)
    if line.is_empty:continue
    widths=next((q[2]for q in profiles if q[0]==id),None)
    pts=np.reshape(p,(-1,2))
    if widths is None:
        bands.append(line.buffer(2.69,8));continue
    # Guarantee the same travel surface on the half-metre terrain grid
    # even where the historical outline bends away from the current road.
    for j,(a,b)in enumerate(zip(pts,pts[1:])):
        if np.linalg.norm(a-b)<.01:continue
        left,right=(s.Point(pt).buffer(widths[j+k]*.5+.036,10)for k,pt in enumerate([a,b]))
        bands.append(left.union(right).convex_hull)
drive=s.union_all([drive,*bands]).intersection(clip)
approach=walk.union(trail).union(drive).union(parking)
pts=np.load(next(Path('.cache/roof-scan').glob('*/quadrangle.npy')))
X,Z,Y,C,F=pts[(pts[:,3]==1)&(pts[:,2]>97)].T
# Locate surviving crowns around recorded trunk positions. Filter roof
# points and require multiple height bands. Do not insert a forest in the quad.
exclude=buildings.buffer(1)
keep=~s.contains_xy(exclude,X,Z)
X,Z,Y=X[keep],Z[keep],Y[keep]
crowns=[];samples=[]
survey=np.memmap('native/data/survey.bin',dtype='<i2',shape=(3900,5500),mode='r')
def terrain(x,z):
    i=(x+10800)/6;j=(z+9300)/6
    a=int(i);b=int(j);u=i-a;v=j-b
    return ((survey[b,a]*(1-u)+survey[b,a+1]*u)*(1-v)+(survey[b+1,a]*(1-u)+survey[b+1,a+1]*u)*v)*.05
def tree(id,x,z):
    q=s.Point(x,z)
    if not clip.contains(q)or buildings.distance(q)<3.1 or approach.distance(q)<.61:return
    subset=(abs(X-x)<4.5)&(abs(Z-z)<4.5)
    yy=Y[subset][np.hypot(X[subset]-x,Z[subset]-z)<4.5]-terrain(x,z)
    high=yy[(yy>3)&(yy<36)]
    if len(high)<10 or np.ptp(high)<2.1:return
    h=np.percentile(high,94)
    if h<5 or any(math.hypot(a-x,b-z)<min(4,.3*h)for _,a,b,_ in crowns):return
    crowns.append([id,round(x,2),round(z,2),round(float(h),2)])
for i,t,q in layer('TREE'):
    if t=='TREE':tree(i,q.x,q.y)
# Crown peaks on the inner grass where the town point inventory stops.
bins={}
for x,z,y in zip(X,Z,Y):
    if -211<x< -117 and 2061<z<2188 and y>108:bins.setdefault((int(x//4),int(z//4)),[]).append([y,x,z])
for points in bins.values():
    if len(points)>11:samples.append(np.mean(sorted(points)[-6:],axis=0))
for y,x,z in sorted(samples,key=lambda row:row[0],reverse=True):
    if all(math.hypot(x-a,b-z)>max(9,.59*h)for _,a,b,h in crowns):
        if not (-191<x< -141 and 2082<z<2176):tree(0,float(x),float(z))
# Pack the town's paving as runs on the native half-metre sample centres.
xs,zs=np.meshgrid(np.arange(origin[0]+.25,-65,.5),np.arange(origin[1]+.25,2258,.5))
pixels=np.zeros(xs.shape,dtype=np.uint8)
for i,g in enumerate((trail,walk,parking,drive.buffer(.2),drive),1):
    s.prepare(g)
    pixels[s.contains_xy(g,xs,zs)]=i
runs=[]
for j,row in enumerate(pixels):
    start=0
    for limit in np.r_[np.where(np.diff(row)!=0)[0]+1,len(row)]:
        runs.append([2*origin[1]+j,int(2*origin[0]+start),int(2*origin[0]+limit),int(row[start])]);start=limit
print('trees',len(crowns),'from records',sum(i!=0 for i,*_ in crowns),'surface areas',np.bincount(pixels.ravel())*.25,flush=True)
def save(path,data):Path(path).write_text(json.dumps(data,separators=(',',':'))+'\n')
marks=[]
for fid,kind,g in layer('PAVE_MARK'):
    if kind not in ('CROSSWALK','PARKING'):continue
    for part in s.get_parts(g):
        if not clip.covers(part)or part.geom_type!='LineString':continue
        marks.append([fid,kind,np.round(s.get_coordinates(part),3).tolist()])
save('src/quad-ground.json',dict(runs=runs,crowns=crowns,profiles=profiles,marks=marks))
save(out/'tape.json',tape)
save('src/quad-blocks.json',json.loads(next(Path('.cache/roof-scan').glob('*/quadrangle.json')).read_text()))
