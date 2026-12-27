from audit import *
from geom import *
fixed=Path('fixed')
# New walls inherit the curb texture. Keep them vertical to avoid a new top.
def cap(a,b):
 c=a.copy();d=b.copy();c[1]-=.30;d[1]-=.30
 # for a clockwise top directed from a to b the exterior is to the left
 return np.array([[[a,c,b],[b,c,d]],[[[-14,.01,.12],[-14,.01,.06],[-14,.48,.12]],
  [[-14,.48,.12],[-14,.01,.06],[-14,.48,.06]]]],dtype='<f4')
def lineclip(v,cut):
 # Vertical faces have zero plan area. Clip in a local length/height plane.
 xy=v[0][:,[0,2]].astype(float)
 a,b=np.unravel_index(np.argmax(np.linalg.norm(xy[:,None]-xy[None],axis=2)),(3,3))
 d=xy[b]-xy[a];l=d@d
 if l<1e-13:return None
 origin=xy[a];s=(xy-origin)@d/l
 line=struct.pack('<BII4d',1,2,2,*origin,*xy[b])
 ln=Shape(load(line,len(line)))
 if ln.distance(cut)>0:return None
 left=ln-cut
 def segments(p):
  if empty(p):return
  if typeid(p)==1:
   r=coords(Shape(clone(p)))
   yield sorted(((r[[0,-1]]-origin)@d/l).tolist())
  elif typeid(p)>=4:
   for i in range(count(p)):yield from segments(child(p,i))
 ans=[]
 for low,high in segments(left.p):
  rows=list(zip(s,np.concatenate([v[0],v[1]],1).astype(float)))
  for sign,h in [(1,low),(-1,high)]:
   new=[]
   for (i,x),(j,y) in zip(rows,rows[1:]+rows[:1]):
    ok=sign*(i-h)>=0
    if ok:new.append((i,x))
    if ok!=(sign*(j-h)>=0):new.append((h,x+(y-x)*((h-i)/(j-i))))
   rows=new
  for k in range(2,len(rows)):
   ans.append(np.array([rows[0][1],rows[k-1][1],rows[k][1]]).reshape(3,2,3).transpose(1,0,2)[:,None])
 return ans
def clip(v,cut,stats):
 xy=v[0][:,[0,2]].astype(float);basis=xy[1:]-xy[0]
 det=np.linalg.det(basis)
 if abs(det)<1e-10:return lineclip(v,cut)
 q=poly(xy)
 if q.distance(cut)>0:return None
 left=q-cut
 if left.area>=q.area-1e-11:return None
 stats['plan_removed_m2']+=q.area-left.area
 if not left or left.area<1e-10:return []
 inv=np.linalg.inv(basis);parts=[]
 # GEOS constrained triangulation retains holes and all cut vertices.
 normal=np.cross(v[0,1]-v[0,0],v[0,2]-v[0,0])
 top=normal[1]>.40*np.linalg.norm(normal)
 for tri in left.tris():
  if (np.linalg.det(tri[1:]-tri[0])<0)!=(det<0):tri=tri[::-1]
  uv=(tri-xy[0])@inv
  bary=np.column_stack([1-uv.sum(1),uv])
  sub=np.array([bary@v[0],bary@v[1]],dtype='<f4')
  sub[0,:,0]=tri[:,0];sub[0,:,2]=tri[:,1];sub[1,:,0]=v[1,0,0]
  if abs(np.linalg.det(sub[0,1:][:,[0,2]]-sub[0,0,[0,2]]))<1e-10:continue
  parts.append(sub[:,None])
 if top:
  # Only exterior cut edges. Triangulation diagonals never receive a skirt.
  for ring in left.rings():
   for loop in ring:
    uv=(loop-xy[0])@inv
    bary=np.column_stack([1-uv.sum(1),uv])
    xyz=(bary@v[0]).astype('<f4');xyz[:,0]=loop[:,0];xyz[:,2]=loop[:,1]
    for i in range(len(loop)-1):
     if np.any((np.abs(bary[i])<1e-7)&(np.abs(bary[i+1])<1e-7)):continue
     if np.array_equal(xyz[i],xyz[i+1]):continue
     parts.append(cap(xyz[i],xyz[i+1]));stats['cap_edges']+=1
 return parts
def mask_for(places):
 masks=[]
 for row in places:
  q,hs=row[-2:]
  # Stop at the actual edge, not the 40 cm reporting line. Localize the
  # intervention around each proven defect and cut across tile boundaries.
  ids=sorted({j for h in hs for j in h.js})
  cover=q.buffer(2.0,8)
  road=merge(ribbon(j,0.) for j in ids)
  mask=cover&road
  lo,hi=mask.bounds[:2],mask.bounds[2:]
  for island in localislands(lo,hi):
   # Guard against float32 vertices rounding back over the measured boundary.
   # 0.2 mm is under 1/50 of the survey coordinate step.
   mask=mask-island.buffer(-.0002)
  masks.append(mask)
 return masks
def edit(t,mask,stats):
 p=t[0][:,:,[0,2]]
 x,y,u,v=mask.bounds
 candidates=np.flatnonzero(np.isin(t[1,:,0,0],walkmats)&(p[:,:,0].max(1)>=x)&(p[:,:,0].min(1)<=u)&(p[:,:,1].max(1)>=y)&(p[:,:,1].min(1)<=v))
 keep=np.ones(t.shape[1],bool);added=[]
 if len(candidates):
  rises=t[0,candidates,:,1]-height(p[candidates],False)
  for i,up in zip(candidates,rises):
   if up.min()>.25 or up.max()<.015:continue
   parts=clip(t[:,i],mask,stats)
   if parts is None:continue
   keep[i]=False;added.extend(parts)
 return keep,np.concatenate(added,1).astype('<f4') if added else t[:,:0]
def rebuild(hits,places):
 assert fixed.resolve().parent==Path.cwd() and fixed.resolve()!=m.resolve()
 fixed.mkdir(exist_ok=True)
 assert all(',' in h.key for h in hits),'New source requires separate intervention'
 masks=mask_for(places);bb=np.array([q.bounds for q in masks]).reshape(-1,4)
 changed={};out={};totals=collections.Counter()
 with open(fixed/'world.bin','wb') as f:
  for key,b,size in tiles():
   x,y=np.array(list(map(int,key.split(','))))*144
   sel=np.flatnonzero((bb[:,2]>x-144)&(bb[:,3]>y-144)&(bb[:,0]<x+288)&(bb[:,1]<y+288))
   if len(sel):
    header,t=decode(b,size)
    if t.shape[1] and np.isin(t[1,:,0,0],walkmats).any():
     mask=merge(masks[i]for i in sel)
     stats=collections.Counter()
     keep,add=edit(t,mask,stats)
     if not keep.all():
      removed=np.flatnonzero(~keep).tolist()
      stats.update(removed=len(removed),inserted=add.shape[1])
      assert np.isfinite(add).all() and np.isin(add[1,:,0,0],walkmats).all()
      changed[key]=dict(stats=stats,removed=removed,untouched_sha256=digest(t[:,keep].tobytes()),header_sha256=digest(header))
      totals.update(stats)
      raw=header+np.concatenate([t[:,keep],add],1).tobytes()
      b=zlib.compress(raw,3);size=len(raw)
   out[key]=[f.tell(),len(b),size];f.write(b)
 print('Updated',len(changed),'tiles',totals,flush=True)
 (fixed/'index.bin').write_text(json.dumps(out,separators=(',',':')))
 Path('edits.json').write_text(json.dumps(changed))
 return changed
def verify(changed):
 n=kept=0
 assert read(m/'index.bin').keys()==read(fixed/'index.bin').keys()
 for (key,a,u),(k,b,v) in zip(tiles(),tiles(fixed),strict=True):
  assert k==key
  if key not in changed:
   assert a==b and u==v
   n+=1;continue
  spec=changed[key];ha,ta=decode(a,u);hb,tb=decode(b,v)
  assert ha==hb and digest(ha)==spec['header_sha256']
  keep=np.ones(ta.shape[1],bool);keep[spec['removed']]=False
  assert np.isin(ta[1,~keep,0,0],walkmats).all()
  assert digest(ta[:,keep].tobytes())==digest(tb[:,:sum(keep)].tobytes())==spec['untouched_sha256']
  assert np.isin(tb[1,sum(keep):,0,0],walkmats).all()
  kept+=int(keep.sum())
 print('Verified',n,'unchanged compressed tiles;',len(changed),'identical headers and ground pages;',kept,'untouched triangles in edited tiles')
 print('Both archives:',*[digest((root/'world.bin').read_bytes())for root in [m,fixed]])
