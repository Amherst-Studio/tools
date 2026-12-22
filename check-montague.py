"""Fit of the *packaged* historic roof against pre-renovation lidar, in metres.
Run scripts/roof-points.py with the montague district first. An optional first
argument points to the Valley StreamingAssets/Amherst directory for comparison.
This is a fit check, not independent survey ground truth for the new wing.
"""
from pathlib import Path
import json, struct, sys, zlib
import numpy as np
from shapely import Polygon, contains_xy

root=Path('Unity/Assets/StreamingAssets/Amherst')
out=Path('output/montague-study')
key='-10,-17'
def payload(d,k):
    offset,size,_=db[d][k]
    with (d/'world.bin').open('rb') as f:
        f.seek(offset)
        return f.read(size)
def tile(d):
    buf=zlib.decompress(payload(d,key))
    start=4+struct.unpack_from('<I',buf)[0]
    return json.loads(buf[4:start]),buf[start:start+288*288*4],buf[start+288*288*4:]
def vertices(data):
    return np.frombuffer(data,dtype='<f4',count=len(data)//8).reshape(-1,3,3).astype('f8')
def sample(faces):
    # Highest surface at the center of each usable one metre square.
    a,b,c=faces.transpose(1,0,2)
    b,c=b-a,c-a
    det=b[:,0]*c[:,2]-c[:,0]*b[:,2]
    ok=np.abs(det)>1e-7
    a,b,c,det=(v[ok] for v in (a,b,c,det))
    result=[]
    for i,j in zip(east,south):
        x,z=i-a[:,0],j-a[:,2]
        u=(x*c[:,2]-z*c[:,0])/det
        v=(z*b[:,0]-x*b[:,2])/det
        valid=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1.000001)
        height=(a[:,1]+u*b[:,1]+v*c[:,1])[valid]
        result.append(height.max()+95 if len(height) else np.nan)
    return np.array(result)
def stats(heights,mask):
    error=np.abs(heights[mask]-survey[mask])
    return dict(squares=len(error),median_m=round(float(np.median(error)),3),
                p90_m=round(float(np.percentile(error,90)),3))
def sills(d):
    raw=(d/'sills.bin').read_bytes()
    start=8+struct.unpack_from('<I',raw,4)[0]
    return {(x,z):v for x,z,*v in struct.iter_unpack('<iifffif',raw[start:])}
# Amherst 2009 STRUCTURES 5306, local east/south. Drop the mixed roof edge.
shell=Polygon([(-1326.72,-2318.85),(-1314.78,-2319.09),(-1314.61,-2310.69),
    (-1319.33,-2310.6),(-1319.29,-2308.8),(-1322.83,-2308.73),
    (-1322.86,-2310.35),(-1326.55,-2310.28)])
x,z,y,cls,last=np.load(next(Path('.cache/roof-scan').glob('*/montague.npy'))).T
use=(cls==1)&(last==1)&contains_xy(shell.buffer(-.6),x,z)
bins={}
for u,v,h in zip(np.floor(x[use]).astype(int),np.floor(z[use]).astype(int),y[use]):
    bins.setdefault((u,v),[]).append(float(h))
east,south,survey=np.array([(i+.5,j+.5,np.median(v)) for (i,j),v in bins.items()
    if len(v)>=3 and max(v)-min(v)<1.25]).T
assert len(survey)>30
db={root:json.loads((root/'index.bin').read_bytes())}
meta,ground,body=tile(root)
assert all(r[1]!=-1319.1 or r[3]!=-2320.7 for r in meta[0])
current=sample(vertices(body))
assert np.isfinite(current).all()
art=root.parent.parent/'Resources'
silhouette=(art/'BranchRoof.bytes').read_bytes()
num,x,z,cx,cz,size=struct.unpack_from('<IffiiI',silhouette)
assert num==1 and (cx,cz)==(-10,-17) and len(silhouette)==size+24
assert round(x,1)==-1319.1 and round(z,1)==-2320.7
distant=sample(vertices(silhouette[24:]))
assert np.isfinite(distant).all()
report=dict(source='USGS 2015, historic roof only',returns=int(use.sum()),
    area_2009_m2=round(shell.area,2),near=stats(current,slice(None)),far=stats(distant,slice(None)))
if len(sys.argv)>1:
    prev=Path(sys.argv[1]);db[prev]=json.loads((prev/'index.bin').read_bytes())
    assert db[root].keys()==db[prev].keys()
    with (prev/'world.bin').open('rb') as before,(root/'world.bin').open('rb') as after:
        for k,(o,n,_) in db[prev].items():
            if k==key:continue
            a,b,_=db[root][k]
            before.seek(o);after.seek(a);assert n==b and before.read(n)==after.read(b),k
    om,og,_=tile(prev)
    assert ground==og and meta[2:]==om[2:]
    assert len(meta[1])==len(om[1])+12
    report['unchanged_tiles']=len(db[root])-1
    # Read Unity's house instance and the final sill datum, including yaw.
    id,x,_,z,theta,sx,sy,sz=next(r for r in om[0] if r[1]==-1319.1 and r[3]==-2320.7)
    assert id==37
    levels=sills(prev);y=levels.pop((-13191,-23207))[0]
    assert levels==sills(root),'sill map differs outside the replaced site'
    report['retired_sill_removed']=True
    with (prev/'kit.bin').open('rb') as f:
        for _ in range(id+1):
            raw=f.read(struct.unpack('<I',f.read(4))[0])
    old=vertices(raw)*[sx,sy,sz]
    u,v=old[:,:,0].copy(),old[:,:,2].copy()
    old[:,:,0]=x+u*np.cos(theta)-v*np.sin(theta)
    old[:,:,2]=z+u*np.sin(theta)+v*np.cos(theta)
    old[:,:,1]+=y
    prior=sample(old);common=np.isfinite(prior)
    assert common.sum()>30
    report['valley']=stats(prior,common)
    report['branch_paired']=stats(current,common)
print(report)
assert report['near']['median_m']<.45 and report['far']['median_m']<.45
out.mkdir(exist_ok=True,parents=True)
(out/'survey.json').write_text(json.dumps(report,indent=2)+'\n')
