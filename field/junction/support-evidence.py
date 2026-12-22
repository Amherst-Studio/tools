"""North Whitney and Main, reproducible support evidence. Run from the project root."""
from pathlib import Path
import hashlib, io, json, subprocess
import laspy
import numpy as np
import pyproj

here=Path(__file__).resolve().parent
source=json.loads((here/'support-source.json').read_bytes())
src=source['laser']
root=Path('.cache/roof-scan')/src['project']
tr=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
pts=[]
for name,count,digest,kept in src['blocks']:
 path=root/'ept-data'/name
 if not path.exists():path=Path('.cache/junction-poles')/name
 raw=path.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==digest
 las=laspy.read(io.BytesIO(raw),laz_backend=laspy.LazBackend.Lazrs)
 lon,lat=tr.transform(np.asarray(las.x),np.asarray(las.y))
 x,z=(lon+72.515)*82350,(42.39-lat)*111090
 w,n,e,s=src['bounds']
 keep=(x>=w)&(x<=e)&(z>=n)&(z<=s)&(las.withheld==0)
 assert len(x)==count and keep.sum()==kept
 pts.append(np.column_stack([q[keep]for q in [x,z,np.asarray(las.z),np.asarray(las.classification)]]))
x,z,h,c=np.concatenate(pts).T
assert len(x)==src['points']
town=json.loads(subprocess.check_output(['.cache/alignment/tools/bin/python','-IB','-c',"""
import sys,json,warnings
warnings.filterwarnings('ignore',message='organizePolygons.*')
sys.path.insert(0,'scripts')
from amherst_2009 import read
box=(490,1640,573,1543)
roads=list(read('ROAD',box))
walks=list(read('SWALK',box))
def distance(p,rows):
 d,i,g=min((g.distance(p),i,g)for i,kind,g in rows)
 return [i,round(-g.boundary.distance(p) if p.within(g) else d,3)]
print(json.dumps({i:[t,*p.coords[0],distance(p,roads),distance(p,walks)] for i,t,p in read('INFRA',box) if i in [14299,14300,14301,14323,14315]}))
"""]))
m=lambda a:np.asarray(a).round(3).tolist()
poles=[];grades={};points={}
for i in [14299,14300,14301,14323,14315]:
 kind,X,Z,road,walk=town[str(i)]
 P=points[i]=np.round([X,Z],3)
 d=np.hypot(x-P[0],z-P[1])
 G=grades[i]=np.median(h[(d<1.6)&(c==2)])
 gate=(11,12.1)if i==14323 else(9.85,10.9)
 high=(d<.74)&(h-G>gate[0])&(h-G<gate[1])
 row=dict(id=i,type=kind,xz=m(P),zGround=m(G),highPoints=int(high.sum()),top=m(np.median(h[high]-G)),roadEdge=road,walkEdge=walk)
 if i==14300:
  aim=(abs(x-X)<.4)&(z-Z>1.5)&(z-Z<2.6)&(h-G>7.5)&(h-G<8.1)
  row['possibleHead']=[int(aim.sum()),*m([x[aim].mean()-P[0],z[aim].mean()-P[1],h[aim].mean()-G])]
 poles.append(row)
def projection(a,b):
 delta=points[b]-points[a]
 L=np.linalg.norm(delta)
 u,v=delta/L
 X=x-points[a][0];Z=z-points[a][1]
 s=X*u+Z*v;w=Z*u-X*v
 y=h-(grades[a]+(grades[b]-grades[a])*s/L)
 return L,s,w,y
spans=[]
for a,b in [(14299,14300),(14300,14301)]:
 L,s,w,y=projection(a,b)
 gate=(s>1.7)&(s<L-1.7)&(abs(w)<.36)&(y>5.2)&(y<7.5)
 t=s[gate]/L
 A=np.column_stack([1-t,t,-4*t*(1-t)])
 Y=y[gate]
 use=np.ones(len(Y),bool)
 # Reject off-profile shots including a crown along the east span.
 for tol in [1,.45,.25,.22,.2,.2]:
  params=np.linalg.lstsq(A[use],Y[use],rcond=None)[0]
  use=abs(A@params-Y)<tol
 params=np.linalg.lstsq(A[use],Y[use],rcond=None)[0]
 spans.append(dict(ends=[a,b],distance=m(L),samples=int(use.sum()),candidates=len(Y),station=m([min(t[use])*L,max(t[use])*L]),heightAndSag=m(params),rms=m(np.mean((A[use]@params-Y[use])**2)**.5)))
# Evidence of a crossing is not evidence for a single 80 m span.
L,s,w,y=projection(14323,14315)
q=(z>1572)&(z<1587)&(abs(w)<.55)&(y>5.25)&(y<6.1)
crossing=dict(direction=[14323,14315],distance=m(L),samples=int(q.sum()),station=m([min(s[q]),max(s[q])]),absoluteElevationBand=m([min(h[q]),max(h[q])]),status='unresolved southern anchor, omitted')
print(json.dumps(dict(poles=poles,spans=spans,crossing=crossing),indent=2))
