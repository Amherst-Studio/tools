"""Check 4571 in the generator before any Unity pack. Use from project root with shapely >= 2.1."""
import subprocess as sp, json, sys
from pathlib import Path
import numpy as np
from shapely import Polygon, Point, LineString, union_all, polygons
f=Path(__file__).parent
p=json.loads((f/'record.json').read_text())
assert p==json.loads(sp.check_output([sys.executable,'-IB',str(f/'survey.py')]))
node="""
import {Model} from './src/models.js'
import {home4571,solids4571,world,ground,stairs4571,lot,record} from './"""+str(f.resolve().relative_to(Path.cwd()))+"""/house.mjs'
import {terrainPatch} from './scripts/hillside.mjs'
const m=new Model()
home4571(m)
const shell=m.pos.length/9
for(const q of lot.triangles)terrainPatch(m,q,.026,-2)
for(const q of lot.walk.triangles)terrainPatch(m,q,.036,(m,pts)=>{for(const [x,y,z] of pts){m.pos.push(x,y,z);m.col.push(-17,x/3.4,z/3.4)}})
const Q=Array.from({length:21},(_,i)=>ground(-4.4412482+.27*(i-10)/10,4.897)+.036)
console.log(JSON.stringify({pos:m.pos,col:m.col,shell,box:solids4571(),stairs4571,Q}))
"""
m=json.loads(sp.check_output(['node','--input-type=module','-e',node]))
r=p['record']; L=p['lot']; E=p['evidence']; d=Polygon(E['surveyDrive']);w=Polygon(E['surveyWalk'])
t=Polygon(r['worldRing']); cl=LineString(E['cl'])
assert t.is_valid and len(r['outline'])==9 and len(E['cl'])==3
cos=np.cos(r['yaw']);sin=np.sin(r['yaw']);M=np.array([[cos,-sin],[sin,cos]])
xyz=np.array(m['pos'],dtype=np.float32).astype(float).reshape(-1,3,3)
c=np.array(m['col'],dtype=np.float32).reshape(-1,3,3)
assert xyz.shape==c.shape and np.isfinite(xyz).all() and np.isfinite(c).all()
if len(sys.argv)>1:
 resources=Path(sys.argv[1])
 east=np.fromfile(resources/'East.bytes',dtype='<u4',count=5)
 key,shellEnd,deckStart,deckEnd,parcelEnd=map(int,east)
 assert key==0x31534145 and m['shell']<shellEnd<deckStart<deckEnd<parcelEnd
 packed=np.memmap(resources/'Cherry.bytes',dtype='<f4',mode='r',offset=76).reshape(2,-1,3,3)
 for src,b in zip([xyz,c],packed):
  assert np.array_equal(src[:m['shell']],b[:m['shell']])
 pavement=np.isin(packed[1,shellEnd:deckStart,0,0],[-2,-17])
 for src,b in zip([xyz,c],packed):
  n=m['shell']
  data=b[shellEnd:deckStart][pavement]
  # Position and material tag. UVs on apron rotate by its retained car line.
  if src is xyz:assert np.array_equal(src[n:],data)
  else:assert np.array_equal(src[n:,:,0],data[:,:,0])
 print('Compiled shell and local pavement match', resources)
origin=[r['x'],r['z']]
local=xyz.copy();local[:,:,[0,2]]=(xyz[:,:,[0,2]]-origin)@M;local[:,:,1]-=r['base']
tag=c[:,0,0]
def find(layer):return union_all(polygons(xyz[tag==layer][:,:,[0,2]]))
A=find(-2);W=find(-17)
assert W.intersection(A).area>.032 and W.intersection(w).area/w.area>.9998
assert t.intersection(A).area<.0006 and t.intersection(W).area<.0006
assert W.buffer(.0001).contains(cl)
assert A.intersection(d).area/d.area>.90
assert len(m['box'])==3 and np.array_equal(m['box'][0][5],np.ravel(r['worldRing']))
assert np.max(np.abs(np.array(r['outline'])@M.T+origin-r['worldRing']))<1e-6
assert len(p['openings'])==30
axis=p['openings'][0]['u']
assert abs(((cl.coords[-1]-np.array(origin))@M)[0]-axis)<1e-6
for box,sign in zip(m['box'][1:],(-1,1)):
 u,v=(box[:2]-np.array(origin))@M
 assert abs(u-axis-sign*.590)<1e-6 and abs(v-4.255)<1e-6
 assert box[2:5]==[.138,1.01,r['yaw']]
 assert abs(u-axis)-box[2]/2>.52
assert W.union(A).buffer(.0002).contains(cl.buffer(.27,cap_style='flat').difference(t.buffer(.01)))
g=p['openings'][1]
sill=LineString([[g['u']+m*g['w']/2,g['v']]@M.T+origin for m in [-1,1]])
assert A.buffer(.0002).contains(sill)
assert len(m['stairs4571'])==4
stepHeights=[]
for l,b,t0,t1,h in m['stairs4571']:
 q=local[(tag==-30)&(abs(local[:,0,1]-h)<.00002)]
 assert len(q)==2
 shape=union_all(polygons(q[:,:,[0,2]]))
 assert abs(shape.area-(b-l)*(t1-t0))<.0001
 stepHeights.append(h)
rises=stepHeights[0]-np.array(m['Q'])
assert min(rises)>.095 and max(rises)<.18 and max(np.diff(stepHeights))<.135
assert (tag==-10).sum()==8
norm=np.cross(local[:,1]-local[:,0],local[:,2]-local[:,0])
assert np.min(norm[tag==-10,1])>0 and np.min(norm[tag==-30,1])>0
for i in (0,1):
 section=local[tag==-10][i*4:i*4+4]
 v=section[:,:,2]
 f=[v*a+b for a,b in p['planes'][i]]
 assert abs(section[:,:,1]-np.minimum(*f)).max()<.00006
 assert p['stats'][i]['oldMedian']>p['stats'][i]['newMedian'] and p['stats'][i]['newMedian']<.05
# In the exact frame of each cut no siding may span a jamb or a pane.
clad=local[tag==-1]
for o in p['openings']:
 a=o['a'];ca,sa=np.cos(a),np.sin(a)
 q=clad.copy()
 q[:,:,[0,2]]=(clad[:,:,[0,2]]-[o['u'],o['v']])@np.array([[ca,-sa],[sa,ca]])
 q[:,:,1]-=o['y']
 q=q[(abs(q[:,:,2])<.03).all(axis=1)]
 assert len(q)>0
 face=union_all(polygons(q[:,:,:2]))
 w0=o['w']/2-.001
 assert face.intersection(Polygon([(-w0,.001),(w0,.001),(w0,o['h']-.001),(-w0,o['h']-.001)])).area<.00001
print(dict(shell=m['shell'],windows=len(p['openings'])-2,groundDrive=A.area,groundWalk=W.area,cl=cl.length,
 walkCoverage=W.intersection(w).area/w.area,driveCoverage=A.intersection(d).area/d.area,driveWalkOverlap=W.intersection(A).area,
 driveHouseOverlap=A.intersection(t).area,walkHouseOverlap=W.intersection(t).area,riseAtAxis=rises[10],riseMin=min(rises),riseMax=max(rises)))
