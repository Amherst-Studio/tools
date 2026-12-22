"""BFR2 independent reader. Run at repository root with NumPy and Shapely.
Optional arguments: proposed Assets, BFR2 binary, retained signed Assets for all other inputs.
No generator, player or source subtraction is used to reconstruct positions.
"""
from collections import defaultdict, Counter
from functools import lru_cache
from pathlib import Path
import hashlib, json, struct, sys
import numpy as np
import shapely as sh

if not __debug__: raise SystemExit('BFR2 requires enabled assertions')
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('Unity/Assets')
res=root/'Resources'
reference=Path(sys.argv[3]) if len(sys.argv)>3 else root
geo=reference/'StreamingAssets/Amherst'
side=Path(sys.argv[2]) if len(sys.argv)>2 else res/'BendFronts.bytes'
def sha(b): return hashlib.sha256(b).hexdigest()
historic=Path('scripts/field/stroll/private-streetside.json').read_bytes()
record=Path(__file__).with_name('private-gables.json').read_bytes()
assert sha(record)=='5f24f7ed2ab810c218ce7f9d59f4a6a96910f2284e518c64db882b5a22f7cc09'
assert sha(historic)=='813e961d3988e4f8958fcdca620cc58abb92e119249486147e56f7df59c4a52d'
survey=json.loads(record)
# Keep prior custom addresses and their custom approaches intact.
for resource,sig in dict(Cherry=survey['cherry'],LoopPackets=survey['packets'],
 East='d749d016bed5e96605bdb7384a12a12c46a33071283186e6d73cba58dbc9bf28',
 PorchDistance='b4bf297ca6d5648589c2cfe795171c54d9aa6d376b45460cea851e7c1d212a83',
 Hearth='74b03acac528388ae2dca16b795cff5271d59e9d822c2153f0b5486ece693ab8',
 StrollExtras='a4b6124d241e029c25bb4ff6f8c827b716ed3adade4d706bf3b8727f420bf491',
 StrollStone='9a82342e8096701908e99ae15f46e18e6cb36a85922b3297cce95823e6695d61',
 StrollWalk='045681127ada8cbd350a3ca63ed0b9e1084c290c5b2ba0477fddc3a4d335bd2d').items():
 owner=res if resource in ('Cherry','LoopPackets','East') else reference/'Resources'
 assert sha((owner/(resource+'.bytes')).read_bytes())==sig,resource
ch=np.memmap(res/'Cherry.bytes',dtype='<f4',mode='r',offset=76).reshape(2,-1,3,3)
pk=np.fromfile(res/'LoopPackets.bytes',dtype='<i4')
assert tuple(pk[:3])==(0x3148434c,ch.shape[1],10)
ids=[]; at=3
for i in range(10):
 n=pk[at];at+=1
 ids.append(np.concatenate([np.arange(a,a+c) for a,c in pk[at:at+2*n].reshape(-1,2)]))
 at+=n*2
assert at==len(pk)
# Replay the 3 m active node samples and anisotropic horizon independently.
dem=np.memmap(geo/'survey.bin',dtype='<i2',mode='r').reshape(3900,5500)
patches=np.memmap(geo/'grading.bin',dtype=[('id','<u4'),('mm','<i2',2304)],mode='r')
patch={int(q['id']):q['mm'] for q in patches}
over=json.loads((geo/'overpasses.bin').read_bytes())['vertices']
bridge=dict(zip(over[::2],over[1::2]))
@lru_cache(None)
def grid(x,z):
 u,v=(int(x)+10800)//3,(int(z)+9300)//3
 s,t=u/2,v/2
 i,j=u//2,v//2
 a,b=s-i,t-j
 ground=((1-b)*((1-a)*dem[j,i]+a*dem[j,i+1])+b*((1-a)*dem[j+1,i]+a*dem[j+1,i+1]))*.05-95
 if u+11000*v in bridge:
  return ground+np.floor(.5+bridge[u+11000*v]-ground*1000)*.001
 cell=patch.get(u//48+256*(v//48))
 return ground+(0 if cell is None else int(cell[u%48+48*(v%48)])*.001)
def grade(pts,dx,dz):
 x,z=pts.reshape(-1,2).T
 i,j=np.floor(x/dx).astype(int)*dx,np.floor(z/dz).astype(int)*dz
 a,b=(x-i)/dx,(z-j)/dz
 corners=[np.fromiter((grid(s+l,t+m) for s,t in zip(i,j)),float,len(i)) for l,m in ((0,0),(dx,0),(0,dz),(dx,dz))]
 A,B,C,D=corners
 y=np.where(a+b<=1,A+a*(B-A)+b*(C-A),D+(1-a)*(C-D)+(1-b)*(B-D))
 return (y-(0 if dx==3 else .54)).reshape(pts.shape[:-1])
def area(pts):
 a,b,c=pts.transpose(1,0,2)
 return ((b[:,1]-a[:,1])*(c[:,0]-a[:,0])-(b[:,0]-a[:,0])*(c[:,1]-a[:,1]))*.5
def offsets(key): return .026 if key==-2 else .036
def maxlift(p,w,d):
 probes=np.concatenate([p,(p+np.roll(p,1,1))*.5,p.mean(1,keepdims=True)],axis=1)
 return probes[:,:,1]-grade(probes[:,:,::2],w,d)
sources=defaultdict(list);owners={};entries={};cheeks=[];summary=Counter()
features=json.loads(Path('src/loopfront.json').read_bytes())
features['723.7']=json.loads(Path('scripts/field/bend/lot.json').read_bytes())['lot']
for rec in survey['stats']:
 if rec['owner']!='Cherry': continue
 tag,drive,packet=rec['slot'],rec['drive'],rec['packet']
 key=(drive,tag);a,b=rec['globalFaces'];l,r=rec['packetFaces']
 assert np.array_equal(ids[packet][l:r],np.arange(a,b))
 mesh=ch[:,a:b]
 assert np.all(mesh[1,:,:,0]==tag) and sha(mesh.tobytes())==rec['xyzUVsha256']
 pos=mesh[0].astype(float);plan=pos[:,:,::2]
 A=area(plan)
 assert A.min()>0 and abs(A.sum()-rec['area'])<.000001
 signed=sh.union_all(sh.polygons(plan))
 owners[key]=signed
 assert np.max(np.abs(maxlift(pos,3,3)-offsets(tag)))<.0001
 if tag==-17:
  home=features[str(rec['anchor'][0])]
  point=sh.Point(home['walk']['step'])
  assert home['id']==drive and signed.covers(point) and home['walk']['step']==rec['step']
  entries[drive]=point
  # Exact side-wall start just after the walk. Their drapes use the RGB layer.
  first,last=rec['cheeks'];assert first==r and last-first==2*len(rec['ring'])
  ords=ids[packet][first:last]
  assert np.all(ords==np.arange(b,b+len(ords))) and np.all(ch[1,ords]>0)
  sidepts=ch[0,ords].astype(float).reshape(-1,3)
  lift=sidepts[:,1]-grade(sidepts[:,::2],3,3)
  assert np.max(np.minimum(abs(lift-.036),abs(lift+.039)))<.0001
  cheeks.extend(ords)
 for k,(hx,hz) in enumerate(np.floor(plan.mean(1)/72).astype(int)):
  assert np.all(plan[k]>=72*np.array([hx,hz])) and np.all(plan[k]<=72*np.array([hx+1,hz+1]))
  sources[hx//2,hz//2,hx,hz,tag].append((drive,k+a))
 summary[tag]+=b-a
assert summary=={-2:1262,-17:629} and len(sources)==9 and len(entries)==7
assert len(owners)==13
print('Source check passed.',dict(summary),'tops,',len(cheeks),'RGB cheek faces segregated,',len(entries),'step anchors.')
# Compare rendered children to source triangles by their projected
# centroids. No JS generator or baked trace is used for correspondence.
raw=side.read_bytes();at=8
assert struct.unpack_from('<4sI',raw)==(b'BFR2',14)
def section(tag):
 global at
 size=struct.unpack_from('<i',raw,at)[0];at+=4
 assert size>0 and size%72==0 and size//24<65536
 t=np.frombuffer(raw,dtype='<f4',count=size//4,offset=at).reshape(2,-1,3,3);at+=size
 assert np.isfinite(t).all()
 if tag:assert np.all(t[1,:,:,0]==tag)
 else:assert np.all(t[1]==ch[1,cheeks[0],0])
 return t
axes=[6,12,36];states=[(3,3)]+[(x,z)for z in axes for x in axes]
parts=defaultdict(list);worst=Counter();shared=defaultdict(dict);walls={};near=Counter()
def checktop(row,data):
 cx,cz,hx,hz,tag=row
 names,indices=map(np.asarray,zip(*sources.pop(row)))
 src=ch[:,indices]
 # Respect the source winding, full X/Y/Z/UV bytes, and original owner.
 assert src.tobytes()==data[0].tobytes(),row
 near[tag]+=len(indices)
 xyz=src[0].astype(float);xz=xyz[:,:,::2]
 oldpolys=sh.polygons(xz)
 tree=sh.STRtree(oldpolys)
 original=set(map(tuple,xz.reshape(-1,2)))
 for (w,d),buf in zip(states,data):
  q,uv=buf.astype(float)
  h=q[:,:,::2];x,z=h.transpose(2,0,1)
  assert np.all((x>=hx*72)&(x<=hx*72+72)&(z>=hz*72)&(z<=hz*72+72))
  assert np.all(area(h)>0),(row,w,d)
  if w==d:
   assert np.array_equal(xz,h) and np.array_equal(buf[1],src[1]),(row,w,d)
  assert original.issubset(set(map(tuple,h.reshape(-1,2))))
  diff=abs(maxlift(q,w,d)-offsets(tag)).max()
  worst['contact']=max(worst['contact'],diff)
  assert diff<.0001,(row,w,d,diff)
  # Chronological ownership resolves a quantized sliver whose centroid
  # rounds to a shared edge. Verify each child's full hull independently.
  hit=np.maximum.accumulate(tree.nearest(sh.points(h.mean(1))))
  assert np.array_equal(np.unique(hit),np.arange(len(src[0]))),(row,w,d)
  error=sh.distance(sh.points(h),oldpolys[hit,None]).max()
  worst['drift']=max(worst['drift'],error)
  assert error<.000069,(row,w,d,error)
  for id in np.unique(names):
   select=names[hit]==id
   p=h[select];v=uv[select,:,1:]
   # Unwrap the signed UVs of this one lot, rather than assuming generic
   # paving scale. The walks use absolute UVs, drive grain follows the lip.
   srcxy=xz[names==id].reshape(-1,2)
   D=np.column_stack([srcxy,np.ones(len(srcxy))])
   coeff=np.linalg.lstsq(D,src[1,names==id,:,1:].reshape(-1,2),rcond=None)[0]
   err=np.max(abs((p@coeff[:2]+coeff[2])-v))
   worst['uv']=max(worst['uv'],err)
   assert err<.00006,(id,row,w,d,err)
   parts[int(id),tag,w,d].append(p)
  for X,Y,Z in q.reshape(-1,3):
   if X%72 and Z%72:continue
   mark=(tag,X,Z,w if X%72 else 0,d if Z%72 else 0)
   same=shared[mark].setdefault((hx,hz),Y)
   assert abs(Y-same)<.0001
seen=set()
for _ in range(14):
 row=struct.unpack_from('<5i',raw,at);at+=20
 cx,cz,hx,hz,tag=row
 assert (cx,cz)==(hx//2,hz//2) and row not in seen
 seen.add(row)
 data=[section(tag)for _ in states]
 if tag:checktop(row,data)
 else:walls[hx,hz]=data
assert not sources and near==summary
assert len(parts)==130
geom={}
for (drive,tag,w,d),chunks in parts.items():
 p=np.concatenate(chunks)
 original=owners[drive,tag]
 cover=sh.union_all(sh.polygons(p))
 A=area(p).sum()
 assert abs(A-cover.area)<1e-6,(drive,tag,w,d,A-cover.area)
 delta=cover.symmetric_difference(original).area
 worst['plan']=max(worst['plan'],delta)
 assert delta<.001,(drive,tag,w,d,delta)
 geom[drive,tag,w,d]=cover
 if tag==-17:assert cover.covers(entries[drive]),(drive,w,d)
for witness in json.loads(historic)['shots'][0]['samples'][:2]:
 hit=witness['hits'][0];x,y,z=hit['point']
 assert geom[hit['drive'],-2,6,12].covers(sh.Point(x,z))
 assert abs(grade(np.array([[x,z]]),6,12)[0]+.026-hit['targetY'])<.000015
seam_counts=Counter()
for (tag,x,z,w,d),rows in shared.items():
 if len(rows)<2:continue
 if w==0 and x%72==0:seam_counts[int(x)]+=1
 elif d==0:seam_counts[int(z)]+=1
 assert np.ptp(list(rows.values()))<.0001
assert set(seam_counts)=={648,720,-1080}
print('Top bounds',{k:float(v)for k,v in worst.items()},'Shared stations',dict(seam_counts),'walls',list(walls))
# Unwrap the original 288 vertical panels to distance along each signed
# side and elevation from its lower edge. Recompute heights on every near and
# distant ground diagonal. Only the RGB cheeks gain near cuts.
edge=ch[0,cheeks].astype(float).reshape(-1,2,3,3)
L=edge[:,0,0];H=edge[:,0,1];R=edge[:,0,2];B=edge[:,1,1]
assert np.array_equal(L[:,::2],H[:,::2]) and np.array_equal(B[:,::2],R[:,::2])
segments=sh.linestrings(np.stack([L[:,::2],B[:,::2]],axis=1))
dist=sh.length(segments)
trees=sh.STRtree(segments)
assert {k:len(v[0][0]) for k,v in walls.items()}=={
 (8,-15):322,(8,-16):358,(9,-16):284,(10,-15):320,(10,-16):60}
original=set(t.tobytes()for t in ch[0,cheeks].reshape(-1,3))
actual=set(t.tobytes()for data in walls.values()for t in data[0][0].reshape(-1,3))
assert original<=actual,len(original-actual)
mm=.0001
for s,(w,d) in enumerate(states):
 for (hx,hz),data in walls.items():
  x,y,z=data[s][0].transpose(2,0,1)
  assert np.all((x>=hx*72)&(x<=hx*72+72)&(z>=hz*72)&(z<=hz*72+72))
 pts=np.concatenate([v[s][0]for v in walls.values()]).astype(float)
 q=pts[:,:,::2]
 idx=trees.nearest(sh.points(q.mean(1)))
 assert len(set(idx))==288
 err=sh.distance(sh.points(q),segments[idx,None]).max()
 assert err<.000069,(s,err)
 worst['wall_xz']=max(worst['wall_xz'],err)
 u=(B-L)[idx,::2]/dist[idx,None]
 along=((q-L[idx,None,::2])*u[:,None,:]).sum(2)
 rel=pts[:,:,1]-grade(q,w,d)+.039
 plane=np.stack([along,rel],axis=2)
 signedArea=area(plane)
 bad=signedArea<=0
 if bad.any(): print('Inverted panel',s,idx[bad],signedArea[bad])
 assert not bad.any()
 covered=np.bincount(idx,weights=signedArea,minlength=288)/dist
 span=np.max(abs(covered-.075))
 worst['wall_span']=max(worst['wall_span'],span)
 excess=max(-rel.min(),rel.max()-.075)
 worst['wall_y']=max(worst['wall_y'],excess)
 assert span<mm and excess<mm,(s,span,excess)
 lift=maxlift(pts,w,d)
 interp=np.concatenate([rel,(rel+np.roll(rel,1,1))*.5,rel.mean(1,keepdims=True)],axis=1)
 worst['wall_contact']=max(worst['wall_contact'],abs(lift-interp+.039).max())
 assert worst['wall_contact']<mm
 for i in np.unique(idx):
  sel=idx==i
  assert rel[sel].max()>.075-mm and rel[sel].min()<mm
print('Vertical panel bounds',{k:float(v)for k,v in worst.items()})
# Independently require both x720 endings, with their original top UVs
# and a 16 cm downward bias below the worst of all active horizon grids.
for slot,segmentCount,metres,stations in [
    (-17,2,3.4,[-1117.311157,-1116.,-1115.500488]),
    (-2,1,4.93,[-1124.265259,-1123.330688])]:
 row=next(r for r in survey['stats'] if r['drive']==1090 and r['slot']==slot)
 a,b=row['globalFaces']
 v=ch[0,a:b].astype(float).reshape(-1,3)
 points=np.unique(v[v[:,0]==720],axis=0)
 assert points.shape==(segmentCount+1,3)
 upper=points[np.argsort(points[:,2])]
 assert np.max(abs(upper[:,2]-stations))<.000001
 for sign in [1,-1]:
  buf=section(slot);q,uv=buf.astype(float)
  assert q.shape==(segmentCount*2,3,3) and np.all(q[:,:,0]==720)
  n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
  assert np.all(sign*n[:,0]>0)
  Q=np.unique(q.reshape(-1,3),axis=0)
  assert len(Q)==len(stations)*2 and np.array_equal(np.unique(Q[:,2]),upper[:,2])
  for top in upper:
   pair=Q[Q[:,2]==top[2]]
   assert len(pair)==2 and np.array_equal(pair[1],top)
   bottom=min(grade(top[None,::2],w,d)[0]for w,d in states[1:])-.16
   assert abs(pair[0,1]-bottom)<.000002
   original=ch[1,a:b].reshape(-1,3)[(v==top).all(1)]
   assert np.all(original==original[0])
   expected=float(original[0,1])+(top[1]-pair[0,1])/metres
   assert np.max(abs(expected-uv[(q==pair[0]).all(2)][:,1]))<.00005
   assert np.all(uv[(q==pair[1]).all(2)]==original[0])
   assert np.all(uv[(q==pair[0]).all(2)][:,2]==original[0,2])
  shell=sh.union_all(sh.polygons(q[:,:,1:]))
  assert abs(shell.area-sum(abs(n[:,0]))/2)<1e-8 and shell.geom_type=='Polygon' and not shell.interiors
  if sign==1:ref=shell
  else:assert ref.equals(shell)
assert at==len(raw)
# The overhanging driveway of site 1083 remains owned by SXR1. Reunite
# its footprint here only for testing all seven private joins. Six historical
# lots overlap deliberately. The new 1090 and 2454 pair instead shares a
# surveyed polyline, so require the whole common boundary and zero overlap.
s=(reference/'Resources/StrollExtras.bytes').read_bytes()
assert struct.unpack_from('<4sI',s)==(b'SXR1',5)
q=8;other=defaultdict(list)
for _ in range(5):
 tag=struct.unpack_from('<5i',s,q)[4];q+=20
 for w,d in states:
  length=struct.unpack_from('<I',s,q)[0];q+=4
  if tag==-2:
   xyz=np.frombuffer(s,dtype='<f4',count=length//8,offset=q).reshape(-1,3,3).astype(float)
   other[w,d].append(xyz[:,:,::2])
  q+=length
for w,d in states:geom[1083,-2,w,d]=sh.union_all(sh.polygons(np.concatenate(other[w,d])))
steps=[];joints=[]
for drive,step in entries.items():
 for w,d in states:
  path=geom[drive,-17,w,d]
  join=geom[drive,-2,w,d].intersection(path).area
  if w==3:prior=join
  assert path.covers(step) and abs(join-prior)<.0005,(drive,w,d,join,prior)
  dist=path.boundary.distance(step)
  # Town wall-referenced landing depth in entry.mjs is .720 m.
  # The other six homes keep the original .80 m lower bound.
  if drive==1090:
   assert abs(dist-.720)<.0001,(w,d,dist)
   edge=sh.line_merge(path.boundary.intersection(geom[drive,-2,w,d].boundary))
   surveyEdge=sh.LineString(features['723.7']['walk']['ring'][13:17])
   assert edge.geom_type=='LineString' and join==0 and abs(edge.length-2.244638)<.000001
   assert edge.hausdorff_distance(surveyEdge)<.0001,(w,d,edge)
  else:
   assert dist>.80
   joints.append(join)
  steps.append(dist)
assert len(steps)==70 and len(joints)==60 and min(joints)>.04
print('Seven step anchors and driveway ties, all 10 surfaces. Minimum inboard m, prior minimum overlap m², 1090 shared joint m:',min(steps),min(joints),edge.length)
print('BFR2 exact near, 9 drapes, 288 full cheek panels, 2454/1090 closures and custom links pass.',sha(raw))
