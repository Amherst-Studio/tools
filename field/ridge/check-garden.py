"""Check tree positions, observed crown sector measurements, grade and packed clearance.
Run from repository root. The optional GARDEN_MODULE path tests the integrated import.
"""
from pathlib import Path
import os,sys,subprocess,csv,hashlib
if not __debug__:raise RuntimeError('Keep assertions enabled')
import numpy as np, shapely as sh, json,zlib,math
d=Path(__file__).parent
root=Path('Unity/Assets') if len(sys.argv)<2 else Path(sys.argv[1])
a=root/'StreamingAssets/Amherst'
site=Path('scripts/field/ridge')
plan=json.loads((site/'plan.json').read_bytes())
h=plan['record'];l=plan['lot'];c,s=math.cos(h['yaw']),math.sin(h['yaw']);mat=np.array([[c,-s],[s,c]])
o=np.array((h['x'],h['z']))
def uv(x): return (np.array(x)-o)@mat
def world(x):return np.array(x)@mat.T+o
start,n,size=json.loads((a/'index.bin').read_bytes())['3,-10']
with (a/'world.bin').open('rb')as f:
 f.seek(start);packed=zlib.decompress(f.read(n));assert size==len(packed)
i=4+int.from_bytes(packed[:4],'little')
meta,ground=json.loads(packed[4:i]),np.frombuffer(packed,dtype='u1',offset=i,count=288**2*4).reshape(288,288,4)
pos,col=np.frombuffer(packed,dtype='<f4',offset=i+288**2*4).reshape(2,-1,3,3)
walk=sh.Polygon(l['walk']['ring']);drive=sh.Polygon(l['ring']);house=sh.Polygon(world(h['floor4623']));stair=sh.Polygon(world([[1.1,6.77],[4.4,6.77],[4.4,8.701],[1.1,8.701]]))
project=json.loads(Path('src/neighborhood-roofs.json').read_bytes())['project']
cloud=np.load(Path('.cache/roof-scan')/project/'orchard.npy',mmap_mode='r')
pp=cloud[(abs(cloud[:,0]-o[0])<29)&(abs(cloud[:,1]-o[1])<29)].astype('float64')
pp[:,2]-=95+h['base']
loc=pp.copy()
loc[:,:2]=uv(loc[:,:2])
u,v,y,cls,last=loc.T
sys.path.insert(0,'scripts')
from amherst_2009 import read
marks={i:np.array(t.coords[0])for i,k,t in read('TREE',(450,-1320,510,-1370))if i in(6798,6321,6797)}
widths={6798:1.36,6321:1.82,6797:1.88}
def observed(fid):
 x,z=marks[fid]
 dist=np.hypot(pp[:,0]-x,pp[:,1]-z)
 gs=(dist<3.5)&(cls==2)
 A=np.c_[pp[:,0]-x,pp[:,1]-z,np.ones(len(u))]
 theta=np.linalg.lstsq(A[gs],y[gs],rcond=None)[0]
 H=y-A@theta
 outside=(cls==1)&(dist<2.25)&(H>.4)
 q=np.c_[pp[:,0]-x, H, pp[:,1]-z][outside]
 return q,int(gs.sum()),theta

sys.path.insert(0,'scripts/park')
from grade import Heights
module=Path(os.environ.get('GARDEN_MODULE',d/'garden.mjs'))
body=subprocess.check_output(['node','--input-type=module','-',str(module)],input=b"""
import {Model} from './src/models.js'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const {ridgeGarden}=await import(pathToFileURL(resolve(process.argv[2])))
const m=new Model()
const rows=ridgeGarden(m)
console.log(JSON.stringify(rows))
for(let a of [m.pos,m.col])process.stdout.write(Buffer.from(Float32Array.from(a).buffer))
""")
ids,body=body.split(b'\n',1)
counts=json.loads(ids)
assert [i for i,n in counts]==[6798,6321,6797]
garden=np.frombuffer(body,dtype='<f4').reshape(2,-1,3,3)
assert np.isfinite(garden).all()and len(garden[0])==sum(n for fid,n in counts)
grade=Heights(root if (root/'StreamingAssets/Amherst/grading.bin').exists() else Path('Unity/Assets'))
grade.x0,grade.z0=450,-1371
grade.cache=np.array([[grade.vertex((10800+450)//3+i,(9300-1371)//3+j)for i in range(17)]for j in range(18)])
lines={}
# Match fields in PineCheck.FrontView. Axes test exact aim, not full frustum.
elevated={}
def pointHeight(x,z):
 a,b=(x+10800)/3,(z+9300)/3
 i,j=int(a),int(b)
 u,v=a-i,b-j
 V=grade.vertex
 return ((1-u-v)*V(i,j)+u*V(i+1,j)+v*V(i,j+1)) if u+v<=1 else (u+v-1)*V(i+1,j+1)+(1-u)*V(i,j+1)+(1-v)*V(i+1,j)
for name in ('views','extra','detail','distance','rear'):
 for row in csv.reader((site/f'{name}.csv').read_text().splitlines()):
  x,z,a,b,lift,fov,target=map(float,row[1:])
  line=sh.LineString([(x,z),(a,b)])
  if name=='distance':elevated[row[0]]=(line,pointHeight(x,z)+lift,pointHeight(a,b)+target)
  else:lines[row[0]]=line
lines['989-guide']=sh.LineString([p[:2]for p in l['line']])
lines['2893']=sh.LineString(json.loads((site/'setback.json').read_bytes())['plan']['center2893']['xz'])
wall=sh.LineString(next(p for i,k,p in json.loads(Path('src/valley-green.json').read_bytes())['fences'] if i==1014))
shapes={'walk':walk,'drive':drive,'house':house,'steps':stair,'1014':wall.buffer(.242),**lines}
vegetation=sh.MultiPoint([[x,z]for m,x,y,z,*_ in meta[0]if 6<=m<24])
bounds=[]
result=[]
start=0
for fid,n in counts:
 x,z=marks[fid];y0=float(grade.height(x,z))
 p=garden[0,start:start+n].astype(float);start+=n
 D=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)
 assert min(D)>1e-9
 ground=grade.height(p[:,:,0],p[:,:,2])
 pxz=p[:,:,[0,2]].reshape(-1,2)
 foot=p[:14].reshape(-1,3)
 entry=foot[foot[:,1]<y0]
 assert len(entry)==21 and np.linalg.norm(entry[:,[0,2]].mean(0)-[x,z])<.0001
 assert (entry[:,1].max()<y0-.10)
 assert (p[80:,:,1]-ground[80:]).min()>.2
 hull=sh.MultiPoint(pxz).convex_hull
 radius=float(np.hypot(pxz[:,0]-x,pxz[:,1]-z).max())
 branchTop=float(p[:,:,1].max()-y0)
 q,ng,theta=observed(fid);p94=float(np.percentile(q[:,1],94))
 # Compare the model's lateral reach and high foliage to independent
 # directional observations. Ignore the one unobserved bin of 6798.
 sectors=[]
 for j in range(10):
  angle=j*np.pi/5
  def select(points):
   angles=np.arctan2(points[:,2],points[:,0])-angle
   return points[np.abs(np.angle(np.exp(1j*angles)))<np.pi/10]
  measured=select(q)
  if not len(measured):continue
  model=select(p.reshape(-1,3)-[x,y0,z])
  assert len(model)>0
  dr=abs(np.percentile(np.hypot(measured[:,0],measured[:,2]),90)-np.max(np.hypot(model[:,0],model[:,2])))
  dh=abs(np.percentile(measured[:,1],80)-np.percentile(model[:,1],95))
  sectors.append([dr,dh])
 err=np.mean(sectors,axis=0)
 assert len(sectors)==(9 if fid==6798 else 10)
 assert abs(branchTop-p94)<.16 and radius<widths[fid]+.26
 assert min(hull.distance(a) for a in [vegetation,*bounds])>1
 bounds.append(hull)
 gaps={k:round(hull.distance(v),3)for k,v in shapes.items()}
 assert min(gaps.values())>.5, (fid,gaps)
 # If the 200+ m high distance lens passes overhead, require vertical
 # clearance at both ends of every part within 50 cm of the canopy.
 for name,(line,high,low) in elevated.items():
  horiz=line.distance(hull)
  if horiz>.5:continue
  near=sh.get_coordinates(line.intersection(hull.buffer(.5)))
  frac=sh.line_locate_point(line,sh.points(near),normalized=True)
  delta=np.min(high+frac*(low-high))-np.max(p[:,:,1])
  assert delta>.5,(fid,name,delta)
  gaps[name+'-vertical']=round(float(delta),3)
 result.append(dict(id=fid,observedSectors=len(sectors),sectorAverageAbsDifferenceRH=err.round(4).tolist(),xyz=[round(x,5),round(y0,5),round(z,5)],groundSamples=ng,laserCount=len(q),observedP94=round(p94,3),triangleCount=n,height=round(branchTop,4),radius=round(radius,4),crownArea=round(hull.area,3),rootDepth=round(y0-entry[:,1].max(),3),clearances=gaps,nearestPlant=round(hull.distance(vegetation),3)))
# Require each generator triangle exactly once in the native packed cell.
packedStart=pos.tobytes().find(garden[0].tobytes())
if os.environ.get('GARDEN_MODE')!='model':
 assert packedStart>=0 and packedStart%36==0, 'garden missing from current cell'
 baseIndex=packedStart//36
 assert col[baseIndex:baseIndex+garden.shape[1]].tobytes()==garden[1].tobytes()
 assert pos.tobytes().count(garden[0].tobytes())==1
print(json.dumps(dict(sightLines=len(lines)+len(elevated)-2,firstTriangle=packedStart//36,sha=hashlib.sha256(body).hexdigest(),trees=result),indent=1))
