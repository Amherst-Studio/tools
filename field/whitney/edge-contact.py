"""Classify 4,7 margin findings by continuous road distance, paved base and tire path."""
from pathlib import Path
import numpy as np, shapely as sh, runpy, json, struct, zlib
assets=Path('Unity/Assets')
root=Path('scripts/field/whitney')
read=lambda p:json.loads(p.read_bytes())
survey=sh.Polygon(read(root/'junction.json')['road'])
profile=read(assets/'Resources/RoadRules.json')['profile']
roads=read(assets/'StreamingAssets/Amherst/routes.bin')['roads']
raw=runpy.run_path(str(root/'check-whitney-lanes.py'))['page'](assets)
red=runpy.run_path(str(root/'check-whitney-ground.py'))['returns'](assets)
z,x=np.indices(raw.shape[:2])
y=1008.25+z*.5;x=576.25+x*.5
check=(np.abs(raw[:,:,:3].astype(int)-[89,86,101]).sum(2)>=39)
def sample(P):
 q=(P-[576.25,1008.25])*2
 u,v=np.floor(q.T).astype(int);s,t=q.T-[u,v]
 return (1-t)*((1-s)*red[v,u]+s*red[v,u+1])+t*((1-s)*red[v+1,u]+s*red[v+1,u+1])
def minimum(path):
 if path.is_empty:return None
 # An affine path through a bilinear tile gives a quadratic. Split at all
 # sample lines, then check endpoints and all internal stationary points.
 a,b=sh.get_coordinates(path)[[0,-1]]
 knots={0.,1.}
 for start,end,base in zip(a,b,[576.25,1008.25]):
  if start==end:continue
  lo,hi=sorted([start,end])
  for k in range(int((lo-base)*2)+1,int((hi-base)*2)+1):
   t=(base+.5*k-start)/(end-start)
   if 0<t<1:knots.add(t)
 vals=[]
 for s,t in zip(sorted(knots),sorted(knots)[1:]):
  A,B,M=sample(a+(b-a)*np.array([[s],[t],[(s+t)/2]]))
  vals.extend([A,B])
  q=2*(A+B-2*M)
  if q>0 and 0<(u:=(A+q-B)/(2*q))<1:vals.append(A+(B-A-q)*u+q*u*u)
 return round(float(min(vals)),5)
data=[]
for rid in (553,716):
 v=np.array(roads[rid][2]).reshape(-1,2);lane=np.array(profile[rid][3])*.22
 for A,B,w0,w1 in zip(v,v[1:],lane,lane[1:]):
  L=np.linalg.norm(B-A);axis=(B-A)/L;N=axis[::-1]*[-1,1]
  zeta=((x-A[0])*axis[0]+(y-A[1])*axis[1])/L
  off=(x-A[0])*N[0]+(y-A[1])*N[1]
  half=(w0+(w1-w0)*zeta)*.5/.22
  rows,cols=np.where(check&(zeta>=0)&(zeta<=1)&(abs(off)<=half-np.sqrt(2)*.25))
  for j,i in zip(rows,cols):
   center=np.array([x[j,i],y[j,i]])
   p=sh.Point(center);ring=survey.boundary.distance(p)*(1 if survey.contains(p)else -1)
   cell=sh.box(*(center-.25),*(center+.25))
   normal=N*np.sign(off[j,i])
   row=dict(road=rid,x=center[0],z=center[1],townInset=round(ring,6),signedCenter=int(red[j,i]),alpha=int(raw[j,i,3]))
   for tire in (.975,.843):
    start=A+normal*(w0+tire);end=B+normal*(w1+tire);trace=sh.LineString([start,end])
    tangent=(end-start)/np.linalg.norm(end-start);outer=np.array([-tangent[1],tangent[0]])*np.sign(off[j,i])
    gap=(center-start)@outer-.25*np.abs(outer).sum()
    part=trace.intersection(cell)
    halo=trace.intersection(sh.box(*(center-.31696),*(center+.31696)))
    row[str(tire)]=dict(signedClearance=round(gap,6),intersectionM=round(part.length,6),
                        minReturn=minimum(part),minReturnWithJitter=minimum(halo))
   data.append(row)
assert len(data)==18 and all(rec['alpha']==2 for rec in data)
assert [sum(r[str(k)]['signedClearance']<0 for r in data) for k in (.975,.843)]==[3,1]
print(json.dumps(data,indent=2))
