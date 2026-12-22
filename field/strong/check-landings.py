"""Read-only Strong Street curb, approach and plate contacts in packed cell 0,1.
Run from the project root. Use check-warning.mjs --packed for dome-by-dome geometry.
"""
from pathlib import Path
from hashlib import sha256
import numpy as np,shapely as sh
import sys,argparse,json
sys.path.insert(0,'scripts/park')
from grade import Heights
from packed import triples,unpack,readjson,readchunk
if not __debug__:raise RuntimeError('Assertions required')
parser=argparse.ArgumentParser()
parser.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
parser.add_argument('--paint-assets',type=Path)
parser.add_argument('--rules',type=Path)
parser.add_argument('--grade-assets',type=Path,help='Defaults to assets, or Unity/Assets for partial staging')
opt=parser.parse_args()
world=Path('StreamingAssets/Amherst')
base=opt.assets/world
paint=opt.paint_assets or opt.assets
rules=readjson(opt.rules or paint/'Resources/RoadRules.json')
H=Heights(opt.grade_assets or (opt.assets if (base/'grading.bin').exists() else Path('Unity/Assets')))
H.x0,H.z0=15,177
H.cache=np.array([[H.vertex((10800+15)//3+i,(9300+177)//3+j)for i in range(33)]for j in range(29)])
o,n,_=readjson(base/'index.bin')['0,1']
data=np.frombuffer(unpack(readchunk(base/'world.bin',o,n))[2],'<f').reshape(2,-1,3,3).swapaxes(0,1)
# West lip, near the north corner. Match the accepted contiguous approaches
# and curb returns independently of their position in this shared tile.
first=np.array([39.447444116795005,9.313173550158242,206.798105416347],'<f')
starts=np.flatnonzero(np.all(data[:,0,0]==first,axis=1)&(data[:,1,0,0]==-6))
digest='f640f600913610afda1ac7638ea87275d328574f9d704a32b6504c3400791fd8'
[i]=[k for k in starts if sha256(data[k:k+467].tobytes()).hexdigest()==digest]
m=data[i:i+467]
kept=np.concatenate([data[:i],data[i+len(m):]])
def take(q,ids):return q[np.isin(q[:,1,0,0],ids),0].astype(float)
def xy(q):return q[:,:,[0,2]]
def region(q):return sh.union_all(sh.polygons(xy(q)))
def joint(a,b):
 def edges(f):return set(tuple(sorted((tuple(p),tuple(q))))for t in f for p,q in zip(t,np.roll(t,-1,axis=0)))
 same=edges(a)&edges(b)
 line=sum(np.linalg.norm(np.subtract(p,q)[::2])for p,q in same)
 shown=region(a).boundary.intersection(region(b).boundary).length
 return dict(lengthM=float(line),edgeCount=len(same),planLengthM=shown)
f=take(m,[-6,-28]);c=take(m,[-14])
r=take(kept,[-6,-28]);s=take(kept,[-14])
pav,curb=map(region,(f,c));floor=sh.union_all([pav,region(r)])
assert pav.is_valid and len(sh.get_parts(pav))==2 and all(not p.interiors for p in sh.get_parts(pav))
assert abs(sh.area(sh.polygons(xy(f))).sum()-pav.area)<1e-8
assert region(r).intersection(pav).area<1e-9
assert curb.intersection(floor).area<1e-9
jointFloor=joint(f,r);jointCurb=joint(c,s)
assert abs(jointFloor['lengthM']-5.292548)<.00005
assert abs(jointFloor['lengthM']-jointFloor['planLengthM'])<.00001
# Stone face segments have a tiny bevel and separately triangulated rear strips.
assert abs(jointCurb['lengthM']-.62021)<.00005
Y=f[:,:,1];hgt=Y-H.height(f[:,:,0],f[:,:,2])
M=np.concatenate([xy(f),np.ones((len(f),3,1))],axis=2)
assert np.all(np.linalg.det(M)<0)
eq=np.linalg.solve(M,Y[:,:,None])[:,:,0]
slopes=np.linalg.norm(eq[:,:2],axis=1)
stats={}
for side,mask in [('west',f[:,:,0].mean(axis=1)<47),('east',f[:,:,0].mean(axis=1)>47)]:
 assert slopes[mask].max()<.08 and hgt[mask].min()>.01195 and hgt[mask].max()<.13305
 stats[side]=dict(triangles=int(mask.sum()),areaM2=region(f[mask]).area,liftRangeM=[float(hgt[mask].min()),float(hgt[mask].max())],
    maxGradePct=float(slopes[mask].max()*100),steepestFaceXYZ=f[mask][np.argmax(slopes[mask])].round(6).tolist())
assert pav.distance(curb)>.015 and abs(pav.area-23.764229)<1.e-5
# Compare the whole collider, including its corners, to the retained east footway.
[post]=[p for p in readjson(Path('scripts/field/strong/placements.json'))['placements'] if p['id']==11672]
x,z,R=map(post.get,('x','z','radius'))
pole=sh.box(x-R,z-R,x+R,z+R)
stone=region(s).union(curb)
assert pole.distance(floor)>.025 and pole.distance(stone)>.015
_,_,offset,n=next(q for q in rules['index'] if q[:2]==[0,1])
kind,tris=triples(readchunk(paint/world/'paint.bin',offset,n),(0,1))
# Kinds 0/1 mark white and yellow lines. 2/3 are the two bands of
# neutral shoulder material, the outer band normally extends under stone.
ink=sh.union_all(sh.polygons(tris[kind<2]))
assert pav.distance(ink)>.020 and curb.distance(ink)>.09
shadow=curb.intersection(sh.union_all(sh.polygons(tris[kind==3]))).area
assert shadow<=.15320
# Verify the plate contact surface at every packed vertex and face centre.
# Match only the -6 concrete triangles, not the bituminous -28 branch.
plate=kept[i:i+9263]
assert np.all((plate[:,1]>0)&(plate[:,1]<1))
plate=plate[:,0].astype(float)
concrete=take(m,[-6]);mounts=[]
for sign,span,num in [(-1,1.8288,5043),(1,1.524,4220)]:
 q=plate[(plate[:,0,0]-48)*sign>0]
 assert len(q)==num
 vertices=np.unique(q.reshape(-1,3),axis=0)
 anchors=np.vstack([vertices,q.mean(axis=1)])
 plane=concrete[(concrete[:,0,0]-48)*sign>0]
 assert region(plane).boundary.distance(sh.multipoints(anchors[:,[0,2]]))>.045
 A=plane[:,0]
 d,e=np.moveaxis(plane[:,1:]-A[:,None],1,0)
 den=d[:,0]*e[:,2]-d[:,2]*e[:,0]
 x,z=anchors[:,None,0]-A[:,0],anchors[:,None,2]-A[:,2]
 u=(x*e[:,2]-z*e[:,0])/den;v=(z*d[:,0]-x*d[:,2])/den
 inside=(u>=-.000025)&(v>=-.000025)&(u+v<=1.000025)
 assert np.all(inside.any(axis=1))
 y=np.where(inside,A[:,1]+u*d[:,1]+v*e[:,1],-np.inf).max(axis=1)
 rise=(anchors[:,1]-y)*1000
 vertex=rise[:len(vertices)]
 assert .275<vertex.min()<.325 and 8.055<vertex.max()<8.105
 # The small planar cap facets bridge shallow grade breaks at their
 # interior. Check them separately to within 0.10 mm of the crown.
 assert .27<rise.min() and rise.max()<8.18
 mounts.append(dict(spanM=span,samples=len(rise),minMM=float(rise.min()),maxVertexMM=float(vertex.max()),maxSampleMM=float(rise.max())))
print(json.dumps(dict(landingSHA256=digest,floorJoint=jointFloor,curbJoint=jointCurb,
 faces=len(m),floor=stats,plates=mounts,walkToStoneM=pav.distance(curb),
 poleBoxToWalkM=floor.distance(pole),poleBoxToStoneM=stone.distance(pole),
 walkToPaintM=pav.distance(ink),stoneToPaintM=curb.distance(ink),
 neutralShoulderUnderStoneM2=shadow),indent=2))
