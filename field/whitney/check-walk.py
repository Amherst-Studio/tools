"""Check Harvard's asphalt footpaths in packed 4,7. Run at the project root.
--survey also rereads the archived 2009 landbase. Native traversal is separate.
"""
import argparse, json, sys
from collections import Counter
from pathlib import Path
import numpy as np
import shapely as sh
sys.path[:0]=['scripts/park','scripts']
from packed import readjson,readchunk,triples,unpack
from grade import Heights
if not __debug__:raise RuntimeError('Assertions required')
p=argparse.ArgumentParser()
p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
p.add_argument('--paint-assets',type=Path)
p.add_argument('--grade-assets',type=Path)
p.add_argument('--rules',type=Path)
p.add_argument('--survey',action='store_true')
args=p.parse_args()
def surfaces():
 rows=readjson(Path(__file__).with_name('walk-orig.json'))
 assert [(q['id'],q['type'])for q in rows]==[(6330,'BITUMINOUS'),(6424,'BITUMINOUS')]
 S,N=[np.array(q['p'])for q in rows]
 assert S.shape==(19,2) and N.shape==(24,2)
 if args.survey:
  from amherst_2009 import read
  window=(579,1098,606,995)
  def shape(layer,id):return next(g for i,t,g in read(layer,window) if i==id)
  for row in rows:
   path=shape('SWALK',row['id'])
   assert np.max(abs(sh.get_coordinates(path)[:-1]-row['p']))<.000001
  driveway=shape('DRIVEWAY',2881)
  assert driveway.intersection(sh.Polygon(S)).length>1.418
  street=shape('ROAD',5).intersection(sh.box(575,997,610,1100))
  for arc in [N[5:16],np.vstack([S[8:],S[0]])]:
   assert sh.LineString(arc).difference(street.boundary).length<.000001
 return sh.union_all([sh.Polygon(N[2:19]),sh.Polygon(S)])
expected=surfaces()
world=Path('StreamingAssets/Amherst')
folder=args.assets/world
i,n,_=readjson(folder/'index.bin')['4,7']
raw=unpack(readchunk(folder/'world.bin',i,n))[2]
xyz,col=np.frombuffer(raw,'<f').reshape(2,-1,3,3).astype(float)
zone=sh.box(586,1008.5,599,1095)
ids=col[:,0,0]
near=sh.intersects(sh.polygons(xyz[:,:,[0,2]]),zone)
mask=near&np.isin(ids,[-6,-17,-18,-19,-28,-30,-32])
assert np.all(ids[mask]==-28)
assert np.count_nonzero(mask)==336
first=np.flatnonzero(mask)[0]
assert np.all(mask[first:first+336])
top=xyz[mask];uv=col[mask]
skirt=xyz[first+336:first+612]
assert len(skirt)==276 and np.all(col[first+336:first+612]>0)
plan=top[:,:,[0,2]]
tri=sh.polygons(plan)
foot=sh.union_all(tri)
assert all(g.is_valid and not g.interiors for g in sh.get_parts(foot))
assert len(sh.get_parts(foot))==2
assert abs(foot.area-sh.area(tri).sum())<1.e-9
drift=sh.hausdorff_distance(expected.boundary,foot.boundary)
assert drift<.000070 and expected.symmetric_difference(foot).area<.002
# Every top edge is shared by two faces, or one face and the precise skirt.
def edges(a):return Counter(tuple(sorted((tuple(v),tuple(w))))for t in a for v,w in zip(t,np.roll(t,-1,axis=0)))
t=edges(top);s=edges(skirt)
assert Counter(t.values())=={2:435,1:138}
assert all(s[e]==1 for e,n in t.items() if n==1)
assert abs(sum(np.linalg.norm(np.subtract(a,b)[::2])for (a,b),n in t.items() if n==1)-foot.length)<1e-7
# Check grade at all vertices, both sides of the skirts and the interior
# of every triangle to catch a split spanning a terrain diagonal.
h=Heights(args.grade_assets or args.assets)
h.x0,h.z0=564,999
h.cache=np.array([[h.vertex((10800+564)//3+i,(9300+999)//3+j)for i in range(23)]for j in range(35)])
def ground(q):return h.height(q[...,0],q[...,2])
inside=np.vstack([top.reshape(-1,3),top.mean(axis=1)])
z=inside[:,2]
fade=np.where(z<1049,np.minimum((z-1011)/3,(1035-z)/6),np.minimum((z-1056)/6,(1092-z)/3))
error=np.abs(inside[:,1]-ground(inside)-.012-.023*np.clip(fade,0,1))
assert error.max()<.000015
low=skirt[:,:,1]-ground(skirt)
assert np.all(np.abs(low[low<0]+.012)<.000015) and np.all(low.min(axis=1)<0)
A=np.concatenate((plan,np.ones((len(plan),3,1))),axis=2)
assert np.all(np.linalg.det(A)<-1e-6)
planes=np.linalg.solve(A,np.stack([top[:,:,1],ground(top)],axis=-1))[:,:2]
grade=np.linalg.norm(planes,axis=1).max(axis=0)
extra=np.linalg.norm(planes[:,:,1]-planes[:,:,0],axis=1).max()
assert extra<.0078 and grade[0]<=grade[1]+.00015
u,v=plan[:,:,0]-594,plan[:,:,1]-1047
assert np.max(abs(uv[:,:,1:]-(np.stack((.8*u+.6*v,-.6*u+.8*v),axis=2)/4.75)))<.000020
# Paint is quantized separately. Contact shadow and shoulder are separate
# material codes. Require actual white marks at both measured arcs.
paint=args.paint_assets or args.assets
rules=readjson(args.rules or paint/'Resources/RoadRules.json')
_,_,i,n=next(e for e in rules['index']if e[:2]==[4,7])
k,b=triples(readchunk(paint/world/'paint.bin',i,n),(4,7))
ink=sh.union_all(sh.polygons(b[k==0]))
gaps=[g.distance(ink) for g in sh.get_parts(foot)]
assert all(.080<d<.090 for d in gaps),gaps
assert foot.distance(sh.union_all(sh.polygons(b[k<2])))>.080
print(json.dumps(dict(walkIds=[6424,6330],contact=len(top),skirts=len(skirt),areaM2=foot.area,walkEdgeM=foot.length,
  edgeDriftMM=drift*1000,verticalErrorMM=float(error.max()*1000),maxSlopePct=(grade*100).tolist(),
  maxAddedSlopePct=float(extra*100),paintGapMM=[1000*d for d in gaps],archive=args.survey),indent=2))
