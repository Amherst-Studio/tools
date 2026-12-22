"""Original USGS point subsets from existing local cache, no network calls."""
import laspy,hashlib,sys,json,io
from pathlib import Path
import numpy as np
from pyproj import Transformer
src='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
root=Path('.cache/roof-scan')/src
dest=Path(__file__).parent
def fetch(name):
 for base in (root,dest):
  if (base/name).is_file():return (base/name).read_bytes()
 if name.startswith('ept-data/'):
  f=Path('.cache/junction-poles')/Path(name).name
  if f.is_file():return f.read_bytes()
 raise ValueError('Missing public block '+name)
ept=json.loads(fetch('ept.json'))
tr=Transformer.from_crs(4326,3857,always_xy=True)
def project(x,z):return tr.transform(x/82350-72.515,42.39-z/111090)
xmin,ymin=project(525,1600)
xmax,ymax=project(547,1563)
x0,y0,z0,x1,y1,z1=ept['bounds']
blocks={}
def visit(node):
 for k,n in json.loads(fetch('ept-hierarchy/'+node+'.json')).items():
  level,ix,iy,iz=map(int,k.split('-'));w=(x1-x0)/2**level
  x,y,z=x0+ix*w,y0+iy*w,z0+iz*w
  if x>xmax or x+w<xmin or y>ymax or y+w<ymin or z>300 or z+w<0:continue
  if n==-1:
   assert k!=node
   visit(k)
  elif n>0:blocks[k]=n
visit('0-0-0-0')
if '--size' in sys.argv:
 print(len(blocks),sum(blocks.values()),'Missing',[k for k in blocks if not (root/'ept-data'/(k+'.laz')).is_file()])
 sys.exit()
points=[];report=[]
for key,n in blocks.items():
 b=fetch('ept-data/'+key+'.laz')
 data=laspy.read(io.BytesIO(b),laz_backend=laspy.LazBackend.Lazrs)
 assert len(data.points)==n
 x,y=np.asarray(data.x),np.asarray(data.y)
 keep=(x>=xmin)&(x<=xmax)&(y>=ymin)&(y<=ymax)&(data.withheld==0)
 lon,lat=tr.transform(x[keep],y[keep],direction='INVERSE')
 pts=np.stack([(lon+72.515)*82350,(42.39-lat)*111090,np.asarray(data.z)[keep],np.asarray(data.classification)[keep],np.asarray(data.intensity)[keep]],1)
 points.append(pts)
 report.append([key,n,hashlib.sha256(b).hexdigest(),len(pts)])
p=np.vstack(points)
site=json.loads((dest/'stops.json').read_text())
hits=[]
for a in site['approaches']:
 x,z=a['post']
 d=np.hypot(p[:,0]-x,p[:,1]-z)
 road=p[(p[:,3]==2)&(d<1.1)]
 y=np.median(road[:,2])
 obj=p[(d<.75)&(p[:,3]!=2)&(p[:,2]-y>1.7)&(p[:,2]-y<3.6)]
 assert len(obj)==6 and np.linalg.norm(np.mean(obj[:,:2],0)-a['post'])<.11
 hits.append(dict(source=a['supportId'],nearGround=len(road),ground=round(float(y),3),nearObjects=len(obj),
             hits=np.column_stack((obj[:,:2],obj[:,2]-y,obj[:,4])).round(4).tolist()))
print('USGS',len(blocks),'source blocks,',len(p),'hits')
print(json.dumps(hits))
expected=dict(project=src,blocks=report,n=len(p),results=hits)
reference=json.loads((dest/'stop-laser.json').read_text())
assert reference==expected
print("Verified the two support clusters. Sign faces require independent evidence.")
