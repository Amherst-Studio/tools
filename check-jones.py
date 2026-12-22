"""Test both packaged roof meshes against the same USGS returns used for fitting.
Optional argument compares all tiles against an original Rooflines data folder.
"""
from pathlib import Path
import json, struct, sys, zlib
import numpy as np
from shapely import Polygon, contains_xy

root=Path('Unity/Assets/StreamingAssets/Amherst')
out=Path('output/amity-study')
key='-4,10'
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
# Fit to the same returns used for modeling. Mixed one-metre cells,
# footprint edges and sparse samples are excluded in both versions.
out.mkdir(exist_ok=True,parents=True)
db={root:json.loads((root/'index.bin').read_bytes())}
meta,ground,body=tile(root)
shell=Polygon(np.array(next(i for i in meta[1] if i[:2]==[-486.1,1529.1])[5]).reshape(-1,2))
x,z,y,c,last=np.load(next(Path('.cache/roof-scan').glob('*/amity.npy'))).T
use=(c==1)&(last==1)&contains_xy(shell.buffer(-.6),x,z)
bins={}
for u,v,h in zip(np.floor(x[use]).astype(int),np.floor(z[use]).astype(int),y[use]):
    bins.setdefault((u,v),[]).append(float(h))
east,south,survey=np.array([(i+.5,j+.5,np.median(v)) for (i,j),v in bins.items()
    if len(v)>=3 and max(v)-min(v)<1.25]).T
assert len(survey)>400
def local(faces):
    return faces[(abs(faces[:,:,0].mean(1)+486)<28)&(abs(faces[:,:,2].mean(1)-1529)<28)]
current=sample(local(vertices(body)))
silhouette=(root.parent.parent/'Resources'/'JonesRoof.bytes').read_bytes()
distant=sample(vertices(silhouette[24:]))
ok=np.isfinite(current)&np.isfinite(distant)
report=dict(returns=int(use.sum()),usable_cells=len(ok),holes=int(sum(~ok)),
            near=stats(current,ok),far=stats(distant,ok))
if len(sys.argv)>1:
    prev=Path(sys.argv[1]);db[prev]=json.loads((prev/'index.bin').read_bytes())
    assert db[root].keys()==db[prev].keys()
    with (prev/'world.bin').open('rb') as before,(root/'world.bin').open('rb') as after:
        for k,(o,n,_) in db[prev].items():
            if k==key:continue
            a,b,_=db[root][k]
            before.seek(o);after.seek(a);assert n==b and before.read(n)==after.read(b),k
    om,og,old=tile(prev)
    assert meta[0][:len(om[0])]==om[0] and meta[1][:len(om[1])]==om[1] and meta[2:]==om[2:]
    assert ground[3::4]==og[3::4]
    for new,old_half in zip(np.frombuffer(body,'u1').reshape(2,-1),np.frombuffer(old,'u1').reshape(2,-1)):
        assert np.array_equal(new[:12320*36],old_half[:12320*36])
        tail=len(old_half)-18414*36
        assert np.array_equal(new[-tail:],old_half[-tail:])
    report['unchanged_tiles']=len(db[root])-1
    original=sample(local(vertices(old)))
    report['previous']=stats(original,ok)
print(report)
assert ok.all() and max(report[k]['median_m'] for k in ('near','far'))<.30
assert max(report[k]['p90_m'] for k in ('near','far'))<.85
(out/'fit.json').write_text(json.dumps(report,indent=2)+'\n')
