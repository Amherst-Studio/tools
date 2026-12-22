"""Reproduce approximate sightlines for the southbound East rehearsal.
Screen coordinates are comparative predicted projections, not Unity hit tests.
"""
from pathlib import Path
import sys,json,zlib,struct
import numpy as np
sys.path[:0]=['scripts/park']
from grade import Heights
from math import sin,cos,radians,exp,tan
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.source-versions/east-court-release-01/Unity/Assets')
out=Path(__file__).parent
def j(p):return json.loads(Path(p).read_bytes())
base=root/'StreamingAssets/Amherst'
cells=j(base/'index.bin')
def get(tag):
 off,n,size=cells[tag]
 with (base/'world.bin').open('rb') as f:
  f.seek(off)
  b=zlib.decompress(f.read(n))
 return json.loads(b[4:4+struct.unpack_from('<I',b)[0]])
def kit(k):
 with (base/'kit.bin').open('rb')as f:
  for _ in range(k):
   sz=int.from_bytes(f.read(4),'little')
   f.seek(sz,1)
  sz=int.from_bytes(f.read(4),'little')
  return np.frombuffer(f.read(sz//2),'<f4').astype(float).reshape(-1,3)
def extent(instance):
 k,x,y,z,yaw,sx,sy,sz=instance
 points=kit(k)*[sx,sy,sz]
 pts=points.copy()
 pts[:,[0,2]]=points[:,[0,2]]@np.array([[cos(yaw),sin(yaw)],[-sin(yaw),cos(yaw)]])
 return pts+[x,y,z]
def east(i):
 def ease(a,b):
  f=float(np.clip((i-a)/(b-a),0,1))
  return f**2*(3-2*f)
 return radians(197-7*ease(0,44)+10*ease(70,192)+6.5*ease(228,307)+41.5*ease(340,421))
heights=Heights(root)
trace=np.array([[161.036,-476.15],[159.98527,-469.27806],[159.21107,-464.21745],[158.33666,-458.44832],[157.53169,-458.58868],[154.26,-459.15]])
player=np.array([160.12,-476.36])
ticks=0
angle=radians(197)
focal=540/tan(radians(29))
shots={}
for idx,target in enumerate(trace):
 while np.linalg.norm(target-player)>.052:
  player+=(target-player)/np.linalg.norm(target-player)*1.63/30
  angle+=(east(ticks)-angle)*(1-exp(-19/30))
  ticks+=1
 if idx not in (1,3):continue
 name='fork' if idx==1 else 'approach'
 direction=np.array([sin(angle),-cos(angle)])
 right=np.array([cos(angle),sin(angle)])
 eye=player-direction*3.12
 eyeheight=max(heights.height(*player)+1.78,heights.height(*eye)+1.53)
 aim=heights.height(*(player+direction*2.34))+.61
 tilt=np.arctan2(eyeheight-aim,5.46)
 print(name,ticks,player,eye,eyeheight,angle*180/np.pi,tilt*180/np.pi)
 shots[name]=dict(steps=ticks,player=player.tolist(),eye=[*eye,eyeheight],yawDeg=np.degrees(angle),downDeg=np.degrees(tilt),candidates=[])
 for h in j('scripts/next-court/estate.json')['rows']:
  if h['kind'] not in ('shop','home'):continue
  tag=','.join(map(str,h['cell']))
  hits=[p for p in get(tag)[0]if p[1:4:2]==h['anchor']]
  if len(hits)!=1:continue
  row=hits[0]
  p=extent(row)
  xy=p[:,[0,2]]-eye;dy=p[:,1]-eyeheight
  z=xy@direction
  d=z*cos(tilt)-dy*sin(tilt)
  if d.min()<=0 or d.min()>115:continue
  px=960+focal*(xy@right)/d
  py=540-focal*(z*sin(tilt)+dy*cos(tilt))/d
  if px.max()<=0 or px.min()>=1920:continue
  box=np.array([px.min(),py.min(),px.max(),py.max()]).round().astype(int).tolist()
  print(h['structure'],row[0],box)
  shots[name]['candidates'].append(dict(structure=h['structure'],model=row[0],predictedBounds=box))
print('total',ticks)
(out/'sightlines.json').write_text(json.dumps(shots,indent=2)+'\n')
