from strokes import *
from audit import group
def cells(pts,size=32):
 grid0=collections.defaultdict(list)
 for i,((x,y),(a,b)) in enumerate(zip(np.floor(pts.min(1)/size).astype(int),np.floor(pts.max(1)/size).astype(int))):
  for u in range(x,a+1):
   for v in range(y,b+1):grid0[u,v].append(i)
 return grid0
def cross(a,b):return a[...,0]*b[...,1]-a[...,1]*b[...,0]
def intersections(p,q,angle,margin):
 gp,gq=cells(p),cells(q)
 pairs=np.array([(a,b) for k in gp.keys()&gq.keys() for a in gp[k] for b in gq[k] if p is not q or a<b],int)
 if not len(pairs):return
 for start in range(0,len(pairs),100000):
  i,j=pairs[start:start+100000].T
  a,b=p[i].transpose(1,0,2);c,d=q[j].transpose(1,0,2)
  u=b-a;v=d-c;l=np.linalg.norm(u,axis=1);r=np.linalg.norm(v,axis=1)
  det=cross(u,v)
  ok=abs(det)>l*r*math.sin(math.radians(angle))
  det[~ok]=1
  t=cross(c-a,v)/det;s=cross(c-a,u)/det
  for k in np.flatnonzero(ok&(np.minimum(t,1-t)*l>margin)&(np.minimum(s,1-s)*r>.003)):
   yield i[k],j[k],a[k]+t[k]*u[k],math.degrees(math.asin(min(1,abs(det[k])/(l[k]*r[k]))))
def scan(strokes):
 # roads.mjs:587 generates 138 mm stripes. Resolution is 2.5 mm.
 # Exclude custom white crossing rails with a near-identical gauge.
 def stripe(row):
  c,p,w,ids=row
  return .133<w<.143 and (c or not any(np.linalg.norm(p.mean(0)-z)<9 for z in [(-161,197),(-151,186),(-53,-931)]))
 lines=[i for i,row in enumerate(strokes) if stripe(row)]
 yellow=[i for i in lines if strokes[i][0]]
 paths=[(j,ab)for j in range(len(A))for ab in lanes(j)]
 ys=np.array([strokes[i][1]for i in yellow]);ls=np.array([strokes[i][1]for i in lines])
 results={}
 for a,b,p,degrees in intersections(ys,ys,0,.003):
  i,j=yellow[a],yellow[b]
  results[i,j,'yellow']=p,degrees
 # A diagonal can cross the drawn lane boundary before reaching
 # the simulated car path, e.g. the Fearing Street rotary exit.
 for a,b,p,degrees in intersections(ls,ls,25,.055):
  i,j=lines[a],lines[b]
  if strokes[i][0] and strokes[j][0]:continue
  if min(np.linalg.norm(p-v) for v in ls[b])<.055:continue
  results[i,j,'boundary']=p,degrees
 for a,b,p,degrees in intersections(ls,np.array([ab for j,ab in paths]),25,.005):
  i,j=lines[a],paths[b][0]
  results[i,j,'lane']=p,degrees
 return results
