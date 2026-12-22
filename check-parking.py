"""Inspect the actual installed tiles and compare them to the source plan.
This checks the transfer, clearances and shape fit, not current legal inventory."""
import sys,struct,zlib,json,hashlib,math
from pathlib import Path
import numpy as np
import shapely as s
def read(f):return json.loads(Path(f).read_bytes())
base=Path('Unity/Assets/StreamingAssets/Amherst')
root=Path(sys.argv[1])/'Contents/Resources/Data/StreamingAssets/Amherst' if len(sys.argv)>1 else base
for name in 'world index grading routes overpasses shelter gardens kit paint aprons'.split():
    def digest(folder):
        with (folder/(name+'.bin')).open('rb') as f:return hashlib.file_digest(f,'sha256').digest()
    assert digest(root)==digest(base),name
data=read('src/parking.json')
idx=read(root/'index.bin')
checks=Path('output/bays-study')
roofs=read(checks/'roofs.json')
frames={(x,z):[i,f,g,pose] for i,f,g,*pose in read(checks/'placements.json') for x,z in [(pose[1],pose[3])]}
assert len(frames)==len(read(checks/'placements.json'))
assert len(roofs)==45
assert np.array_equal(np.float32([r[2:10] for r in roofs]),np.fromfile(root/'shelter.bin','<f4').reshape(-1,8))
posts={(x,z) for r in data['solar'] for u,v,x,z in r[-1]}
bases=len(posts)
def poly(x,z,a,w,d):
    u,v=math.cos(a),math.sin(a)
    return s.Polygon([(x+j*w*u-k*d*v,z+j*w*v+k*d*u)for j,k in [(-1,-1),(1,-1),(1,1),(-1,1)]])
def key(p):return f'{int(p[0]//144)},{int(p[1]//144)}'
cells={key(p)for p in set(frames)|posts}
neighbors={f'{i+u},{j+v}'for k in cells for i,j in [map(int,k.split(','))]for u in [-1,0,1]for v in [-1,0,1]}
aligned=[];other=[];parts=[];mounts=[];verified=[]
with (root/'world.bin').open('rb')as world:
    for k in neighbors:
        pos,n,count=idx[k]
        world.seek(pos)
        d=zlib.decompress(world.read(n))
        assert len(d)==count
        rows,barriers,_,_=json.loads(d[4:4+struct.unpack_from('<I',d)[0]])
        for id,x,y,z,a,u,h,v,*_ in rows:
            if not 44<=id<50:continue
            car=poly(x,z,a,u,(2.53 if id==47 else 2.43)*v)
            spec=frames.pop((x,z),None)
            if spec:
                assert k==key((x,z)) and [id,x,y,z,a,u,h,v]==spec[3]
                aligned.append(car)
                verified.append(spec)
            else:other.append(car)
        for x,z,w,d,a,points in barriers:
            geom=s.Polygon(np.reshape(points,(-1,2))).buffer(0) if points else poly(x,z,a,w*.5,d*.5)
            if (x,z)in posts:
                posts.remove((x,z))
                assert w==d==.66 and key((x,z))==k
                mounts.append(geom)
            else:parts.append(geom)
assert not frames and not posts
print(len(aligned),'cars on paired lines,',len(mounts),'columns,',len(cells),'occupied cells')
def clear(a,b,name):
    hits=s.STRtree(b).query(a,'intersects')
    if a is b:hits=hits[:,hits[0]<hits[1]]
    if hits.shape[1]:
        where=[list(a[i].centroid.coords)[0] for i in hits[0,:6]]
        print(name,hits.shape[1],where,flush=True)
    assert not hits.shape[1],name
clear(aligned,aligned,'another new car')
clear(aligned,other,'previously parked car')
clear(aligned,parts,'fixed geometry')
clear(aligned,mounts,'support')
clear(mounts,parts,'column in building or other object')
clear(mounts,other,'column through previous car')
clear(aligned,[s.Point(x,z).buffer(1.5) for i,x,z in data['clear']],'reserved point')
pads={}
for i,ring in data['paving']:
    pads.setdefault(i,[]).append(s.Polygon(ring[0],holes=ring[1:]))
for i,geoms in pads.items():
    pads[i]=s.union_all(geoms)
    s.prepare(pads[i])
for car,(fid,*_)in zip(aligned,verified):assert pads[fid].covers(car),(fid,car.centroid)
print('All new vehicle footprints fit the paving and clear parked cars, supports, fixed solids and 21 access points.')
# Read the actual streamed paint file, excluding the earlier lane packets.
# Test centre samples of every run against the triangles in its own cell.
rules=read('Unity/Assets/Resources/RoadRules.json')
directory={f'{u},{v}':(off,n)for u,v,off,n in rules['index']}
batches={k:(offset,n) for k,offset,n in read(checks/'markings.json')}
tests={}
for i,oid,pts in data['paint']:
    for a,b in zip(pts,pts[1:]):
        for t in [.16,.5,.84]:
            x=a[0]*(1-t)+b[0]*t;z=a[1]*(1-t)+b[1]*t
            tests.setdefault(key((x,z)),[]).append((x,z))
hits=total=tri=0
with (root/'paint.bin').open('rb')as f:
    for k,(offset,n)in batches.items():
        start,length=directory[k]
        assert n%13==0 and n+offset==length
        f.seek(start+offset)
        chunks=np.frombuffer(f.read(n),np.uint8).reshape(-1,13)
        assert not chunks[:,0].any()
        xy=chunks[:,1:].copy().view('<u2').reshape(-1,3,2).astype(float)/400-4
        uv=np.array(list(map(int,k.split(','))))*144
        pts=np.array(tests.get(k,[]))
        tri+=len(xy)
        if not len(pts):continue
        a=s.STRtree(s.polygons(xy+uv))
        good=np.unique(a.query(s.points(pts),'dwithin',distance=.004)[0])
        hits+=len(good);total+=len(pts)
print(tri,'paint triangles across',len(batches),'cells,',hits,'of',sum(map(len,tests.values())),'line probes',flush=True)
assert hits==sum(map(len,tests.values()))
profiles=read('src/commonwealth.json')
errors=[]
roads=[a for a in read('src/map.json')['roads']if a[1]>=0]
for i,d,x,z,l,r in profiles['samples']:
    n,t,p=roads[i]
    m=np.reshape(p,(-1,2));steps=np.r_[0,np.cumsum(np.linalg.norm(np.diff(m,axis=0),axis=1))]
    w=np.interp(d,steps,rules['profile'][i][3])
    errors.append(abs(w-l-r))
print(len(errors),'Commonwealth width probes, abs median / p95 / max',np.round(np.percentile(errors,[50,95,100]),3),'m')
assert np.percentile(errors,95)<.48
