"""Harvard at North Whitney. Reproduce from the root with .cache/roof-scan/venv/bin/python -IB."""
from pathlib import Path
import hashlib, io, json, subprocess
import laspy
import numpy as np
import pyproj
here=Path(__file__).parent
src=json.loads((here/'registration.json').read_bytes())['source']['laser']
root=Path('.cache/roof-scan')/src['project']
coords=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
rows=[]
for name,count,sha,kept in src['blocks']:
 path=root/'ept-data'/name
 if not path.exists():path=Path('.cache/whitney-survey')/name
 raw=path.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==sha
 las=laspy.read(io.BytesIO(raw),laz_backend=laspy.LazBackend.Lazrs)
 lon,lat=coords.transform(np.asarray(las.x),np.asarray(las.y))
 x,z=(lon+72.515)*82350,(42.39-lat)*111090
 w,n,e,s=src['bounds']
 keep=(x>=w)&(x<=e)&(z>=n)&(z<=s)&(las.withheld==0)
 assert len(x)==count and keep.sum()==kept
 rows.append(np.column_stack([q[keep] for q in [x,z,np.asarray(las.z),np.asarray(las.classification),np.asarray(las.point_source_id)]]))
x,z,h,c,f=np.concatenate(rows).T
town=json.loads(subprocess.check_output(['.cache/alignment/tools/bin/python','-IB','-c',"""
import sys, json, warnings
warnings.filterwarnings('ignore',message='organizePolygons.*')
sys.path.insert(0,'scripts')
from amherst_2009 import read,s
box=(550,1095,650,1000)
pts={i:[t,*g.coords[0]] for i,t,g in read('INFRA',box) if i in (10267,10265,10266,10263,10279)}
p=s.Point(592.48,1042.82)
g=next(g for i,t,g in read('ROAD',box) if i==5)
w=min(p.distance(g) for i,t,g in read('SWALK',box))
print(json.dumps([pts,round(p.distance(g),4),round(w,4),round(s.Point(594.8714,1044.9333).distance(g.boundary),4)]))
"""]))
m=lambda a: np.asarray(a).round(3).tolist()
poles=[];grades={};points={}
for i in [10267,10265,10266,10263,10279]:
 kind,X,Z=town[0][str(i)]
 P=points[i]=np.round([X,Z],3)
 d=np.hypot(x-P[0],z-P[1])
 G=grades[i]=np.median(h[(d<1.6)&(c==2)])
 high=(d<1.3)&(h-G>10)&(h-G<10.65)
 row=dict(id=i,type=kind,xz=m(P),zGround=m(G),highPoints=int(high.sum()),top=m(np.median(h[high]-G)) if high.any() else None)
 if i==10265:
  aim=(x-P[0]<-1.67)&(x-P[0]>-2.55)&(abs(z-P[1]+.53)<.4)&(h-G>7.35)&(h-G<7.75)
  row['possibleHead']=[int(aim.sum()),*m([x[aim].mean()-P[0],z[aim].mean()-P[1],h[aim].mean()-G])]
 poles.append(row)
spans=[]
for a,b,windows in [
 (10267,10265,[(.05,.48,5.23,6.3),(.05,.48,6.36,7.55)]),
 (10265,10266,[(.00,.51,5.5,6.87),(.00,.51,6.9,8.5),(-1.3,1.32,9.25,10.5)]),
 (10279,10265,[(-.85,.15,6.5,7.7)]),
 (10265,10263,[(-.47,.16,6.83,8.0)])]:
 delta=points[b]-points[a]
 L=np.linalg.norm(delta)
 u,v=delta/L
 X=x-points[a][0];Z=z-points[a][1]
 s=X*u+Z*v;w=Z*u-X*v
 y=h-(grades[a]+(grades[b]-grades[a])*s/L)
 for lo,hi,lower,upper in windows:
  p=(s>1.65)&(s<L-1.65)&(w>lo)&(w<hi)&(y>lower)&(y<upper)
  t=s[p]/L
  A=np.column_stack([1-t,t,-4*t*(1-t)])
  params=np.linalg.lstsq(A,y[p],rcond=None)[0]
  spans.append(dict(ends=[a,b],distance=m(L),samples=int(p.sum()),station=m([min(s[p]),max(s[p])]),heightAndSag=m(params),rms=m(np.mean((A@params-y[p])**2)**.5)))
# Isolated upper returns on one flight under canopy, not identification.
BX,BZ=592.48,1042.82
G=np.median(h[(np.hypot(x-BX,z-BZ)<1.5)&(c==2)])
p=(np.abs(x-BX)<.4)&(np.abs(z-BZ)<.03)&(h-G>3.32)&(h-G<3.68)
blade=dict(inferred=[BX,BZ],samples=int(p.sum()),flightLines=np.unique(f[p]).astype(int).tolist(),aboveGrade=m([min(h[p]-G),max(h[p]-G)]),
           roadClearance=town[1],walkClearance=town[2],oldInsideRoad=town[3])
print(json.dumps(dict(points=len(x),poles=poles,spans=spans,blade=blade),indent=2))
