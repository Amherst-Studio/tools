"""Decode all four RoadFurniture streams, including both sorted suppression lists."""
from cleanpaint import *
from collections import defaultdict,Counter
def tag(i):return survey['tags'].get(str(survey['wayIds'][i]),{})
circle={i for i in range(len(roads)) if tag(i).get('junction')=='roundabout'}
controls=[(x,y) for _,x,y,t in survey['points'] if t.get('highway') in ('traffic_signals','crossing')]
def transition(a,legs):
 # Compare outward tangents. A divided road must carry traffic both ways.
 if len(legs)!=3 or any(i in circle for i,h,d in legs):return
 if any(math.dist(a,p)<=6 for p in controls):return
 local=nearby(a,a)
 def flow(i,d):
  one=rules['profile'][i][0]
  if not one:return 0
  return one if any(R[j]==i and tuple(A[j])==tuple(a) and U[j]@d>.9999 for j in local) else -one
 dirs=[flow(i,d) for i,h,d in legs]
 ids=[i for i,h,d in legs]
 names=[roads[i][0] for i in ids]
 refs=[set(tag(i).get('ref','').split(';'))-{''} for i in ids]
 same=bool(names[0] and len(set(names))==1 or set.intersection(*refs))
 for t,(i,h,d) in enumerate(legs):
  b,c=(t+1)%3,(t+2)%3
  j,_,u=legs[b];k,_,v=legs[c]
  if u@v<math.cos(math.radians(50)) or max(d@u,d@v)>-math.cos(math.radians(35)):continue
  if dirs[t]==0 and dirs[b]*dirs[c]==-1:
   # Both halves can acquire a new street name together at the split.
   if same or (names[b] and names[b]==names[c] and
               len({tag(z).get('highway') for z in ids})==1 and (u+v)@d/np.linalg.norm(u+v)<-.98):
    return 'split'
  if dirs[t] and dirs[b]==dirs[c]==-dirs[t]:
   # A parallel slip lane may join or leave a through carriageway.
   # Require a continuing main line and a link, or one named road.
   for w,r in [(b,c),(c,b)]:
    through=i==ids[w] or (names[t] and names[t]==names[w]) or refs[t]&refs[w]
    if not names[t] and not names[w] and legs[w][2]@d<-.995:
     through=through or (tag(i).get('highway')==tag(ids[w]).get('highway') and
                         rules['profile'][i][1:3]==rules['profile'][ids[w]][1:3])
    if same or (through and tag(ids[r]).get('highway','').endswith('_link')):
     return 'merge' if dirs[t]>0 else 'diverge'
def roadgraph():
 graph=defaultdict(list)
 for j,i in enumerate(R):
  if not carriageway(i):continue
  for a,b,h in [(A[j],B[j],H[j,0]),(B[j],A[j],H[j,1])]:
   graph[tuple(a)].append((i,h,(b-a)/L[j]))
 return graph
def junctions(graph=None):
 if graph is None:graph=roadgraph()
 rot={a for a,legs in graph.items() if any(i in circle for i,h,d in legs)}
 for a,legs in graph.items():
  if len(legs)<3 or transition(a,legs):continue
  # Bound the junction by projecting its corners out to the mouths.
  radius=max(h for i,h,d in legs)
  reach=radius*1.42+.45
  for i,h,d in legs:
   if rules['profile'][i][0] and any(i!=k and rules['profile'][k][0] and d@v>.58 for k,_,v in legs):
    reach=max(reach,2*radius+.4)
  yield np.array(a),reach
 # Paired short one-way airport-style splitters are part of the junction.
 for i,(name,t,q) in enumerate(roads):
  if not carriageway(i) or not rules['profile'][i][0] or i in circle:continue
  points=np.array(q,'f4').astype(float).reshape(-1,2)
  if tuple(points[0]) not in rot and tuple(points[-1]) not in rot:continue
  if np.linalg.norm(np.diff(points,axis=0),axis=1).sum()>45:continue
  for a,b in zip(points,points[1:]):
   for c in np.linspace(a,b,2+int(math.dist(a,b)/3)):yield c,4.2
def bins(centres):
 out=defaultdict(list)
 for p,r in centres:
  for x in range(math.floor((p[0]-r)/144),math.floor((p[0]+r)/144)+1):
   for y in range(math.floor((p[1]-r)/144),math.floor((p[1]+r)/144)+1):out[x,y].append((*p,r))
 return out
def active(src,cells=None):
 skip=offsets(src/'paintfix.bin')|edges
 raw=np.memmap(src/'paint.bin' if (src/'paint.bin').exists() else m/'paint.bin','u1','r')
 assert len(raw)==len(stream)
 on=np.ones(len(raw)//13,bool);on[np.array(sorted(skip),int)//13]=False
 for x,y,o,n in rules['index']:
  if cells is not None and (x,y) not in cells:continue
  ids=np.arange(o,o+n,13);ids=ids[on[ids//13]]
  p=raw.view(record)[ids//13]['p']*.0025-4+np.array([x,y])*144
  yield x,y,raw[ids],p,ids
def triangles3(src):
 for x,y,k,p,ids in active(src):
  if len(ids):yield k,p,ids
def endhits(p,circles):
 mask=np.zeros(len(p),bool)
 for x,y,r in circles:
  mask|=(((p[:,:,0]-x)**2+(p[:,:,1]-y)**2)<r*r).any(1)
 return mask
def shoulder(p):
 # Actual height is +50 mm (kind 3), +9 mm (kind 2). Check the pair.
 # Test against the full network including ground-level merges of the same name.
 bad=np.zeros(len(p),bool)
 if not len(p):return bad
 for j,rows in matching(p,.40):
  if not carriageway(R[j]):continue
  q=p[rows]-A[j];s=np.clip((q@U[j])/L[j],0,1)
  radius=H[j,0]+s*(H[j,1]-H[j,0])-.40
  hit=(np.square(q-s[:,:,None]*V[j]).sum(2)<radius**2).any(1)
  bad[rows[hit]]=True
 for q in localislands(p.min((0,1)),p.max((0,1))):
  x,y,u,v=q.bounds
  c=p.mean(1)
  for i in np.flatnonzero(bad&(c[:,0]>x-.5)&(c[:,0]<u+.5)&(c[:,1]>y-.5)&(c[:,1]<v+.5)):
   if (poly(p[i])-q).area<1e-6:bad[i]=False
 return bad
# Rejoin neighbouring triangles of a single flat strip at terrain splits.
def chunks(k,p):
 z=np.rint(p*400).astype('i8')
 pt=z[:,:,0]*20000000+z[:,:,1]
 root=np.arange(len(z))
 def find(i):
  while root[i]!=i:root[i]=root[root[i]];i=root[i]
  return i
 fan=(pt[1:,0]==pt[:-1,0])&(pt[1:,1]==pt[:-1,2])&(k[1:]==k[:-1])
 root[1:]-=fan
 match={}
 for a,b in ((0,1),(1,2),(2,0)):
  u,v=z[:,a],z[:,b]
  w=u.sum(1)
  cut=(((u%1200==0)&(u==v)).any(1)|((abs(w-v.sum(1))<=1)&(abs((w+600)%1200-600)<=1)))&(pt[:,a]!=pt[:,b])
  for i in np.flatnonzero(cut):
   c,s,t=k[i],pt[i,a],pt[i,b]
   j=match.pop((c,t,s),None)
   if j is None:match[c,s,t]=i
   else:root[find(i)]=find(j)
 while not np.array_equal(root,root[root]):root=root[root]
 return root
def widen(mask,group):
 return np.isin(group,group[mask]) if mask.any() else mask
def stroke(p):
 a=p.reshape(-1,2)
 outline=poly(a);q=Shape(hull(outline.p))
 if typeid(q.p)!=3:return 0.,0.,None
 ring=next(q.rings())[0];e=np.diff(ring,axis=0)
 v=e[np.square(e).sum(1).argmax()];v/=np.linalg.norm(v);n=v[::-1]*[-1,1]
 s=ring@v;t=ring@n
 return np.ptp(t),np.ptp(s),np.outer([s.min(),s.max()],v)+n*(t.min()+t.max())*.5
from fabric3 import batches
def limited(ii,hit,p):
 # Leave the remainder of a long stripe in place. Include both halves
 # of the cut, and avoid very short dashes next to the new mouth.
 if hit[ii].all():return ii
 a=p[ii].reshape(-1,2);u=np.ptp(a,axis=0).argmax()
 left=p[ii,:,u].min(1);right=p[ii,:,u].max(1)
 chosen=hit[ii].copy()
 for j in np.flatnonzero(chosen):
  chosen|=(right>left[j]+.002)&(left<right[j]-.002)
 for j in np.flatnonzero(~chosen):
  if right[j]-left.min()<1.1 and chosen.any() and right[chosen].min()<left.min()+1.2:chosen[j]=True
  if right.max()-left[j]<1.1 and chosen.any() and left[chosen].max()>right.max()-1.2:chosen[j]=True
 return ii[chosen]
def scan3(src):
 nodes=bins(junctions())
 for x,y,k,p,ids in active(src):
  if not len(ids):continue
  cen=p.mean(1)
  kerb=k>=2
  err=np.zeros(len(ids),bool)
  err[kerb]=shoulder(p[kerb])
  near=endhits(p,nodes[x,y])
  if not (err.any() or near.any()):continue
  rows=np.flatnonzero(near|err)
  # Include the rest of a local fragment for width and direction.
  gp=chunks(k,p)
  for ii in batches(gp):
   if err[ii].any():
    yield 'edge',p[ii[err[ii]]].mean((0,1)),ids[limited(ii,err,p)],k[ii[0]]
   elif not kerb[ii[0]] and near[ii].any():
    width,length,ab=stroke(p[ii])
    isolated=False
    if length<.24:
     q=p[ii].mean((0,1))
     peers=(k==k[ii[0]])&(gp!=gp[ii[0]])
     isolated=not ((np.square(p[peers]-q).sum(2)<.35**2).any())
    if (.122<=width<.154 and length>.18) or isolated:
     yield 'junction',p[ii[near[ii]]].mean((0,1)),ids[limited(ii,near,p)],k[ii[0]]
