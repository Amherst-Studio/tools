"""Test the four Main/Whitney public walks against survey and packed game arrays."""
import argparse,json,sys
from collections import Counter
from pathlib import Path
import numpy as np,shapely as sh
sys.path[:0]=['scripts/park','scripts']
from packed import readchunk,readjson,unpack,triples
from grade import Heights
if not __debug__:raise RuntimeError('Keep assertions enabled')
p=argparse.ArgumentParser()
p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
p.add_argument('--grade-assets',type=Path)
p.add_argument('--paint-assets',type=Path)
p.add_argument('--rules',type=Path)
p.add_argument('--survey',action='store_true')
a=p.parse_args()
home=Path(__file__).resolve().parent
world=Path('StreamingAssets/Amherst')
w=a.assets/world
paint=a.paint_assets or a.assets
rules=readjson(a.rules or paint/'Resources/RoadRules.json')
cross=readjson(home/'crossings.json')
paths=readjson(home/'walk-orig.json')
assert [q['id'] for q in paths]==[5306,5171,5134,5121]
assert all(q['type']=='BITUMINOUS' for q in paths)
nw,ne,sw,se=[np.array(q['p'])for q in paths]
rings=[nw,ne[4:13],sw[1:20],se]
ref=[sh.Polygon(q)for q in rings]
survey=sh.union_all(ref)
assert abs(survey.area-237.14813877)<.000001
if a.survey:
 from amherst_2009 import read
 window=(480,1620,585,1520)
 saved={i:g for i,k,g in read('SWALK',window)if k=='BITUMINOUS'}
 for row in paths:
  assert np.max(abs(sh.get_coordinates(saved[row['id']])[:-1]-row['p']))<.000001
 road=next(g for i,k,g in read('ROAD',window)if i==5)
 assert road.intersection(survey).area<1e-7
 for contact in [nw[8:15],ne[6:11],sw[3:8],se[8:11]]:
  assert sh.LineString(contact).difference(road.boundary).length<.000001
 drives={i:g for i,k,g in read('DRIVEWAY',window)}
 for i,b in [(2523,2.34728),(2541,1.49940),(2493,1.23477),(2475,.90368)]:
  joint=survey.intersection(drives[i])
  assert abs(joint.length-b)<.00001 and joint.area<1e-9
h=Heights(a.grade_assets or a.assets)
h.x0,h.z0=486,1530
h.cache=np.array([[h.vertex((10800+486)//3+i,(9300+1530)//3+j) for i in range(33)]for j in range(33)])
def ground(q):return h.height(q[...,0],q[...,2])
def edges(a):return Counter(tuple(sorted((tuple(v),tuple(w))))for t in a for v,w in zip(t,np.roll(t,-1,axis=0)))
def shoulder(x,a,b):return np.clip(np.minimum((x-a)/6,(b-x)/6),0,1)
def inspect(k,expected,n,sk,name):
 key=f'3,{k}'
 o,size,_=readjson(w/'index.bin')[key]
 raw=unpack(readchunk(w/'world.bin',o,size))[2]
 xyz,col=np.frombuffer(raw,'<f').reshape(2,-1,3,3).astype(float)
 goal=sh.union_all(expected)
 near=sh.intersects(sh.polygons(xyz[:,:,[0,2]]),goal.buffer(.03))
 floors=np.isin(col[:,0,0],[-6,-17,-18,-19,-28,-30,-32])
 where=np.flatnonzero(near&floors)
 assert len(where)==n and np.all(np.diff(where)==1) and np.all(col[where,:,0]==-28)
 i=where[0]+n
 top=xyz[where]
 skirts=xyz[i:i+sk]
 assert len(skirts)==sk and np.all(col[i:i+sk]>0)
 plan=top[:,:,[0,2]]
 tri=sh.polygons(plan)
 foot=sh.union_all(tri)
 assert len(sh.get_parts(foot))==2 and all(g.is_valid and not g.interiors for g in sh.get_parts(foot))
 assert abs(foot.area-sh.area(tri).sum())<1.e-9
 drift=sh.hausdorff_distance(goal.boundary,foot.boundary)
 assert drift<.000070 and goal.symmetric_difference(foot).area<.0041
 t,s=edges(top),edges(skirts)
 assert set(t.values())=={1,2}
 rims=[edge for edge,v in t.items()if v==1]
 assert len(rims)*2==sk and all(s[e]==1 for e in rims)
 assert abs(sum(np.linalg.norm(np.subtract(a,b)[::2])for a,b in rims)-foot.length)<1e-7
 # Terrain contact checked at all vertices and inside every triangle.
 pts=np.vstack([top.reshape(-1,3),top.mean(axis=1)])
 x,z=pts[:,0],pts[:,2]
 rise=shoulder(x,501,528)+shoulder(x,549,564)+shoulder(z,1542,1569) if k==10 else shoulder(x,501,522)+shoulder(x,540,564)+shoulder(z,1593,1611)
 err=abs(pts[:,1]-ground(pts)-.012-.023*rise)
 assert err.max()<.000015 and rise.min()==0 and rise.max()==1
 low=skirts[:,:,1]-ground(skirts)
 assert np.all(np.abs(low[low<0]+.012)<.000015) and np.all(low.min(axis=1)<0)
 A=np.concatenate((plan,np.ones((len(plan),3,1))),axis=2)
 assert np.max(np.linalg.det(A))<-.00007
 sol=np.linalg.solve(A,np.stack([top[:,:,1],ground(top)],axis=-1))[:,:2]
 grade=np.linalg.norm(sol,axis=1).max(axis=0)
 extra=np.linalg.norm(sol[:,:,1]-sol[:,:,0],axis=1).max()
 assert extra<.004 and grade[0]<grade[1]+.0001
 x,z=plan[:,:,0]-534,plan[:,:,1]-1581
 uv=np.stack((.8*x+.6*z,-.6*x+.8*z),axis=2)/4.75
 assert np.max(abs(uv-col[where,:,1:]))<.000020
 _,_,offset,length=next(q for q in rules['index'] if q[:2]==[3,k])
 tags,b=triples(readchunk(paint/world/'paint.bin',offset,length),(3,k))
 ink=sh.union_all(sh.polygons(b[tags<2]))
 gaps=[g.distance(ink)for g in sh.get_parts(foot)]
 assert all(.098<d<.102 for d in gaps),gaps
 shadow=[round(foot.intersection(sh.union_all(sh.polygons(b[tags==t]))).area,7) for t in [2,3]]
 assert not any(shadow), shadow
 # Confirm actual fitted crossing centerline and flanking trajectories
 # all intersect each landing at the low lift, with no broken contacts.
 u,v,slope=cross[name]['axis']
 spans=[]
 for dz in [-.4,0,.4]:
  run=sh.LineString([[x,v+dz+(x-u)*slope] for x in [u-11,u+11]])
  ends=sorted(sh.get_parts(foot.intersection(run)),key=lambda q:q.bounds[0])
  assert len(ends)==2 and min(e.length for e in ends)>.50
  tips=[ends[0].coords[-1],ends[1].coords[0]]
  for x,z in tips:
   assert (528<x<549 and 1569<z<1584) if k==10 else (522<x<540 and 1584<z<1593)
  spans.append(round(np.linalg.norm(np.subtract(*tips)),4))
 return dict(cell=key,tops=n,skirts=sk,asphaltM2=round(foot.area,6),edgeDriftMM=drift*1000,contactErrorMM=err.max()*1000,
   peakSlopePct=(100*grade).tolist(),addedSlopePct=100*extra,paintGapMM=np.round(1000*np.array(gaps),2).tolist(),shadowM2=shadow,spanM=spans)
print(json.dumps([inspect(10,ref[:2],411,374,'north'),inspect(11,ref[2:],288,292,'south')],indent=2))
