"""Verify all four fitted public walks over all 144 published outer-ring poses."""
import sys,json,struct,hashlib,itertools
from pathlib import Path
import numpy as np,shapely as sh
sys.path[:0]=['scripts/park']
from packed import readchunk,readjson,unpack,triples
from grade import Heights
if not __debug__:raise RuntimeError('Keep assertions enabled')
root=Path('Unity/Assets')
stream=root/'StreamingAssets/Amherst'
script=Path('scripts/field/junction')
packet=Path(sys.argv[1])if len(sys.argv)>1 else root/'Resources/JunctionWalks.bytes'
data=packet.read_bytes()
assert struct.unpack_from('<4sI',data)==(b'JWL1',2)
index=readjson(stream/'index.bin')
rules=readjson(root/'Resources/RoadRules.json')
paths=readjson(script/'walk-orig.json')
nw,ne,sw,se=[np.array(q['p']) for q in paths]
ref=[sh.Polygon(p)for p in [nw,ne[4:13],sw[1:20],se]]
h=Heights(root)
h.x0,h.z0=480,1512
h.cache=np.array([[h.vertex((10800+h.x0)//3+i,(9300+h.z0)//3+j)for i in range(40)]for j in range(40)])
def shoulder(x,a,b):return np.clip(np.minimum((x-a)/6,(b-x)/6),0,1)
def lift(x,z,k):
 rise=shoulder(x,501,528)+shoulder(x,549,564)+shoulder(z,1542,1569) if k==10 else shoulder(x,501,522)+shoulder(x,540,564)+shoulder(z,1593,1611)
 return .012+.023*rise
# Independent reproduction of the runtime ridge triangles. Use observer
# centres (not baked walk keys) to reconstruct the 6 and 12 m lattice.
axis=np.r_[np.arange(-1296,-504,12),np.arange(-504,505,6),np.arange(516,1297,12)]
def ridge(x,z,center):
 i,j=144*np.array(center)+72
 X,Z=axis+i,axis+j
 u,v=np.searchsorted(X,x,side='right'),np.searchsorted(Z,z,side='right')
 a,b,c,d=X[u-1],X[u],Z[v-1],Z[v]
 t,s=(x-a)/(b-a),(z-c)/(d-c)
 def vertex(a,b):return np.float32(np.float32(h.height(a,b))-np.float32(.54)).astype('f8')
 A,B,C,D=vertex(a,c),vertex(b,c),vertex(a,d),vertex(b,d)
 return np.where(t+s<=1,A*(1-t-s)+B*t+C*s,D*(t+s-1)+B*(1-s)+C*(1-t))
def points(top):
 return np.vstack([top.reshape(-1,3),top.mean(axis=1),((top+np.roll(top,1,axis=1))*.5).reshape(-1,3)])
def inspect(k,grid,vert,idx):
 goal=sh.union_all(ref[2*(k-10):2*(k-9)])
 offset,length,_=index[f'3,{k}']
 raw=unpack(readchunk(stream/'world.bin',offset,length))[2]
 xyz,col=np.frombuffer(raw,'<f').reshape(2,-1,3,3).astype(float)
 near=xyz[(col[:,0,0]==-28)&sh.intersects(sh.polygons(xyz[:,:,[0,2]]),goal.buffer(.03))]
 assert len(near)==(411 if k==10 else 288)
 actual=sh.union_all(sh.polygons(near[:,:,[0,2]]))
 assert np.all(idx<len(vert)) and len(np.unique(idx))==len(vert)
 assert np.isfinite(vert).all()
 x,y,z,u,v=vert.T
 assert abs((.8*(x-534)+.6*(z-1581))/4.75-u).max()<1e-6
 assert abs((-.6*(x-534)+.8*(z-1581))/4.75-v).max()<1e-6
 top=vert[idx,:3]
 plan=top[:,:,[0,2]]
 normal=(plan[:,1]-plan[:,0])*(plan[:,2,::-1]-plan[:,0,::-1])
 area=normal[:,0]-normal[:,1]
 assert np.all(area>0)
 tri=sh.polygons(plan)
 foot=sh.union_all(tri)
 assert len(sh.get_parts(foot))==2 and all(g.is_valid and not g.interiors for g in sh.get_parts(foot))
 assert abs(foot.area-sh.area(tri).sum())<1e-9
 drift=sh.hausdorff_distance(goal.boundary,foot.boundary)
 change=sh.hausdorff_distance(actual.boundary,foot.boundary)
 assert drift<.000070 and change<.000125
 assert goal.symmetric_difference(foot).area<.0045
 _,_,a,b=next(q for q in rules['index'] if q[:2]==[3,k])
 tags,raw=triples(readchunk(stream/'paint.bin',a,b),(3,k))
 ink=sh.union_all(sh.polygons(raw))
 gap=[g.distance(ink)for g in sh.get_parts(foot)]
 assert all(.098<g<.102 for g in gap)
 px,py,pz=points(top).T
 nx,ny,nz=points(near).T
 expected=lift(px,pz,k)
 errors=[];shifts=[];naive=[]
 for i,j in itertools.product(range(-5,6),repeat=2):
  if (int(abs(i)>3)+2*int(abs(j)>3))!=grid:continue
  observer=(3+i,k+j)
  d=py-ridge(px,pz,observer)
  errors.append(float(abs(d-expected).max()))
  shifts.append(h.height(px,pz)+expected-py)
  naive.append(ny-ridge(nx,nz,observer))
 assert max(errors)<.000025
 assert len(errors)==(16 if grid==3 else 28)
 return dict(owner=f'3,{k}',grid=grid,poses=len(errors),vertices=len(vert),triangles=len(top),areaM2=round(foot.area,6),
  planErrorMM=round(drift*1000,5),nearToFarMM=round(change*1000,5),heightErrorMM=round(max(errors)*1000,5),
  paintedGapMM=[round(g*1000,3)for g in gap],dropM=np.round([np.min(shifts),np.max(shifts)],4).tolist(),
  undrapedClearanceM=np.round([np.min(naive),np.max(naive)],4).tolist())
records=[]
pos=8
for k in (10,11):
 for grid in (1,2,3):
  i,j,p,q,g,slot,n,order=struct.unpack_from('<8H',data,pos);pos+=16
  assert (i,j,p,q,g,slot)==(3,k,*[r['id']for r in paths[2*(k-10):2*(k-9)]],grid,30)
  v=np.frombuffer(data,dtype='<f4',count=n*5,offset=pos).reshape(n,5).astype(float);pos+=n*20
  idx=np.frombuffer(data,dtype='<u2',count=order,offset=pos).reshape(-1,3);pos+=order*2
  records.append(inspect(k,grid,v,idx))
assert pos==len(data)
print(json.dumps(dict(sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),records=records),indent=2))
