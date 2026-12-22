"""Check SWL1 against actual signed walk faces, grade and terrain seams.
Run at the repo root. Optional pack root contains Unity/Assets. A second
argument can override the walk sidecar path during staging.
"""
from collections import defaultdict,Counter
from functools import lru_cache
import zlib
import sys, json, hashlib, struct
from pathlib import Path
import numpy as np
import shapely as sh

root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
res=root/'Unity/Assets/Resources'
grades=Path('Unity/Assets/StreamingAssets/Amherst')
if (root/grades/'grading.bin').is_file(): grades=root/grades
side=Path(sys.argv[2]) if len(sys.argv)>2 else res/'StrollWalk.bytes'
pr=side.read_bytes()
assert struct.unpack_from('<4sI',pr)==(b'SWL1',10)
survey=np.memmap(grades/'survey.bin',dtype='<i2',mode='r').reshape(3900,5500)
patches=np.memmap(grades/'grading.bin',dtype=[('k','<u4'),('y','<i2',2304)],mode='r')
repairs={int(q['k']):q['y'] for q in patches}
over=json.loads((grades/'overpasses.bin').read_bytes())['vertices']
ramps=dict(zip(over[::2],over[1::2]))

# Every far grid node is an exact survey sample. Replay the streamed
# millimetre corrections, then the horizon's two independent plane slopes.
@lru_cache(None)
def node(x,z):
 u,v=(x+10800)//3,(z+9300)//3
 assert u%2==0 and v%2==0
 key=(u//48)+256*(v//48)
 grade=repairs.get(key)
 if u+11000*v in ramps: return round(ramps[u+11000*v])/1000
 return survey[v//2,u//2]*.05-95+(int(grade[(u%48)+48*(v%48)])*.001 if grade is not None else 0)

def distance(p,dx,dz):
 x,y,z=p.T
 a,b=np.floor_divide(x,dx).astype(int)*dx,np.floor_divide(z,dz).astype(int)*dz
 u,v=(x-a)/dx,(z-b)/dz
 A,B,C,D=[np.array([node(i+sx,j+sz) for i,j in zip(a,b)]) for sx,sz in ((0,0),(dx,0),(0,dz),(dx,dz))]
 return y+.54-np.where(u+v<=1,A+(B-A)*u+(C-A)*v,D+(B-D)*(1-v)+(C-D)*(1-u))

# Source records in frontage order and areas measured from actual near faces.
runs={3:[(2458,690,104.860800)],4:[
 (2458,262,54.527929),(2445,837,76.139857),(2446,125,15.060542),
 (2434,550,63.936278),(2451,368,61.764415),(2431,101,19.256458),
 (2450,469,50.119543),(2433,281,52.253746),(2442,137,14.702052)],
 5:[(2433,130,20.049459),(2442,103,12.775311)]}

def area(p):
 diff=p[:,1:]-p[:,:1]
 return (diff[:,0,2]*diff[:,1,0]-diff[:,0,0]*diff[:,1,2])*.5

sources=defaultdict(list)
index=json.loads((grades/'index.bin').read_bytes())
with (grades/'world.bin').open('rb') as world:
 for cx,records in runs.items():
  at,length,n=index[f'{cx},-8']
  world.seek(at)
  blob=zlib.decompress(world.read(length))
  assert len(blob)==n
  header=struct.unpack_from('<I',blob)[0]+4+288*288*4
  tile=np.frombuffer(blob,dtype='<f4',offset=header).reshape(2,-1,3,3)
  selected=np.flatnonzero(tile[1,:,0,0]==-28)
  seq=np.split(selected,1+np.flatnonzero(np.diff(selected)!=1))
  if cx==3: seq=seq[-1:]
  assert len(seq)==len(records)
  for ids,(walk,size,expected) in zip(seq,records):
   assert len(ids)==size and abs(area(tile[0,ids].astype(float)).sum()-expected)<1e-6
   for i in ids:
    pts=tile[0,i].astype(float)
    ix,iz=np.floor(pts.mean(0)[::2]/72).astype(int)
    assert np.all(pts[:,::2]>=[ix*72,iz*72]) and np.all(pts[:,::2]<=[ix*72+72,iz*72+72])
    sources[cx,-8,ix,iz].append((walk,tile[:,i]))

offset=8
def section():
 global offset
 n=struct.unpack_from('<I',pr,offset)[0]
 assert n and n%72==0
 q=np.frombuffer(pr,dtype='<f4',offset=offset+4,count=n//4).reshape(2,-1,3,3)
 offset+=n+4
 assert np.all(np.isfinite(q)) and np.all(q[1,:,:,0]==-28)
 return q

seams=defaultdict(dict)
areas=Counter()
worst=Counter()
near=0
allfaces=defaultdict(set)
counts=[]
axes=[6,12,36]
for _ in range(10):
 row=struct.unpack_from('<4i',pr,offset)
 offset+=16
 cx,cz,hx,hz=row
 records=sources.pop(row)
 ids=np.array([wid for wid,_ in records])
 src=np.stack([q for _,q in records],axis=1)
 pts=src[0].astype(float)
 oldareas=area(pts)
 uid=np.unique(ids)
 sourcepolys=sh.polygons(pts[:,:,[0,2]])
 # Use spatial lookup independent of the JS clipping algorithm. An owner
 # must contain its child's centroid and the original ordering must survive.
 tree=sh.STRtree(sourcepolys)
 targets={wid:sh.union_all(sourcepolys[ids==wid]) for wid in uid}
 original=set(map(tuple,pts[:,:,[0,2]].reshape(-1,2)))
 for dz in axes:
  for dx in axes:
   buf=section()
   q,uv=buf.astype(float)
   counts.append(len(q))
   assert np.all(area(q)>0)
   if dx==dz:
    assert np.array_equal(buf[1],src[1]) and np.array_equal(q[:,:,::2],pts[:,:,::2])
   x,y,z=q.transpose(2,0,1)
   assert np.all((hx*72<=x)&(x<=hx*72+72)&(hz*72<=z)&(z<=hz*72+72))
   uvref=np.stack([(.8*x+.6*z)/4.75,(-.6*x+.8*z)/4.75],axis=-1)
   worst['uv']=max(worst['uv'],abs(uvref-uv[:,:,1:]).max())
   probes=np.concatenate([q,q.mean(axis=1,keepdims=True),(q+np.roll(q,1,axis=1))/2],axis=1)
   worst['lift']=max(worst['lift'],abs(distance(probes.reshape(-1,3),dx,dz)-.031).max())
   keys=q[:,:,[0,2]]
   missing=original-set(map(tuple,keys.reshape(-1,2)))
   assert not missing,(row,dx,dz,missing)
   probe=sh.points(keys.mean(1))
   # A rounded sliver can have its centroid on the opposite side
   # of a shared edge. Resolve ties using the signed source order and
   # require every child corner to remain in its exact parent's footprint
   # to within one half-ULP on each world axis (69 micrometres radial).
   owner=np.maximum.accumulate(tree.nearest(probe))
   childids=ids[owner]
   assert set(owner)==set(range(len(ids))), (row,dx,dz,len(ids),len(set(owner)))
   polys=sh.polygons(keys)
   drift=np.max(sh.distance(sh.points(keys),sourcepolys[owner,None]))
   worst['drift']=max(worst['drift'],drift)
   for wid in uid:
    subset=polys[childids==wid]
    ref=targets[wid]
    t=sh.union_all(subset)
    areas[wid,dx,dz]+=area(q[childids==wid]).sum()-oldareas[ids==wid].sum()
    worst['outside']=max(worst['outside'],t.symmetric_difference(ref).area)
   for face in keys:
    k=tuple(sorted(map(tuple,face)))
    assert k not in allfaces[dx,dz]
    allfaces[dx,dz].add(k)
   for a,b,c in q[(x%72==0)|(z%72==0)]:
    key=(a,c,dx if a%72 else 0,dz if c%72 else 0)
    assert b==seams[key].setdefault(row,b)
 if (cx,cz)!=(hx//2,hz//2):
  assert np.array_equal(section(),src)
  near+=len(src[0])
assert not sources and near==39 and offset==len(pr)
shared=Counter()
for (x,z,dx,dz),matches in seams.items():
 if len(matches)>1:
  assert len(set(matches.values()))==1
  shared[x if dx==0 else z]+=1
assert shared=={576:21,648:27,720:72,-1080:45}
assert sum(counts)==42333
worst['area']=max(abs(n) for n in areas.values())
assert worst['uv']<.00005 and worst['drift']<.000069 and worst['lift']<.00001
assert worst['outside']<.001 and worst['area']<.001
assert len(areas)==81
print('SWL1 4053 original tops, 10 buckets, 9 grades, 42333 far faces, 39 original overhangs.')
print('Exact shared seam heights by axis', {int(k):v for k,v in shared.items()})
print('Maximum plan area and symmetric difference m², UV, point drift m, lift residual m')
print(' '.join(f'{worst[k]:.9g}' for k in ('area','outside','uv','drift','lift')))
print('SWL1 sha256',hashlib.sha256(pr).hexdigest())
