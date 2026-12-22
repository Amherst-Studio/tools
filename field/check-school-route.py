"""Read-only CSV and packed geometry checks. No Unity or native build."""
from pathlib import Path
import io, hashlib, json, math, subprocess, zlib
import numpy as np, shapely as sh
h=Path(__file__).resolve().parent
world=Path('Unity/Assets/StreamingAssets/Amherst')
def csv(mode):
 raw=subprocess.check_output(['node',str(h/'school-route.mjs'),mode])
 if mode=='original': assert raw==Path('output/farmroad-study/walk.csv').read_bytes()
 return raw, np.loadtxt(io.BytesIO(raw),delimiter=',')
def xyz(mesh):
 pts=mesh[:,0][:,:,[0,2]].astype(float)
 return pts
def area(mesh):
 return sh.union_all(sh.polygons(xyz(mesh)))
def load(cell):
 off,n,size=json.loads((world/'index.bin').read_bytes())[cell]
 with (world/'world.bin').open('rb')as f:f.seek(off);data=zlib.decompress(f.read(n))
 assert len(data)==size
 at=4+int.from_bytes(data[:4],'little');end=at+288*288*4
 return json.loads(data[4:at]),np.frombuffer(data[at:end],np.uint8).reshape(288,288,4),np.frombuffer(data[end:],'<f').reshape(2,-1,3,3).swapaxes(0,1)
# Select by actual triangle IDs, excluding the bike slab sawcuts.
meta,pixels,mesh=load('0,2');plan=json.loads(Path('scripts/wildwood/pad.json').read_bytes())
X,Z,A=plan['axes']['origin'];C,S=np.cos(A),np.sin(A)
rx=np.array([[C,S],[-S,C]])
pad=sh.Polygon(np.asarray(plan['ring'])@rx+[X,Z])
floor=mesh[np.isin(mesh[:,1,0,0],[-32,-30])]
floor=floor[~sh.contains_xy(pad,*xyz(floor).mean(axis=1).T)]
W=area(floor)
assert len(floor)==1359 and W.geom_type=='Polygon' and not W.interiors
def obstacles():
 for i in [-1,0,1]:
  for j in [1,2,3]:
   for x,z,w,d,a,poly,*rest in load(f'{i},{j}')[0][1]:
    if poly:
     yield sh.make_valid(sh.Polygon(np.asarray(poly).reshape(-1,2))).buffer(.24)
    else:
     c,s=math.cos(a),math.sin(a)
     yield sh.Polygon(np.asarray([[-1,-1],[1,-1],[1,1],[-1,1]])*[w/2+.24,d/2+.24]@[[c,s],[-s,c]]+[x,z])
obs=list(obstacles())
# A bounding circle covers either parked vehicle at all headings.
car=sh.Point(59.6,300).buffer(math.hypot(2.23+.17,1.015)+.28)
posts=sh.MultiPoint([p['point'] for p in json.loads(Path('scripts/field/posts.json').read_bytes())['posts']])
tri=xyz(floor)
lookup=sh.STRtree(sh.polygons(tri))
def grade(pts):
 code="""import {height} from './scripts/graded-height.mjs'
 import {readFileSync} from 'node:fs'
 console.log(JSON.stringify(JSON.parse(readFileSync(0)).map(q=>height(...q))))"""
 return np.asarray(json.loads(subprocess.check_output(['node','--input-type=module','-e',code],input=json.dumps(pts.tolist()).encode())))
def contact(pts):
 # Height over the packed walk, excluding the intentionally flush crossing.
 a,b=lookup.query(sh.points(pts),predicate='intersects')
 assert np.array_equal(np.unique(a),np.arange(len(pts)))
 y=np.full(len(pts),-np.inf)
 weights=np.linalg.solve(np.concatenate([tri[b],np.ones((len(b),3,1))],axis=2).swapaxes(1,2),np.c_[pts[a],np.ones(len(a))][:,:,None])
 np.maximum.at(y,a,(weights[:,:,0]*floor[b,0,:,1]).sum(axis=1))
 delta=y-grade(pts)
 assert np.min(delta)>.0119 and np.max(delta)<.0581
 assert np.max(abs(np.diff(y)))<.005
 return dict(lift=[float(delta.min()),float(delta.max())],largestStepRise=float(np.max(abs(np.diff(y)))))
def replay(points,reverse,check):
 # Approximate the test's corrected 5 cm stepping without predicting Unity frames.
 if reverse:points=points[::-1].copy()
 p=points[0].astype(np.float32);spots=[p];k=[]
 for i,target in enumerate(points[1:].astype(np.float32),start=1):
  while (d:=np.linalg.norm(target-p))>.034:
   p=p+(target-p)*np.float32(.05/d)
   spots.append(p);k.append(80-i if reverse else i)
   assert len(k)<18000
 raw=np.asarray(spots,dtype=float)
 length=float(np.linalg.norm(np.diff(raw,axis=0),axis=1).sum())
 assert 801<length<817 and np.linalg.norm(raw[-1]-points[-1])<.035
 stats=dict(estimatedTravelM=length,estimatedSteps=len(k))
 leg=raw[1:][np.isin(k,np.arange(12,20))]
 outside=~sh.intersects_xy(W,*leg.T)
 stats.update(legSamples=len(leg),offWalkSamples=int(outside.sum()))
 if check:
  assert not outside.any()
  stats.update(contact(leg))
 return stats
def metrics(raw,r,check):
 leg=sh.LineString(r[11:20]);window=sh.LineString(r[10:20])
 off=leg.difference(W).length
 body=min(map(window.distance,obs))
 clearance=leg.distance(W.boundary)
 assert window.distance(car)>1 and window.distance(posts)>.7
 if check:
  assert off==0 and W.contains(leg) and clearance>.62
  assert body>1
  # The crossing is the segment before the changed walk. Once on the walk
  # the remaining leg is connected to the retained hall.
  assert window.intersection(W).geom_type=='LineString'
  side=sh.line_interpolate_point(window,np.linspace(0,window.length,3000))
  samples=np.asarray(sh.get_coordinates(side))
  i,j=np.floor((samples-[0,288])*2).astype(int).T
  r0,_,b0,_=pixels[j,i].T;assert not (b0>r0*1.7).any()
 return dict(sha256=hashlib.sha256(raw).hexdigest(),polylineLengthM=sh.LineString(r).length,westM=leg.length,offPavementM=off,minimumWalkEdgeM=clearance,minBufferedBuildingM=body,minSignAxisM=window.distance(posts),minDiagnosticVehicleEnvelopeM=window.distance(car),outbound=replay(r,False,check),home=replay(r,True,check))
raw,a=csv('original');new,b=csv('surveyed')
changed=np.flatnonzero(np.any(a!=b,axis=1)).tolist()
assert changed==[11,12,13,14,15,16,18]
assert a.shape==b.shape==(80,2)
for n in [0,5,19,37,50,62,79]:
 for i in [n,79-n]:assert np.array_equal(a[i],b[i])
print(json.dumps(dict(changed=changed,original=metrics(raw,a,False),surveyed=metrics(new,b,True)),indent=2))
