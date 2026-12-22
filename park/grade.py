"""Decode the regional 3 m terrain/grade grid and overpass override in WorldData."""
from packed import *
class Heights:
 def __init__(self,root):
  self.root=w=root/'StreamingAssets/Amherst'
  self.grid=np.memmap(w/'survey.bin',mode='r',dtype='<i2',shape=(3900,5500))
  data=np.memmap(w/'grading.bin',mode='r',dtype=[('id','<u4'),('values','<i2',(48,48))])
  self.grades={int(k):v for k,v in zip(data['id'],data['values'])}
  vals=readjson(w/'overpasses.bin')['vertices']
  self.overrides=dict(zip(vals[::2],vals[1::2]))
  # The origin of the public height raster is (-10800,-9300) metres.
  # In this rectangle no lake, college, inlet or Winsor correction applies.
  self.x0,self.z0=-120,-639
  self.cache=np.empty((82,98))
  for v in range(len(self.cache)):
   for u in range(self.cache.shape[1]):
    self.cache[v,u]=self.vertex(int((self.x0+10800)/3)+u,int((self.z0+9300)/3)+v)
 def vertex(self,u,v):
  # Halfway survey nodes need the unrounded four-sample mean.
  g=self.grid
  q=(int(g[v//2,u//2])+int(g[(v+1)//2,u//2])+int(g[v//2,(u+1)//2])+int(g[(v+1)//2,(u+1)//2]))
  base=np.float32(q)*np.float32(.0125)-np.float32(95)
  patch=self.grades.get(u//48+v//48*256)
  lift=int(patch[v%48,u%48])if patch is not None else 0
  mm=self.overrides.get(u+v*11000)
  if mm is not None:lift=int(np.rint(np.float32(mm)-base*np.float32(1000)))
  return float(base+np.float32(lift)*np.float32(.001))
 def height(self,x,z):
  x,z=np.broadcast_arrays((np.asarray(x)-self.x0)/3,(np.asarray(z)-self.z0)/3)
  a,b=np.floor(x).astype(int),np.floor(z).astype(int)
  assert np.all(a>=0)and np.all(b>=0)
  u,v=x-a,z-b
  grid=self.cache
  return np.where(u+v<=1,grid[b,a]*(1-u-v)+grid[b,a+1]*u+grid[b+1,a]*v,
   grid[b+1,a+1]*(u+v-1)+grid[b,a+1]*(1-v)+grid[b+1,a]*(1-u))
def segmentSamples(path,every=.125):
 allpts=[]
 for [x,z],[e,s] in zip(path,path[1:]):
  dx,dz=e-x,s-z
  length=math.hypot(dx,dz)
  t=np.linspace(0,1,1+math.ceil(length/every))
  allpts.append(np.column_stack([x+dx*t,z+dz*t,np.full(len(t),dz/length),np.full(len(t),-dx/length)]))
 return np.vstack(allpts)
def gradeAudit(before,after):
 points=readjson(Path(__file__).with_name('grade-reference.json'))
 expected={(x,z):int(math.floor(y*1000+.5))+lift for x,z,y,lift in points}
 changes={(k%11000*3-10800,k//11000*3-9300):after.overrides.get(k) for k in set(before.overrides)|set(after.overrides) if before.overrides.get(k)!=after.overrides.get(k)}
 mismatch={str(q):[expected.get(q),changes.get(q)]for q in expected.keys()|changes.keys()if expected.get(q)!=changes.get(q)}
 shifts={}
 for road,path,w in [(943,[[-66.4,-456.4],[-54.9,-529.5],[-53.7,-538.3],[-51.7,-551.7],[-46.1,-587.7]],4.88),
      (574,[[-54.9,-529.5],[-46.5,-528.4],[115.1,-510.3],[130,-508.03]],4.3)]:
  x,z,s,c=segmentSamples(path,.10).T
  sampled={}
  for width in [0.,1.85,3.5,w]:
   t=np.linspace(-width,width,max(1,1+math.ceil(2*width/.10)))[:,None]
   u=x+t*s;v=z+t*c
   d=np.abs(after.height(u,v)-before.height(u,v))
   ix=np.unravel_index(np.argmax(d),d.shape)
   sampled[str(width)]={'maxDeltaMM':round(float(d[ix])*1000,4),'where':None if d[ix]==0 else [round(float(u[ix]),3),round(float(v[ix]),3)]}
  shifts[str(road)]=sampled
 return dict(approvedVertices=len(expected),updatedVertices=len(changes),unmatched=mismatch,approachWidths=shifts)
