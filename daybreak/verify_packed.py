"""Read actual Unity world and Cherry resources, independently of the packer.
From project root, PYTHONPATH=scripts .cache/alignment/tools/bin/python -B scripts/daybreak/verify_packed.py
"""
import argparse,hashlib,json,math,struct,zlib
from collections import Counter
from pathlib import Path
import os
import numpy as np
import shapely as s
from amherst_2009 import read

d=Path(__file__).resolve().parent
assert d==Path.cwd()/'scripts/daybreak'
world=Path('Unity/Assets/StreamingAssets/Amherst')
res=Path('Unity/Assets/Resources')
args=argparse.ArgumentParser()
args.add_argument('--log',type=Path)
opt=args.parse_args()
def data(p):return json.loads(p.read_bytes())
def digest(b):return hashlib.sha256(b).hexdigest()
def require(ok,*why):
    if not ok:raise AssertionError(why)
h=next(q for q in data(Path('src/loop-roofs.json'))['homes'] if q.get('townStructure')==4592)
staged=data(d/'refit.json')
box_before=data(d/'base.json')['rects']
x,z=h['x'],h['z']
def matrix(a):
    b,c=math.sin(a),math.cos(a)
    return np.array([[c,b],[-b,c]])
def local_to_world(xy):return xy@matrix(h['yaw'])+[x,z]
def rect(row,half=False):
    a,b,w,r,t=row[:5]
    u,v=np.array([w,r])*(1 if half else .5)
    return s.Polygon(np.array([[-u,-v],[u,-v],[u,v],[-u,v]])@matrix(t)+[a,b])
def iou(a,b):
    return round(a.intersection(b).area/a.union(b).area,6)
def crop(m,dx,dz):
    return (abs(m[:,0,0]-x)<dx)&(abs(m[:,0,2]-z)<dz)
def native_tile():
    table=data(world/'index.bin')
    key=','.join(str(math.floor(n/144)) for n in [x,z])
    require(key=='4,-8',key)
    start,count,*_=table[key]
    with (world/'world.bin').open('rb') as f:
        f.seek(0,2)
        require(0<=start<f.tell() and 0<count<=f.tell()-start,start,count,f.tell())
        f.seek(start)
        compressed=f.read(count)
    b=zlib.decompress(compressed)
    n=struct.unpack_from('<I',b)[0]
    require(4+n<=len(b),n,len(b))
    meta=json.loads(b[4:4+n])
    boxes=[a for a in meta[1] if math.hypot(a[0]-x,a[1]-z)<14]
    require(len(boxes)==3,'collider count',boxes)
    for obj in staged['rects']:
        require(boxes.count(obj)==1,'missing staged collider',obj)
    require(not any(q in boxes for q in box_before),'duplicate stale collider')
    footprint=s.union_all([rect(q) for q in boxes],grid_size=1e-6)
    require(footprint.is_valid and footprint.geom_type=='Polygon',footprint.geom_type)
    require(s.box(576,-1152,720,-1008).contains(footprint),'footprint outside cell')
    ref=next(a for i,t,a in read('STRUCTURES',(671,-1114,706,-1149)) if i==4592)
    score=iou(ref,footprint)
    require(score>.998,'plan IoU',score)
    return footprint,dict(cell=key,tileSha256=digest(compressed),colliders=boxes,
        townOverlap=score,townArea=round(ref.area,5),packedArea=round(footprint.area,5))
def mesh():
    src=(res/'Cherry.bytes').read_bytes()
    n=struct.unpack_from('<I',src)[0]
    require(n==9 and (len(src)-4-8*n)%72==0,n,len(src))
    names=np.frombuffer(src,'<f4',count=2*n,offset=4).reshape(n,2)
    require(np.sum(np.linalg.norm(names-[x,z],axis=1)<.001)==1,names)
    packed=np.frombuffer(src,'<f4',offset=4+8*n).reshape(2,-1,3,3)
    require(np.all(np.isfinite(packed)),'non-finite value')
    expect=np.fromfile(d/'refit.f32','<f4').reshape(2,-1,3,3)
    def entries(m):
        return Counter(row.tobytes() for row in m.transpose(1,0,2,3))
    result={}
    for slot,title in [(-1,'wallRoof'),(-8,'windows'),(-2,'drive'),(-17,'walk')]:
        selection=(packed[1,:,0,0]==slot)
        test=expect[:,expect[1,:,0,0]==slot]
        if slot in (-1,-8):
            selection&=crop(packed[0],15,11)
            require(int(selection.sum())==test.shape[1],title,'triangle count',selection.sum(),test.shape[1])
        actual=packed[:,selection]
        reference=entries(test)
        mismatch=reference-entries(actual)
        require(not mismatch,title,'mismatched triangles',sum(mismatch.values()),'of',test.shape[1])
        result[title]=test.shape[1]
    return packed,dict(sha256=digest(src),exactTriangleMatches=result)
def roof_test(packed,hull):
    tri=packed[0,(packed[1,:,0,0]==-1)&crop(packed[0],15,11)].astype('f8')
    n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])[:,1]
    require(len(tri)==48 and int(np.sum(n>.05))==12 and not np.any(n<-.05),'face orientations',n)
    faces=tri[n>.05]
    shadow=s.union_all(s.polygons(faces[:,:,[0,2]]),grid_size=.001)
    require(hull.difference(shadow).area<.01 and hull.buffer(.52).contains(shadow),'eave extent')
    cell=s.box(576,-1152,720,-1008)
    require(cell.contains(shadow),'roof outside tile')
    xyz=s.get_coordinates(shadow)
    pts=np.load(d/'test.npy')
    pts=pts[(pts[:,2]>2)&(pts[:,2]<12)]
    require(len(pts)==164 and np.all(np.floor(pts[:,0]*2).astype(int)%5==0),'holdout bands')
    xy=local_to_world(pts[:,:2])
    require(np.all(s.contains_xy(hull.buffer(-.35),*xy.T)),'test point outside core')
    def project(t):
        top=np.full(len(pts),-np.inf)
        for tri in t:
            m=np.column_stack([tri[:,0],tri[:,2],np.ones(3)])
            if abs(np.linalg.det(m))<.02:continue
            bary=np.column_stack([xy,np.ones(len(xy))])@np.linalg.inv(m)
            inside=bary.min(axis=1)>-1e-6
            top[inside]=np.maximum(top[inside],bary[inside]@tri[:,1]-h['base'])
        return top
    before=np.fromfile(d/'base.f32','<f4').reshape(2,-1,3,3)
    prior=project(before[0,before[1,:,0,0]==-1].astype('f8'))
    after=project(faces)
    common=np.isfinite(prior)&np.isfinite(after)
    err=abs(after-pts[:,2])
    require(common.sum()==151 and np.isfinite(after).all(),'coverage')
    require(np.median(err)<.08 and np.percentile(err,90)<.22,'residuals')
    def quant(v):return np.percentile(v,[50,90]).round(5).tolist()
    return dict(roofTriangles=len(faces),wallTriangles=len(tri)-len(faces),
        roofBounds=shadow.bounds,roofProjection=round(shadow.area,3),validationPoints=len(pts),
        hits=int(np.isfinite(after).sum()),common=int(common.sum()),
        beforeCommonMedianP90=quant(abs(prior[common]-pts[common,2])),
        packedCommonMedianP90=quant(err[common]),packedAllMedianP90=quant(err))
def packet_test(packed):
    seeds=np.fromfile(res/'Cherry.bytes','<f4',offset=4,count=18).reshape(9,2)
    seeds=np.vstack([seeds,[681.45,-1073.5]])
    source=(res/'LoopPackets.bytes').read_bytes()
    words=np.frombuffer(source,'<u4').astype('i8')
    require(list(words[:3])==[0x3148434c,packed.shape[1],len(seeds)],'packet header',words[:3])
    group=np.full(packed.shape[1],-1,dtype='i2')
    i=3
    for j in range(len(seeds)):
        runs=words[i]
        i+=1
        require(runs>0 and i+2*runs<=len(words),'packet ranges',i,runs)
        for start,count in words[i:i+2*runs].reshape(-1,2):
            require(count>0 and start+count<=len(group) and np.all(group[start:start+count]==-1),'packet overflow',j,start,count)
            group[start:start+count]=j
        i+=runs*2
    require(i==len(words) and group.min()>=0,'incomplete packet',i,len(words))
    pos=packed[0][:,:,[0,2]].astype('f8')
    means=pos.mean(axis=1)
    for j,site in enumerate(seeds):
        chosen=means[group==j]
        require(np.all(np.argmin(np.sum((chosen[:,None,:]-seeds)**2,axis=2),axis=1)==j),'packet grouping',j)
    distances=np.linalg.norm(pos-seeds[group,None,:],axis=2)
    require(distances.max()<44,'outlier',distances.max())
    target=int(np.argmin(np.linalg.norm(seeds-[x,z],axis=1)))
    selected=(packed[1,:,0,0]==-1)&crop(packed[0],15,11)
    require(np.all(group[selected]==target),'cladding spills onto another house')
    return dict(sha256=digest(source),packets=len(seeds),faces=len(group),houseIndex=target,
                housePacketSize=int((group==target).sum()),maxDistance=round(float(distances.max()),3),
                houseMaxDistance=round(float(distances[group==target].max()),3),
                roofWallCount=int(selected.sum()),duplicates=0,omissions=0)
def apron_test(packed,hull):
    plants=data(res/'LoopPlants.json')
    car,=[q for q in plants['cars'] if q[0]==48]
    require(car==staged['car'],'car position',car)
    box=rect([*car[1:3],.99,2.54,car[3]],True)
    def pavement(slot,point):
        xy=packed[0,packed[1,:,0,0]==slot][:,:,[0,2]]
        shape=s.union_all(s.polygons(xy),grid_size=.001)
        patches=list(s.get_parts(shape.buffer(.002)))
        require(len(patches)==9,'surface components',slot,len(patches))
        part,=[q for q in patches if q.contains(s.Point(point))]
        require(s.box(576,-1152,720,-1008).contains(part),'pavement outside cell')
        return part.buffer(-.002)
    drive=pavement(-2,car[1:3])
    walk=pavement(-17,staged['step'])
    clear=drive.boundary.distance(box)
    require(drive.contains(box) and clear>.18 and not walk.intersects(box),'parked car clearance')
    require(walk.intersection(drive).area>.032 and walk.intersection(hull).area<.012,'walk continuity')
    require(box.distance(hull)>.24,'parked car collision')
    depot=plants['lots']
    for k in ('floors','rails','stairs'):
        for q in staged['lots'][k]:require(depot[k].count(q)==1,'deck alignment',k,q)
    points=staged['lots']['stairs'][0]['probes']
    barrier=s.union_all([hull]+[rect(q,True) for q in depot['rails']])
    rear=s.LineString(np.array(points)[:,:2]).distance(barrier)-.14
    require(rear>.24,'rear stair clearance',rear)
    stems=[s.Point(q[1],q[3]) for q in plants['plantings']]
    require(all(not pt.intersects(drive) and not pt.intersects(walk) for pt in stems),'plant on paving')
    return dict(driveArea=round(drive.area,3),walkArea=round(walk.area,3),
        carToDriveEdge=round(clear,3),carToWall=round(box.distance(hull),3),
        deck=6021,stairClearance=round(rear,3),plantsOnPaving=0)
hull,tiles=native_tile()
packed,mesh_report=mesh()
result=dict(tile=tiles,mesh=mesh_report,roof=roof_test(packed,hull),apron=apron_test(packed,hull),
            packets=packet_test(packed))
resources={name:digest((res/file).read_bytes()) for name,file in [('Cherry','Cherry.bytes'),('LoopPlants','LoopPlants.json'),('YardSurface','YardSurface.bytes')]}
result['resources']=resources
if opt.log:
    log=opt.log.read_text()
    for name,sha in resources.items():require('AMHERST loop resource '+name+' '+sha in log,'runtime hash mismatch',name)
    result['nativeLog']=str(opt.log)
dest=Path(os.environ.get('AMHERST_LOT_REPORT','output/daybreak-study'))/('verified-native.json' if opt.log else 'verified-pack.json')
dest.write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k in ('roof','apron','mesh')}))
