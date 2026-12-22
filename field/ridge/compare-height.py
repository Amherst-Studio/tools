"""Compare triangular roof surfaces to all eligible USGS observations.
This is an aggregate check on the source, not held-out validation."""
import json,zlib,sys,subprocess
from pathlib import Path
import numpy as np
import shapely as sh
F=Path(__file__).parent
def read(path):return json.loads(path.read_bytes())
s=read(F/'setback.json');site=s['frame']
def packed(assets,baseline):
 streams=assets/'StreamingAssets/Amherst'
 p,n,size=read(streams/'index.bin')['3,-10']
 with (streams/'world.bin').open('rb') as h:
  h.seek(p);raw=zlib.decompress(h.read(n));assert len(raw)==size
 k=4+int.from_bytes(raw[:4],'little')
 rows=np.frombuffer(raw,dtype='<f4',offset=k+288*288*4).reshape(2,-1,3,3)
 if baseline:rows=rows[:,9235:14690]
 return rows[0,rows[1,:,0,0]==(-1 if baseline else -10)].astype(float)
before=packed(Path('.source-versions/hearth-release-01/Unity/Assets'),True)
after=np.array(json.loads(subprocess.check_output(['node',str(F/'check.mjs'),'--inspect']))['roof'],dtype='float32').astype(float).reshape(-1,3,3)
if len(sys.argv)>1:
 built=packed(Path(sys.argv[1]),False)
 for q in after:assert np.count_nonzero((built==q).all(axis=(1,2)))==1
cloud=np.load(Path('.cache/roof-scan')/s['source']['lidar']/'orchard.npy',mmap_mode='r')
x0,z0=site['originXZ']
pp=cloud[(abs(cloud[:,0]-x0)<20)&(abs(cloud[:,1]-z0)<20)].astype(float)
pp[:,2]-=95+site['base']
x,z,y,cls,last=pp.T
outline=sh.Polygon(s['plan']['surveyEnvelope4623']['xz'])
ok=(cls==1)&(last==1)&sh.contains_xy(outline.buffer(-.15),x,z)&(y>=2.6)&(y<13.9)
x,z,y=x[ok],z[ok],y[ok]
V=np.column_stack([x-x0,z-z0,np.ones(len(x))])
def expected(t):
 top=np.full_like(y,-np.inf)
 for q in t:
  X=np.column_stack([q[:,0]-x0,q[:,2]-z0,np.ones(3)])
  # Native roof planes are upward and have nonzero projected area.
  if np.linalg.det(X)>-1e-7:continue
  inv=np.linalg.inv(X);w=V@inv
  top=np.where(w.min(axis=1)>=-1e-8,np.maximum(top,w@(q[:,1]-site['base'])),top)
 return top
a,b=expected(before),expected(after)
mask=np.isfinite(a)&np.isfinite(b)
def stats(d,cut):
 e=abs(d[cut]-y[cut]);return dict(samples=len(e),median=np.median(e),p90=np.percentile(e,90),within15cm=int(np.sum(e<.15)),over1m=int(np.sum(e>1)))
print(json.dumps(dict(sourceEligible=len(y),beforeCoverage=int(np.isfinite(a).sum()),afterCoverage=int(np.isfinite(b).sum()),baseline=stats(a,mask),candidate=stats(b,mask),candidateAll=stats(b,np.isfinite(b))),indent=2))
assert np.isfinite(b).all() and np.median(abs(b-y))<.08
assert np.median(abs(b[mask]-y[mask])) < .42*np.median(abs(a[mask]-y[mask]))
