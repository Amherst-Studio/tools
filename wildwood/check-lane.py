"""Read-only CPU audit of the west bend of Wildwood School's road 2277.
Run with .cache/alignment/tools/bin/python -B scripts/wildwood/check-lane.py.
By default verify the live route files against the registered west bend.
Use --trial FOLDER for the isolated pair before installing the files.
"""
import argparse,struct,json,math
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Assertions are required')
parser=argparse.ArgumentParser()
parser.add_argument('--trial',type=Path)
args=parser.parse_args()
routes=args.trial/'pair' if args.trial else Path('.')
controls=args.trial/'paint-pair' if args.trial else Path('.')
root=Path('Unity/Assets')
def read(path):return json.loads(path.read_bytes())
packet=read(Path('src/wildwood-parking.json'))
origin=np.array(packet['axes']['origin'][:2])
C,S=np.cos(packet['axes']['origin'][2]),np.sin(packet['axes']['origin'][2])
M=np.array([[C,-S],[S,C]])
def uv(X):return (np.asarray(X)-origin)@M
def xz(P):return np.asarray(P)@M.T+origin
delta=np.array(packet['registration']['offsetUV'])
assert np.allclose(delta,[.7124,-.5714])
tip=np.array(packet['median']['ring'])
isle=sh.Polygon(tip+delta)
stalls={item['id']:sh.LineString(np.array(item['line'])+delta) for item in packet['parking'] if 19588<=item['id']<=19601}
aisle=sh.union_all(list(stalls.values()))
assert len(stalls)==14 and isle.is_valid
extract=read(Path('src/map.json'))
osm=[r for r in extract['roads']if r[1]>=0][2277]
old=np.array(osm[2]).reshape(-1,2)
assert osm[:2]==['',0] and old.shape==(24,2)
def path(p):
 """Unity GuidedPath for unoffset type-zero road, start at p[0], angles in UV."""
 q=np.diff(p,axis=0); d=np.linalg.norm(q,axis=1); t=q/d[:,None]
 h=np.unwrap(np.arctan2(t[:,1],t[:,0]))
 bend=np.diff(h); trim=np.zeros(len(p)); half=np.abs(bend)*.5
 for i,v in enumerate(half):
  if .018<=v<=1.43:trim[i+1]=min(6.8,min(32,(1.08 if bend[i]>0 else 2.25)/(1-math.cos(v)))*math.tan(v))
 for i,x in enumerate(d):
  w=trim[i]+trim[i+1]
  if w>.94*x:trim[i:i+2]*=.94*x/w
 P=[p[0]];H=[h[0]];radii=[]
 def add(q,r):
  if math.hypot(*(P[-1]-q))>=.0005:P.append(q);H.append(r)
 for i,b in enumerate(bend):
  m=trim[i+1]
  if m<.03:add(p[i+1],h[i]+.5*b);continue
  radius=m/math.tan(half[i]);radii.append(radius)
  enter=p[i+1]-t[i]*m
  n=np.array([-t[i,1],t[i,0]])*math.copysign(radius,b)
  add(enter,h[i]); steps=max(2,math.ceil(abs(b)/.105))
  for j in range(1,steps):
   theta=b*j/steps
   add(enter+n*(1-math.cos(theta))+t[i]*(radius*math.sin(abs(theta))),h[i]+theta)
  add(p[i+1]+t[i+1]*m,h[i+1])
 add(p[-1],h[-1])
 return np.array(P),np.array(H),np.array(radii)
def hull(files,centers,lo,hi):
 """Static body bounds plus the most protruding tire at ANY steer or roll.
 Each wheel is enclosed by a sphere placed at its asset's actual pivot.
 The plates and the collision proxy are included even if larger than the art.
 """
 w=0
 for filename in files:
  raw=(root/'Resources'/f'{filename}.bytes').read_bytes();offset=4
  for _ in range(struct.unpack_from('<I',raw)[0]):
   tag,n,indices=struct.unpack_from('<3I',raw,offset)
   offset+=12
   pos=np.frombuffer(raw,dtype='<f4',offset=offset,count=n*8).reshape(n,8)[:,:3]
   offset+=n*32+indices*4
   if (filename=='Roadster' and tag in (3,6))or tag>=500:continue
   if tag<100:
    w=max(w,float(abs(pos[:,0]).max()))
    lo=min(lo,float(pos[:,2].min()));hi=max(hi,float(pos[:,2].max()))
   else:
    center=centers[tag//100-1]
    radius=float(np.linalg.norm(pos-center,axis=1).max())
    assert radius<.5,(filename,tag,radius)
    w=max(w,abs(center[0])+radius)
    lo=min(lo,center[2]-radius);hi=max(hi,center[2]+radius)
  assert len(raw)==offset
 return [w,lo,hi]
GT=[[(1 if i%2==0 else -1)*.975,.3837,1.4857 if i<2 else -1.313] for i in range(4)]
COUPE=[[.829,.361,1.324],[-.843,.358,1.325],[.824,.358,-1.326],[-.821,.358,-1.325]]
vehicles={'GT':hull(['Roadster','Afterhours/Cars/GTTrim'],GT,-1.97,2.12),
          'Coupe':hull(['Afterhours/Cars/Coupe'],COUPE,-2.15,2.33)}
# WorldData height from the survey, grading and final bridge override vertices,
# following the same triangular interpolation as the Unity player.
world=root/'StreamingAssets/Amherst'
survey=np.memmap(world/'survey.bin',mode='r',dtype='<i2',shape=(3900,5500))
grades=np.memmap(world/'grading.bin',mode='r',dtype=[('key','<u4'),('lift','<i2',(48,48))])
patch={int(k):v for k,v in zip(grades['key'],grades['lift'])}
override=read(world/'overpasses.bin')['vertices']
decks=dict(zip(override[::2],override[1::2]))
from functools import lru_cache
@lru_cache(None)
def vertex(x,z):
 a=(x+1)//2;b=(z+1)//2
 count=sum(int(survey[j,i])for j in [z//2,b]for i in [x//2,a])
 base=np.float32(count)*np.float32(.0125)-np.float32(95)
 data=patch.get(x//48+z//48*256);lift=int(data[z%48,x%48])if data is not None else 0
 whole=decks.get(x+11000*z)
 if whole is not None:lift=round(whole-1000*float(base))
 return float(base+np.float32(.001)*np.float32(lift))
def height(X,Z):
 x=(X+10800)/3;z=(Z+9300)/3;a=math.floor(x);b=math.floor(z);u=x-a;v=z-b
 if u+v<=1:return (1-u-v)*vertex(a,b)+u*vertex(a+1,b)+v*vertex(a,b+1)
 return (u+v-1)*vertex(a+1,b+1)+(1-u)*vertex(a,b+1)+(1-v)*vertex(a+1,b)
def bounds(points,head,obstacles):
 """Conservative lower bound. Evaluate rectangles every 20 mm including
 arc chord endpoints, subtract half a step plus worst half-angle corner travel.
 """
 q=np.diff(points,axis=0);lengths=np.linalg.norm(q,axis=1)
 count=np.ceil(lengths/.02).astype(int)
 S=np.concatenate([np.linspace(i,i+1,n,endpoint=False)for i,n in enumerate(count)]+[[len(count)]])
 xy=np.column_stack([np.interp(S,np.arange(len(head)),col)for col in points.T])
 h=np.interp(S,np.arange(len(head)),head)
 t=np.stack([np.cos(h),np.sin(h)],axis=-1);r=np.stack([-t[:,1],t[:,0]],axis=-1)
 out={}
 for label,(w,lo,hi)in vehicles.items():
  poly=sh.polygons(np.stack([xy+t*l+r*d for l,d in [(lo,w),(hi,w),(hi,-w),(lo,-w)]],axis=1))
  uncertainty=float(max((lengths+math.hypot(w,max(abs(lo),hi))*np.abs(np.diff(head)))/count))/2
  out[label]={k:float(sh.distance(poly,v).min())-uncertainty for k,v in obstacles.items()}
  out[label]['subtractedBound']=uncertainty
 return out
def railgrade(points,head):
 steps=np.r_[0,np.cumsum(np.linalg.norm(np.diff(points,axis=0),axis=1))]
 # Check actual interpolation on either side of the turn every ten cm.
 # Includes the full changed span, plus the approach from 10 m back.
 stations=np.arange(max(0,steps[-1]-61.6),steps[-1],.1)
 xy=np.column_stack([np.interp(stations,steps,col)for col in points.T])
 h=np.interp(stations,steps,head)
 grades=[];kinks=[];cross=[]
 for side in [-1.36,0,1.36]:
  rail=xz(xy+side*np.stack([-np.sin(h),np.cos(h)],axis=-1))
  alt=np.array([height(*q)for q in rail])
  lengths=np.linalg.norm(np.diff(rail,axis=0),axis=1)
  grade=np.diff(alt)/lengths
  grades.append(float(abs(grade).max()))
  chords=np.linalg.norm(rail[27:]-rail[:-27],axis=1)
  tangent=(alt[27:]-alt[:-27])/chords
  kinks.append(float(abs(tangent[27:]-tangent[:-27]).max()))
  cross.append(alt)
 return {'steepestPct':100*max(grades),'max2_7mGradeChangePctPts':100*max(kinks),'crossfallPct':100*float(abs(cross[0]-cross[-1]).max())/2.72}
def evaluate(source):
 alluv=uv(source)
 line=sh.LineString(alluv)
 bend=sh.LineString(alluv[17:])
 turns=np.diff(alluv[17:],axis=0)
 angles=np.unwrap(np.arctan2(turns[:,1],turns[:,0]))
 out=dict(loop=sh.LineString(alluv[7:]).length,wholeMin=line.distance(isle),westMin=bend.distance(isle),
  oppositeMin=bend.distance(aisle),nearestStripe=min(stalls,key=lambda i:bend.distance(stalls[i])),
  maxWestControlTurn=float(max(abs(np.diff(angles))))*180/math.pi)
 for rev in [False,True]:
  p=alluv[17:];g,h,r=path(p[::-1]if rev else p)
  guided=sh.LineString(g)
  out['reverse'if rev else 'forward']=dict(median=guided.distance(isle),outer=guided.distance(aisle),minRadius=float(min(r)),track=guided.length,
    curvature=railgrade(g[::-1],h[::-1]+math.pi)if rev else railgrade(g,h),
    clearance=bounds(g,h,{'median':isle,'outerStripe':aisle}))
 return out
ledger=read(Path('src/wildwood-registration.json'))
assert ledger['road']==2277
updated=old.copy()
steps=np.array(ledger['steps'])
assert np.array_equal(steps[:,:2],old[19:22])
updated[19:22]=steps[:,2:]
ids=[29874,29705,29536]
for target in [world/'routes.bin',Path('native/data/routes.bin')]:
 graph=read(routes/target)
 assert graph['roads'][2277]==['',0,updated.ravel().tolist()]
 for i,j in enumerate(ids):
  assert graph['nodes'][j][:2]==updated[i+19].tolist()
  assert set(graph['nodes'][j][2:])=={[30043,*ids][i],[*ids,29371][i+1]}
assert read(controls/root/'Resources/RoadRules.json')['profile'][2277][:3]==[0,1,0]
before=evaluate(old);after=evaluate(updated)
assert before['wholeMin']<2.8 and before['westMin']==before['wholeMin']
assert after['wholeMin']>=3.5 and after['westMin']>=3.6 and after['oppositeMin']>3.05
assert after['maxWestControlTurn']<before['maxWestControlTurn']
assert abs(after['loop']-before['loop'])<.50 and abs(after['loop']/before['loop']-1)<.002
for direction in ('forward','reverse'):
 section=after[direction]
 assert section['median']>=3.5 and section['outer']>=3.3
 assert section['minRadius']>=before[direction]['minRadius']
 assert section['curvature']['steepestPct']<4.5 and section['curvature']['crossfallPct']<3
 assert section['curvature']['max2_7mGradeChangePctPts']<1
 for key in vehicles:
  assert section['clearance'][key]['median']>1.8 and section['clearance'][key]['outerStripe']>1.6
print(json.dumps(dict(trial=bool(args.trial),registration=steps.tolist(),bounds=vehicles,original=before,proposal=after),indent=2))
