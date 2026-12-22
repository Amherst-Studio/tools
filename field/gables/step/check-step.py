"""Compile and exercise just the C# contact reader against a candidate pack.
From repository root use GIS Python -IB check-step.py RESOURCES WRITABLE_TEMP.
The second argument is a scratch directory for console test artifacts only.
"""
from pathlib import Path
import sys, json, hashlib, subprocess
import numpy as np
import shapely as sh
from shapely.affinity import rotate
if not __debug__:raise SystemExit('Run with assertions enabled')
folder=Path(__file__).resolve().parent
sys.path.insert(0,str(folder))
from build import build
if len(sys.argv)!=3:raise SystemExit('check-step.py RESOURCES WRITABLE_TEMP')
resources=Path(sys.argv[1])
work=Path(sys.argv[2]).resolve()
assert resources.is_dir() and not work.is_relative_to(resources.resolve())
work.mkdir(exist_ok=True,parents=True)
ch=resources/'Cherry.bytes';pk=np.fromfile(resources/'LoopPackets.bytes','<i4')
raw=np.memmap(ch,mode='r',dtype='<f4',offset=76).reshape(2,-1,3,3)
assert tuple(pk[:3])==(0x3148434c,raw.shape[1],10)
k=3
for i in range(10):
 n=pk[k];k+=1
 runs=pk[k:k+2*n].reshape(-1,2);k+=2*n
 if i==8:
  src=np.concatenate([raw[:,idx:idx+count]for idx,count in runs],axis=1)
assert k==len(pk)
packet=work/'8.bin';src.tofile(packet)
run=build(work)
P,C=src
def contacts(tag):return P[C[:,0,0]==tag].astype(float)
drive,walk,caps=map(contacts,(-2,-17,-30))
assert tuple(map(len,(drive,walk,caps)))==(217,46,22)
assert np.all(np.diff(caps[::2,0,1])>0)
print('Cherry SHA256',hashlib.sha256(ch.read_bytes()).hexdigest(),'packet',len(P),'faces')
def load(p):return json.loads(Path(p).read_bytes())
lots=load(resources/'LoopPlants.json')['lots']
assert not any(k[-1]==7741 for var in ('floors','rails')for k in lots[var])
stairs=lots['stairs']
probes=np.array(next(s['probes'] for s in stairs if s['id']==7741))
control=np.array([q for s in stairs if s['id']!=7741 for q in s['probes']])
assert len(probes)==11 and len(control)==48
spec=load('scripts/field/stroll/next/plan.json')['sites']['4591']['survey']
shape=load('scripts/field/bend/stations.json')['solids']
def solid(s):
 x,z,w,h,t,p=s
 if p:return sh.Polygon(np.asarray(p).reshape(-1,2))
 return rotate(sh.box(x-w/2,z-h/2,x+w/2,z+h/2),t,origin=(x,z),use_radians=True)
barriers=sh.union_all(list(map(solid,shape)))
assert len(shape)==4
def route(P,spacing,offset=0):
 L=sh.LineString(P)
 station=np.r_[np.arange(0,L.length,spacing),L.length]
 C=sh.get_coordinates(sh.line_interpolate_point(L,station))
 dx=np.gradient(C,axis=0)
 return C+offset*dx[:,::-1]*[-1,1]/np.linalg.norm(dx,axis=1)[:,None]
front=np.array(spec['SWALK_CL']['6409']['xz'])
front[-1]+= .36*(front[-2]-front[-1])/np.linalg.norm(front[-2]-front[-1])
front[0]+=.42*(front[0]-front[1])/np.linalg.norm(front[0]-front[1])
rear=probes[::-1,:2]
groups={'controls':control[:,:2],'centers':probes[:,:2],'asphalt':drive.mean(1)[:,::2],
        'walk':walk.mean(1)[:,::2],'caps':caps.mean(1)[:,::2]}
for station,path in [('front',front),('rear',rear)]:
 for step in [0.003,1.63/30,3.95/30]:
  for direction in [-1,1]:
   for bias in [-.19,0,.19]:
    points=route(path[::direction],step,bias)
    gap=sh.distance(sh.points(points),barriers).min()
    assert gap>.24,(station,step,direction,bias,gap)
    groups[station,step,direction,bias]=points
# Explicitly exercise both owners of the new seam and the graded endpoints.
for name,tri in [('street',drive),('path',walk)]:
 seam=np.unique(tri[tri[:,:,0]==720][:,2])
 assert len(seam)==(2 if name=='street' else 3)
 groups[name]=np.array([[720+dx,z]for z in np.linspace(seam.min()+.04,seam.max()-.04,50) for dx in (-.01,0,.01)])
points=np.concatenate(list(groups.values())).astype('<f4')
js="""import {readFileSync}from'node:fs'
import {height}from'./scripts/graded-height.mjs'
const b=readFileSync(0),v=new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)
const y=Float32Array.from({length:v.length/2},(_,i)=>height(v[i*2],v[i*2+1]))
process.stdout.write(Buffer.from(y.buffer))
"""
ground=np.frombuffer(subprocess.check_output(['node','--input-type=module','-e',js],input=points.tobytes()),'<f4').astype(float)
base=ground.copy()
# Other houses supply their own prior top to this reader. A 4591 call
# must leave those values unchanged.
base[:len(control)]=control[:,2]
tests=np.column_stack((points,ground,base))
result=np.array(run(packet,tests))
assert len(result)==len(points) and np.isfinite(result).all()
assert (result>=base-.000002).all()
peak={};entry=0;minimum=1;worst=0
for key,group in groups.items():
 count=len(group);span=slice(entry,entry+count)
 p=points[span].astype(float);g=ground[span];y=result[span];entry+=count
 if isinstance(key,str):
  if key=='controls':delta=y-control[:,2]
  elif key=='centers':delta=y-probes[:,2]
  elif key=='caps':delta=y-caps[:,0,1]
  elif key=='path':delta=y-g-.036
  elif key=='walk':
   # Reconstruct the single front step independently from the roof study.
   # Path triangles extend under the entire stoop.
   axis=spec['SWALK_CL']['6409']['uv'][-1]
   h=load('scripts/field/bend/stations.json')['record']
   c,s=np.cos(h['yaw']),np.sin(h['yaw'])
   u,v=((p-h['origin'])@np.array([[c,-s],[s,c]])-axis).T
   f=np.where(abs(u)<=.695,np.clip(.5+(.72-v)/.135,0,1),0)
   delta=y-((1-f)*(g+.036)+f*(-19.57))
  else:delta=y-g-.026
  worst=max(worst,max(abs(delta)))
  assert max(abs(delta))<.00014,(key,max(abs(delta)),p[np.argmax(abs(delta))])
  continue
 station,step,direction,bias=key
 gap=sh.distance(sh.points(p),barriers).min()
 minimum=min(gap,minimum)
 if direction<0:y=y[::-1];g=g[::-1]
 if station=='rear':
  assert abs(y[-1]+19.63)<.0001 and abs(y[0]-g[0])<.0001
  assert min(np.diff(y))>-.005
 else:
  assert abs(y[-1]+19.57)<.0001 and abs(y[0]-g[0]-.026)<.0001
  assert min(y-g)>.0258,('Pavement gap',key,min(y-g))
 delta=max(abs(np.diff(y)))
 assert delta<(.012 if step==.003 else .080 if step<.1 else .19),(key,delta)
 peak[station,step]=float(max(peak.get((station,step),0),delta))
print('Samples',entry,'centers',len(probes),'unaffected probe inputs',len(control),'largest error m',worst)
print('Minimum solid distance',minimum,'peak step deltas',peak)
