from fabric3 import *
from roads3 import circle
from fixtures import edge as roadside
from collections import defaultdict
def rotaries():
 # Collect complete directed cycles even where a ring crosses many way IDs.
 paths={tuple(q[:2]):np.array(q).reshape(-1,2) for i,(_,_,q) in enumerate(roads) if i in circle}
 while paths:
  start,points=paths.popitem()
  while tuple(points[-1])!=start and tuple(points[-1]) in paths:
   points=np.concatenate([points,paths.pop(tuple(points[-1]))[1:]])
  if tuple(points[-1])==start and len(points)>3:
   yield poly(points)
def debris(t,keys,ix,mat,p):
 ids=np.flatnonzero(mat==-6)
 gr,code=components(p[ids])
 capids=np.flatnonzero((mat==-14)&(t[1,:,0,1]==np.float32(.01))&(t[1,:,0,2]==np.float32(.12)))
 verts=np.rint(p[capids].reshape(-1,2)*1000).astype('i8')
 touches=np.isin(code,verts[:,0]*100000000+verts[:,1]).any(1)
 area=np.abs(np.linalg.det(p[:,1:]-p[:,:1]))*.5
 center=p.mean(1)
 rot=np.zeros(len(p),bool)
 for q in rotaries():
  if q.area<1:continue
  x,y,u,v=q.bounds
  sel=np.flatnonzero(((center>[x,y])&(center<[u,v])).all(1))
  # No path to the centre. A crosswalk across an arm does not access the island.
  if not len(sel) or any(q.distance(poly([a,a+[.01,0],a+[0,.01]]))<.02 for _,xx,yy,tags in survey['points'] if tags.get('highway')=='crossing' and x<xx<u and y<yy<v for a in [np.array([xx,yy])]):continue
  for i in sel:
   a=center[i]
   if q.distance(poly([a,a+[.01,0],a+[0,.01]]))<.02:rot[i]=True
  local=sel[rot[sel]]
  if np.any(mat[local]==-6):yield 'ring',q.center,local
 for inds in batches(gr):
  if not touches[inds].any():continue
  subset=ids[inds]
  if rot[subset].any():continue
  pos=p[subset]
  # A small cut-off top or a strip too narrow to form a usable path.
  length=np.linalg.norm(np.ptp(pos,axis=(0,1)))
  if area[subset].sum()<=5 or (area[subset].sum()<=18 and area[subset].sum()<length*1.26):
   # What a cut leaves over lies beside the street. A strip that reaches
   # further is the edging of a terrace and stays, also with a cut end.
   if max(roadside(q,4)[0] for q in pos.reshape(-1,2))>4:continue
   yield 'shard',pos.mean((0,1)),subset
def ends(t,sel,curb=False):
 v=t[0,sel];uv=t[1,sel,:,1:]
 pts=v[:,:,[0,2]]
 a,b,c=np.moveaxis(pts,1,0)
 nz=(b[:,1]-a[:,1])*(c[:,0]-a[:,0])-(b[:,0]-a[:,0])*(c[:,1]-a[:,1])
 # transverse edges have constant U, and both triangles of a panel use
 # the same seam (including terrain fan splits).
 mask=(np.abs(uv[:,:,0]-np.roll(uv[:,:,0],-1,1))<.00001)&(nz[:,None]>1.e-7)
 if curb:mask&=(np.abs((uv[:,:,1]*4-.008)/.984%1-.551)<.07)|(np.abs((uv[:,:,1]*4-.008)/.984%1-.878)<.07)
 else:mask&=abs(uv[:,:,0]*2-np.round(uv[:,:,0]*2))<.00001
 i,j=np.where(mask)
 a=v[i,j];b=v[i,(j+1)%3]
 if curb:
  ok=abs(np.linalg.norm((b-a)[:,[0,2]],axis=1)-.248)<.07
  a=a[ok];b=b[ok]
 def code(p):
  p=np.rint(p*1000).astype('i8')
  return p[:,0]*100000000+p[:,2]
 ca,cb=code(a),code(b)
 pairs=np.column_stack([np.minimum(ca,cb),np.maximum(ca,cb)])
 _,idx,n=np.unique(pairs,axis=0,return_index=True,return_counts=True)
 keep=idx[n==1]
 chains={ca[i]:i for i in keep}
 last=set(cb[keep])
 for k in sorted(chains.keys()-last):
  i=chains[k];start=a[i];end=b[i]
  while cb[i] in chains:
   j=chains[cb[i]]
   u=(end-start)[[0,2]];v=(b[j]-a[j])[[0,2]]
   if u@v<.998*np.linalg.norm(u)*np.linalg.norm(v):break
   i=j;end=b[i]
  yield np.array([start,end],float)
def gaps(t,keys,ix,mat,p,curb=False):
 ends0=np.array(list(ends(t,np.flatnonzero(mat==(-14 if curb else -6)),curb)))
 if not len(ends0):return
 xy=ends0[:,:,[0,2]];a,b=xy.transpose(1,0,2)
 # A pair of stone ramps meeting the terrain at both ends is a level
 # opening. Never infer this from distance alone or from just one end.
 if curb:flush=np.max(np.abs(ends0[:,:,1]-height(xy,False)),axis=1)<.001
 length=np.linalg.norm(a-b,axis=1)
 m0=(a+b)*.5;dirs=(b-a)[:,::-1]*[-1,1]/length[:,None]
 grid0=defaultdict(list)
 for i,(x,y) in enumerate(np.floor(m0/10).astype(int)):grid0[x,y].append(i)
 matches=[]
 for i,(x,y) in enumerate(np.floor(m0/10).astype(int)):
  if not curb and not 1.32<length[i]<2.65:continue
  seq=[j for u in range(x-1,x+2)for v in range(y-1,y+2)for j in grid0[u,v] if j>i]
  if not seq:continue
  jj=np.array(seq);v=m0[jj]-m0[i];d=np.linalg.norm(v,axis=1)
  for j,dist in zip(jj[(d>.025)&(d<10.1)&(v@dirs[i]>.48*d)&(dirs[jj]@dirs[i]<.14)],d[(d>.025)&(d<10.1)&(v@dirs[i]>.48*d)&(dirs[jj]@dirs[i]<.14)]):
   if curb and flush[i] and flush[j]:continue
   if abs(length[i]-length[j])>.45 or (m0[i]-m0[j])@dirs[j]<.48*dist:continue
   mid=(m0[i]+m0[j])*.5
   if dist>=8 and (dirs[i]-dirs[j])@(m0[j]-m0[i])<1.90*dist:continue
   if dist>2.3 and (dirs[i]-dirs[j])@(m0[j]-m0[i])<1.63*dist:continue
   shape=poly([a[i],b[i],a[j],b[j]])
   if not valid(shape.p) or shape.area<.012:continue
   # Leave roads and driveway mouths open.
   if any((shape&ribbon(k,.08)).area>.0001 for k in nearby(shape.bounds[:2],shape.bounds[2:]) if R[k] not in omit):continue
   matches.append((dist,i,j,mid))
 used=set()
 for d,i,j,mid in sorted(matches):
  if i in used or j in used:continue
  used.update([i,j])
  yield 'curb_gap' if curb else 'walk_gap',mid,np.array([ends0[i],ends0[j,::-1]])
