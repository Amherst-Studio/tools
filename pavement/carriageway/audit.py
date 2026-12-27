"""Measure shipped road conflicts. Called by finish.py."""
from terrain import *
from islands import *
import csv,sys,hashlib
from dataclasses import dataclass
# Neighborhood.DecodeSurface material IDs. -2 is private apron bitumen, -11/-26 are Market crossings.
walkmats=[-3,-6,-7,-13,-14,-17,-18,-19,-28,-30,-31,-32]
def digest(b):return hashlib.sha256(b).hexdigest()
def extract(root=m):
 # Always re-read the whole archive. Cache only materials used for raised hardscape.
 out=Path('cache' if root==m else 'cache-after');out.mkdir(exist_ok=True)
 keys=[];nt=0;nc=0;counts=collections.Counter()
 for key,b,size in tiles(root):
  head,t=decode(b,size)
  meta=json.loads(head[4:-288**2*4]);counts.update(u[0] for u in meta[0])
  nt+=t.shape[1];nc+=1
  if not t.shape[1]:continue
  ids=np.flatnonzero(np.isin(t[1,:,0,0],walkmats))
  if len(ids):
   np.savez(out/(key+'.npz'),t=t[:,ids],ids=ids);keys.append(key)
 print(root.name,nc,'tiles',nt,'triangles',len(keys),'paving tiles',sum(counts.values()),'instances')
 (out/'manifest.json').write_text(json.dumps(dict(keys=keys,instances=counts,triangles=nt,tiles=nc)))
def meshes(root=m):
 out=Path('cache' if root==m else 'cache-after')
 for key in read(out/'manifest.json')['keys']:
  with np.load(out/(key+'.npz')) as f:yield key,f['t'],f['ids']
 for i,t in enumerate(loadcollege()):
  yield 'college'+str(i),t,np.arange(t.shape[1])
 with open(g/'Resources/Places.bytes','rb') as f:
  for i in range(4):
   t=np.frombuffer(f.read(struct.unpack('<I',f.read(4))[0]),'<f4').reshape(2,-1,3,3)
   ids=np.flatnonzero((t[1,:,0]==[0,0,1]).all(1))
   yield 'school'+str(i),t[:,ids],ids
def kerb(p,up,key):
 # Kerb17 samples signed edge distance on a whole-metre grid; 2.2 m full-strength band.
 origin=np.array(list(map(int,key.split(','))))*144-8
 x=p.reshape(-1,2)
 q=np.floor(x).astype(int);fx,fy=(x-q).T
 pts,inv=np.unique(np.concatenate([q,q+[1,0],q+[0,1],q+1]),axis=0,return_inverse=True)
 edge=np.full(len(pts),6.)
 for j in nearby(pts.min(0),pts.max(0),5):
  d=pts-A[j];t=np.clip((d@U[j])/L[j],0,1)
  edge=np.minimum(edge,np.linalg.norm(d-t[:,None]*V[j],axis=1)-H[j,0]-(H[j,1]-H[j,0])*t)
 a,b,c,e=edge[inv.ravel()].reshape(4,-1)
 dist=(a+(b-a)*fx)*(1-fy)+(c+(e-c)*fx)*fy
 f=np.clip((dist-2.2)/2.8,0,1)
 factor=np.where(((q>=origin)&(q<origin+160)).all(1),1-f*f*(3-2*f),0)
 return up+np.where((up>.015)&(up<.24),up*(1-up/.24)*factor.reshape(up.shape),0)
def band(p,h):
 if h.min()>=.03 and h.max()<=.25:return poly(p)
 rows=list(zip(p,h))
 for sign,clip in [(1,.03),(-1,.25)]:
  dest=[]
  for (a,u),(b,v) in zip(rows,rows[1:]+rows[:1]):
   ok=sign*(u-clip)>=0
   if ok:dest.append((a,u))
   if ok!=(sign*(v-clip)>=0):dest.append((a+(b-a)*((clip-u)/(v-u)),clip))
  rows=dest
 return poly([a for a,_ in rows]) if len(rows)>2 else poly()
@dataclass
class Hit:
 key:str
 id:int
 mat:int
 js:list
 shape:Shape
 cm:float
def checkmesh(key,t,ids):
 v=t[0].astype(float);p=v[:,:,[0,2]];c=t[1,:,0,0].astype(int)
 n=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])
 # Include the narrow chamfer, reject risers, backs and vertical skirts.
 rows=np.flatnonzero((n[:,1]>.40*np.linalg.norm(n,axis=1))&(n[:,1]>1e-10))
 pairs=collections.defaultdict(list)
 for j,kk in matching(p[rows]):
  if carriageway(R[j]):
   for i in rows[kk]:pairs[i].append(int(j))
 if not pairs:return
 rows=np.array(list(pairs));xy=p[rows];up=v[rows,:,1]-height(xy,False)
 # Site13.Settle shifts paving and terrain together.
 if ',' in key:up=kerb(xy,up,key)
 for k in np.flatnonzero((up.max(1)>=.03)&(up.min(1)<=.25)):
  i=rows[k];q=band(p[i],up[k])
  if not q or q.area<1e-10:continue
  gg=[];js=[]
  for j in pairs[i]:
   cut=q&pavement(j)
   if cut.area>1e-9:gg.append(cut);js.append(j)
  if not gg:continue
  shape=merge(gg)
  a,b,d=p[i]
  u,v0=np.linalg.solve(np.stack([b-a,d-a],1),shape.center-a)
  cm=np.clip(up[k]@[1-u-v0,u,v0],.03,.25)*100
  yield Hit(key,int(ids[i]),int(c[i]),js,shape,cm)
def group(gs,gap):
 # Pair only nearby bounds. Group by true polygon distance, including across cell seams.
 bounds=np.array([q.bounds for q in gs])
 par=list(range(len(gs)))
 def root(i):
  while par[i]!=i:par[i]=par[par[i]];i=par[i]
  return i
 for i,(x,y,u,v) in enumerate(bounds):
  b=bounds[:i]
  jj=np.flatnonzero((b[:,0]<=u+gap)&(b[:,1]<=v+gap)&(b[:,2]>=x-gap)&(b[:,3]>=y-gap))
  for j in jj:
   if root(i)!=root(j) and gs[i].distance(gs[j])<=gap:par[root(j)]=root(i)
 parts=collections.defaultdict(list)
 for i in range(len(gs)):parts[root(i)].append(i)
 return list(parts.values())
def diameter(q):
 pts=next(Shape(hull(q.p)).rings())[0]
 return np.sqrt(max(np.square(pts-p).sum(1).max()for p in pts))
@lru_cache(None)
def parcels():
 with gzip.open(w.parent/'town/streets/data/lots.json.gz') as f:records=json.load(f)
 return {i:np.vstack([np.asarray(q).reshape(-1,2) for j,q in records if j==i]) for i in (8,117)}
def region(x,y):
 # Campus10.Lawn range before slope/water exclusions. Streets have no tax parcel.
 if math.hypot(x+1155,y-83)<=760:return 'UMass'
 nearest={town:np.min(np.square(pts-[x,y]).sum(1)) for town,pts in parcels().items()}
 return 'Amherst excluding UMass' if nearest[8]<min(nearest[117],250**2) else 'Rest'
def summarize(hits):
 if not hits:return []
 shapes=[v.shape for v in hits];whole=merge(shapes)
 parts=list(whole.parts())
 print(len(hits),'faces',len(parts),'polygons',whole.area,'m2')
 strips=[merge(parts[i] for i in seq) for seq in group(parts,.015)]
 places=[]
 centres=np.array([q.center for q in shapes])
 for seq in group(strips,5):
  q=merge(strips[i]for i in seq)
  x,y=q.center;lo=q.bounds[:2];hi=q.bounds[2:]
  indices=np.flatnonzero(((centres>=lo)&(centres<=hi)).all(1))
  rows=[hits[i] for i in indices if q.distance(shapes[i])<.00001]
  if not rows:raise ValueError(q.bounds)
  weights=collections.Counter()
  for h in rows:
   for i in set(R[h.js]):weights[i]+=h.shape.area
  names=list(dict.fromkeys(roads[i][0] or 'Unnamed #'+str(i) for i,_ in weights.most_common()))
  places.append((q.area,x,y,' / '.join(names),max(diameter(strips[i]) for i in seq),
   np.average([h.cm for h in rows],weights=[h.shape.area for h in rows]),
   ' + '.join(sorted(set('world.bin surfaces' if ',' in h.key else 'college' if h.key.startswith('college') else 'prop' for h in rows))),
   region(x,y),' '.join(str(i)for i,_ in weights.most_common()),q,rows))
 assert abs(sum(r[0] for r in places)-whole.area)<.0001
 return sorted(places,key=lambda v:-v[0])
def save(places,suffix=''):
 with open('places'+suffix+'.csv','w',newline='',encoding='utf8')as f:
  c=csv.writer(f);c.writerow(['number','x_m','y_m','road','area_m2','longest_strip_m','height_cm','source','region','road_ids'])
  for i,(a,x,y,n,d,h,src,reg,ids,*_) in enumerate(places,1):
   c.writerow([i,f'{x:.3f}',f'{y:.3f}',n,f'{a:.8f}',f'{d:.3f}',f'{h:.2f}',src,reg,ids])
 with open('totals'+suffix+'.csv','w',newline='')as f:
  c=csv.writer(f);c.writerow(['region','places','area_m2'])
  for name in ['UMass','Amherst excluding UMass','Rest','Amherst including UMass','All']:
   rows=[q for q in places if q[7]==name or name=='All' or name=='Amherst including UMass' and q[7]!='Rest']
   row=[name,len(rows),round(sum(r[0]for r in rows),6)];c.writerow(row);print(row)
 features=[]
 for i,row in enumerate(places,1):
  features.append(dict(number=i,polygons=[[r.tolist()for r in rings] for rings in row[-2].rings()]))
 Path('footprints'+suffix+'.json').write_text(json.dumps(features,separators=(',',':')))
def run(root=m,reload=False):
 if reload:extract(root)
 hits=[v for key,t,ids in meshes(root) for v in checkmesh(key,t,ids)]
 places=summarize(hits);save(places,'' if root==m else '-after')
 return hits,places
