"""Plan mesh changes from measured components, then repack only touched tiles."""
from panels3 import *
from fixtures import edge as roadside
from markings import lanes,line
median=dict(surveyholes())['3.273'].buffer(-.47,5).buffer(.47,5)
assert 36<median.area<36.3
for j in nearby(median.bounds[:2],median.bounds[2:]):
 for ab in lanes(j):assert median.distance(line(ab))>3.2
def island_ok(args):
 t,_,_,mat,p=args
 s=(np.abs(p.mean(1)-median.center)<14).all(1)
 rise=t[0,s,:,1]-height(p[s],False)
 up=np.linalg.det(p[s,1:]-p[s,:1])<0
 curb=merge(poly(a)for a in p[s][up&(mat[s]==-14)&(rise.min(1)>.09)])
 fill=merge(poly(a)for a in p[s][up&(mat[s]==-6)&(rise.min(1)>.09)])
 rim=median-median.buffer(-.19)
 return (rim-curb).area<.01 and (median.buffer(-.22)-fill).area<.01 and any(len(r)==2 and (poly(*r)&rim).area>rim.area-.01 for r in curb.buffer(.002).rings())
def extra(args):
 t,keys,ix,mat,p=args
 center=p.mean(1)
 area=np.abs(np.linalg.det(p[:,1:]-p[:,:1]))*.5
 ids=np.flatnonzero(mat==-6)
 gr,_=components(p[ids])
 grid=defaultdict(list)
 for i,(x,y) in enumerate(np.floor(center[ids]/10).astype(int)):grid[x,y].append(i)
 for ii in batches(gr):
  rows=ids[ii];a=area[rows].sum()
  if a>8 or a<.02:continue
  point=center[rows].mean(0);x,y=np.floor(point/10).astype(int)
  idx=np.array([j for u in range(x-1,x+2)for v in range(y-1,y+2) for j in grid[u,v] if gr[j]!=gr[ii[0]]],int)
  if not len(idx):continue
  tri=p[rows];q=merge(poly(r) for r in tri)
  other=p[ids[idx]];sel=((other.max(1)>tri.min((0,1)))&(other.min(1)<tri.max((0,1)))).all(1)
  if sel.any():
   overlap=(q&merge(poly(v) for v in other[sel])).area
   if overlap>.055:yield point,rows,overlap,a
def stray(args):
 t,keys,ix,mat,p=args
 ids=np.flatnonzero(mat==-14)
 gr,code=components(p[ids])
 caps=(t[1,ids,0,1]==np.float32(.01))&(t[1,ids,0,2]==np.float32(.12))
 area=np.abs(np.linalg.det(p[:,1:]-p[:,:1]))*.5
 for ii in batches(gr):
  if not caps[ii].any():continue
  r=ids[ii]
  if .005<area[r].sum()<1 and np.ptp(p[r],axis=(0,1)).max()<3:
   yield 'stub',p[r].mean((0,1)),r
def below(args):
 t,keys,ix,mat,p=args
 ids=np.flatnonzero(mat>0)
 for r in ids.reshape(-1,30):
  mid=p[r[:2]].mean((0,1))
  for j in nearby(mid,mid):
   if not carriageway(R[j]):continue
   u=np.clip((mid-A[j])@U[j]/L[j],0,1)
   gap=H[j,0]+u*(H[j,1]-H[j,0])-math.dist(mid,A[j]+u*V[j])
   if gap>1.2:
    yield 'grate',mid,r
    break
 # Low risers can project just 9 mm through the asphalt. Look for
 # independent stones that have no top and penetrate the lane at any height.
 ids=np.flatnonzero(mat==-14)
 gr,_=components(p[ids])
 v=t[0,ids]
 normal=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])
 has_top=normal[:,1]>.40*np.linalg.norm(normal,axis=1)
 for ii in batches(gr):
  if has_top[ii].any():continue
  r=ids[ii];a=p[r];mid=a.mean((0,1))
  if not any(carriageway(R[j]) for j,_ in matching(a,.42)):continue
  rise=v[ii,:,1]-height(a,False)
  if rise.max()<.002 or rise.min()>.25:continue
  if any(q.distance(line([mid,mid+[.001,0]]))<.05 for q in localislands(mid,mid)):continue
  yield 'riser',mid,r
def checkworld(args):
 t,keys,ix,mat,p=args
 if not island_ok(args):yield 'median',median.center,[]
 defects=list(debris(*args))
 for pt,rows,ov,area in extra(args):
  if ov<.25*area or any(np.intersect1d(rows,i).size for _,_,i in defects):continue
  # Do not remove legitimate low aprons and tactile approaches.
  if (t[0,rows,:,1]-height(p[rows],False)).min()>.105:
   defects.append(('shard',pt,rows))
 defects.extend(stray(args))
 defects.extend(below(args))
 yield from defects
 omit0=np.zeros(len(p),bool)
 for _,_,idx in defects:omit0[idx]=True
 # Exclude drives even where they are too small to be in routes.bin.
 drives=[np.array(q).reshape(-1,2)for _,kind,q in read(w/'map.json')['roads'] if kind==-1]
 blocked=[(v.min(0),v.max(0),v)for v in drives]
 def drive(q):
  x,y,a,b=q.bounds
  return any(line(np.array([l,r])).distance(q)<.25 for (i,j),(u,v),pts in blocked if i<a+.25 and j<b+.25 and u>x-.25 and v>y-.25 for l,r in zip(pts,pts[1:]))
 active0=mat.copy();active0[omit0]=0
 walk=[];opened=[]
 for curb in [False,True]:
  c=p.mean(1);idx=np.flatnonzero(active0==(-14 if curb else -6))
  grid0=defaultdict(list)
  for j,(a,b) in zip(idx,np.floor(c[idx]/12).astype(int)):grid0[a,b].append(j)
  for kind,pt,e in gaps(t,keys,ix,active0,p,curb):
   if curb and np.linalg.norm(e[1]-e[0],axis=1).mean()>2.15 and not any(math.dist(pt,m0)<3.7 for m0 in walk):continue
   q=poly(e[[0,0,1,1],[0,1,1,0]][:,[0,2]])
   if drive(q) or any(math.dist(pt,m0)<3.7 for m0 in opened):continue
   if not curb and mouth(e):opened.append(pt);continue
   # Reject false matches on overlapping panels and duplicate top layers.
   a,b=np.floor(pt/12).astype(int)
   rows=np.array([j for i in range(a-1,a+2)for k in range(b-1,b+2) for j in grid0[i,k]],int)
   x,y,u,v=q.bounds
   rows=rows[((p[rows].min(1)<[u,v])&(p[rows].max(1)>[x,y])).all(1)]
   if sum((poly(p[j])&q).area for j in rows if abs(np.linalg.det(p[j,1:]-p[j,0]))>1e-7)>.08*q.area:continue
   if not curb:walk.append(pt)
   yield kind,pt,e
def mouth(e):
 # Most drives are in no road list, only in the asphalt of the ground pages.
 # Leave a straight sidewalk gap open where 1.75 m of it or more is paved
 # for 3 m on the side away from the street.
 from flat5 import asphalt
 xy=e[:,:,[0,2]];a,b=xy.mean(1);u,v=xy[:,1]-xy[:,0]
 length=math.dist(a,b)
 if length<1.75 or u@v<.95*np.linalg.norm(u)*np.linalg.norm(v):return False
 d=(b-a)/length;out=d[::-1]*[-1,1]
 if roadside((a+b)/2-4*out,12)[0]>roadside((a+b)/2+4*out,12)[0]:out=-out
 n=int(length/.25)+1
 q=a+np.linspace(0,length,n)[:,None,None]*d+np.arange(0,3.25,.5)[:,None]*out
 cell=np.floor(q/144).astype(int);i,j=np.floor((q-cell*144)*2).astype(int).transpose(2,0,1)
 good=np.zeros(i.shape,bool)
 for key in {tuple(c) for c in cell.reshape(-1,2)}:
  page=asphalt(*key)
  if page is None:continue
  sel=(cell==key).all(2)
  good[sel]=(page[j[sel]+1,i[sel]+1][:,[3,0]]>=[128,130]).all(1)
 run=best=0
 for ok in good.all(1):
  run=run+1 if ok else 0;best=max(best,run)
 return (best-1)*length/(n-1)>=1.75
def cut3(p):
 # Terrain planes change at multiples of 3 in east, south and east+south.
 for d in [[1,0],[0,1],[1,1]]:
  s=p@d;at=3*math.ceil((s.min()+.00001)/3)
  if at>=s.max()-.00001:continue
  for sign in [1,-1]:
   part=[]
   for a,b,u,v in zip(p,np.roll(p,-1,0),s-at,np.roll(s,-1)-at):
    if sign*u>=0:part.append(a)
    if u*v<0:part.append(a+(b-a)*u/(u-v))
   yield from cut3(np.array(part))
  return
 for i in range(2,len(p)):
  a=p[[0,i-1,i]]
  if abs(np.linalg.det(a[1:]-a[0]))>1.e-8:yield a
def top(a,h,mat,uv=None):
 if uv is None:uv=a/(2.8 if mat==-6 else 1.8)
 v=np.column_stack([a[:,0],h,a[:,1]])
 t=np.array([v,np.column_stack([np.full(3,mat),uv])],'<f4')
 if np.linalg.det(a[1:]-a[0])>0:t=t[:,::-1]
 return t[:,None]
def platter(shape,width,fill):
 inner=shape.buffer(-width)
 for surface,mat,rise in [(shape-inner,-14,.142),(inner,-6,.142)]:
  if mat==-6 and not fill:continue
  triangles0=[a for q in surface.tris()for a in cut3(q)]
  allh=height(np.array(triangles0),False)+rise
  for a,h in zip(triangles0,allh):yield top(a,h,mat)
 for q,out in [(shape,True),(inner,False)]:
  if not out and fill:continue
  ring=next(q.rings())[0]
  if (np.sum(ring[:-1,0]*np.diff(ring[:,1]))<0)!=out:ring=ring[::-1]
  for a,b in zip(ring,ring[1:]):
   p=np.linspace(a,b,1+math.ceil(math.dist(a,b)/1.25))
   xyz=np.column_stack([p[:,0],height(p,False)+.142,p[:,1]])
   for u,v in zip(xyz,xyz[1:]):yield cap(u,v)
def link(ends0,curb):
 n=math.ceil(np.linalg.norm(ends0[1]-ends0[0],axis=1).max()/1.65)
 pts=np.linspace(ends0[0],ends0[1],n+1)
 p=pts[:,:,[0,2]]
 h=height(p,False)
 pts[:,:,1]=h+np.linspace(pts[0,:,1]-h[0],pts[-1,:,1]-h[-1],n+1)
 for a,b in zip(pts,pts[1:]):
  quad=np.vstack([a,b[::-1]]);uv=np.array([[0,0],[0,.5],[.5,.5],[.5,0]])
  if curb:uv[:,1]=.138+uv[:,1]*.16
  for s in [[0,1,2],[0,2,3]]:yield top(quad[s][:,[0,2]],quad[s,1],-14 if curb else -6,uv[s])
  yield cap(a[0],b[0]);yield cap(b[1],a[1])
def plans(args,events):
 t,keys,ix,mat,p=args
 delete=defaultdict(set);add=defaultdict(list)
 for kind,pt,ids in events:
  key=','.join(map(str,np.floor(pt/144).astype(int)))
  if kind.endswith('gap'):
   add[key].extend(link(ids,kind=='curb_gap'));continue
  if kind=='median':
   add[key].extend(platter(median,.21,True));continue
  if kind=='ring':
   a=np.arange(88)*2*np.pi/88
   shape=poly(pt+np.column_stack([np.cos(a),np.sin(a)])*5.78)
   add[key].extend(platter(shape,.285,False))
  if kind=='shard':
   q=merge(poly(v) for v in p[ids]).buffer(.021)
   # Include the near-vertical returns and cut caps sharing these tops.
   x,y,u,v=q.bounds
   candidates=np.flatnonzero((mat==-14)&((p.max(1)>[x,y])&(p.min(1)<[u,v])).all(1))
   # A good curb can pass under a bad panel. Preserve the four
   # bevel/face courses. Only the walk return uses atlas V .47 to .237.
   stone_v=t[1,candidates,:,2]*4-.008
   row=np.floor(stone_v.min(1)+.01)
   skirt=(stone_v-row[:,None]).max(1)<=.471*.984
   closure=np.isclose(t[1,candidates,0,1],.01)&np.isclose(t[1,candidates,0,2],.12)
   candidates=candidates[skirt|closure]
   more=[i for i in candidates if all(q.distance(line(np.array([a,a+[1.e-6,0]])))<1.e-5 for a in p[i])]
   ids=np.r_[ids,np.array(more,int)]
  for i in ids:delete[keys[i]].add(int(ix[i]))
 return delete,add
def repack(src,dst,plan):
 delete,add=plan;idx={}
 with open(dst/'world-next.bin','wb') as f:
  for key,b,n in tiles(src):
   if key in delete or key in add:
    head,t=decode(b,n)
    keep=np.ones(t.shape[1],bool);keep[list(delete[key])]=False
    assert (np.isin(t[1,~keep,0,0],[-14,-6,-7,-28])|(t[1,~keep,0,0]>0)).all()
    u=np.concatenate([t[:,keep],*add[key]],axis=1).astype('<f4')
    assert np.isfinite(u).all()
    raw=head+u.tobytes();b=zlib.compress(raw,3);n=len(raw)
    h0,t0=decode(b,n)
    assert h0==head and np.array_equal(t[:,keep],t0[:,:keep.sum()])
   idx[key]=[f.tell(),len(b),n];f.write(b)
 assert set(delete)|set(add)<=idx.keys()
 (dst/'world-next.bin').replace(dst/'world.bin')
 (dst/'index.bin').write_text(json.dumps(idx,separators=(',',':')))
 print('mesh tiles',len(set(delete)|set(add)),'removed',sum(map(len,delete.values())),'inserted',sum(t.shape[1]for rows in add.values()for t in rows))
