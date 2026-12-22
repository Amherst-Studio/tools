"""Town footprint and 2015 heights for the rear of TOA09 STRUCTURES 4623."""
from pathlib import Path
import json,numpy as np,shapely as sh,sys,subprocess,math
sys.path.insert(0,'scripts')
from amherst_2009 import read
def load(p):return json.loads(Path(p).read_text())
src=load('src/neighborhood-roofs.json')
A=src['homes'][63]
assert A['record']=='116928_906223'
X,Z,Y=A['x'],A['z'],A['base']
b={i:g for i,t,g in read('STRUCTURES',(488,-1327,507,-1351)) if i in (4623,6032,7761,7764)}
p=sh.get_coordinates(b[4623])
a=math.atan2(*(p[18]-p[17])[::-1])+math.pi
r=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
local=lambda p:(p-[X,Z])@r
world=lambda p:p@r.T+[X,Z]
H,D,E,W=[sh.transform(b[i],local) for i in (4623,6032,7761,7764)]
cloud=np.load(Path('.cache/roof-scan')/src['project']/'orchard.npy',mmap_mode='r')
pp=cloud[(abs(cloud[:,0]-499)<13)&(abs(cloud[:,1]+1340)<12)].astype('float64')
pp[:,2]-=95+Y
pp[:,:2]=local(pp[:,:2])
u,v,y,cl,last=pp.T
def grade(points):
 code="""import {height} from './scripts/graded-height.mjs'
 import {readFileSync} from 'node:fs'
 console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(q=>height(...q))))
 """
 return np.array(json.loads(subprocess.check_output(['node','--input-type=module','-e',code],input=json.dumps(world(points).tolist()).encode())))-Y
def roundtr(p):
 if isinstance(p,dict):return {k:roundtr(q) for k,q in p.items()}
 if isinstance(p,np.ndarray):return roundtr(p.tolist())
 if isinstance(p,(list,tuple)):return [roundtr(q) for q in p]
 if isinstance(p,(float,np.floating)):return round(float(p),7)
 if isinstance(p,np.integer):return int(p)
 return p
def ring(g):return sh.get_coordinates(g)[:-1]
def panel(g,y):
 # Clockwise viewed from above in our local east/south frame.
 p=ring(sh.orient_polygons(g,exterior_cw=True))
 faces=[]
 for tri in sh.get_parts(sh.constrained_delaunay_triangles(g)):
  faces.append([int(np.linalg.norm(p-pt,axis=1).argmin()) for pt in ring(sh.orient_polygons(tri,exterior_cw=True))])
 return dict(h=y,ring=p,faces=faces)
boundary=7.98
pick=sh.contains_xy(D.buffer(-.18),u,v)&(cl==1)&(last==1)&(y>0)&(y<1.26)&(u<12.65)&(v>-10.04)
plates=[]
for g,sel in [(D.intersection(sh.box(-20,-20,boundary,0)),u<boundary),
              (D.intersection(sh.box(boundary,-20,20,0)),u>=boundary)]:
 samples=y[pick&sel]
 height=round(np.median(samples),2)
 plates.append(dict(**panel(g,height),n=len(samples),p05_50_95=np.percentile(samples,[5,50,95])))
assert [p['h'] for p in plates]==[.83,.70]
rails=[];runs=[]
for id,g,ix,start,end,v0,steps in [(7761,E,1,12.3983562,9.5771841,-11.0823068,12),
 (7764,W,0,1.6486543,3.8816732,-11.092285,11)]:
 toe=grade(np.array([[start,v0]]))[0]
 peak=plates[ix]['h']
 rise=(peak-toe)/(steps+1)
 length=(end-start)/steps
 caps=[]
 for k in range(steps):
  l,b=sorted([start+k*length,start+(k+1)*length])
  if k==0:
   if start<end:l-=.001
   else:b+=.001
  if k==steps-1:
   if start<end:b+=.001
   else:l-=.001
  surf=g.intersection(sh.box(l,-20,b,0))
  caps.append(panel(surf,toe+(k+1)*rise))
 assert abs(sum(sh.Polygon(f['ring']).area for f in caps)-g.area)<1e-6
 area=(np.hypot(u-start,v-v0)<1.4)&(cl==2)
 p=pp[area]
 nearby=grade(p[:,:2])
 meas=pp[sh.contains_xy(g,u,v)&(cl==1)&(last==1)&(y<2)]
 runs.append(dict(id=id,centerV=v0,toe=start,crest=end,grade=toe,peak=peak,run=length,rise=rise,treads=caps,
    terrainN=len(p),medianGround=np.median(p[:,2]),medianDelta=np.median(p[:,2]-nearby),lastPointsUVY=meas[:,:3]))
def rail(p,q,h,k):
 rails.append([list(p),list(q),h,k])
d,e,w=map(ring,(D,E,W))
rail(d[1],(boundary,d[1][1]),.83,.83)
rail((boundary,d[1][1]),d[2],.70,.70)
for i in range(3,8):rail(d[i],d[i+1],.70,.70)
rail(e[0],e[1],.70,runs[0]['grade']+runs[0]['rise'])
rail(w[0],w[-1],.83,runs[1]['grade']+runs[1]['rise'])
feet=np.array([[4.09,-11.289],[6.146,-11.289],[9.31,-11.289],[4.668,-8.29],[7.71,-8.29],
  [10.27,-10.357],[12.69,-10.357],[13.47,-9.39],[13.47,-8.56],[12.76,-7.901]])
assert sh.contains_xy(D,*feet.T).all()
result=dict(id=A['record'],x=X,z=Z,base=Y,yaw=a,split=boundary,
  survey={str(i):ring(g) for i,g in zip([6032,7761,7764],[D,E,W])},plates=plates,runs=runs,rails=rails,
  supports=np.column_stack([feet,grade(feet)]))
print(json.dumps(roundtr(result),separators=(',',':'),allow_nan=False))
