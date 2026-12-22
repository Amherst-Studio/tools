"""Read-only assessment of static guided poses over the packed Wildwood crossing.

Run at the project root. Optional positional argument selects the Assets
directory. --trial-world takes an alternate world directory for preflight
when the new route exists but the crossing mesh has not yet been integrated.
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts/park')
from packed import readjson, readchunk, unpack

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('assets',type=Path,nargs='?',default=Path('Unity/Assets'))
parser.add_argument('--trial-world',type=Path)
args=parser.parse_args()
if not __debug__:raise RuntimeError('Assertions required')
base=args.assets/'StreamingAssets/Amherst'
world=args.trial_world or base
reg=readjson(Path('src/wildwood-drive-registration.json'))
points=np.array(readjson(base/'routes.bin')['roads'][808][2]).reshape(-1,2)
assert np.array_equal(points[1:4],np.array(reg['steps'])[:,2:])
before=points.copy()
before[1:4]=np.array(reg['steps'])[:,:2]
if not args.trial_world:
 assert readjson(args.assets/'Resources/RoadRules.json')['profile'][808][3]==reg['fullWidthM']
offset,length,_=readjson(world/'index.bin')['0,2']
_,_,body=unpack(readchunk(world/'world.bin',offset,length))
verts,tags=np.frombuffer(body,'<f').reshape(2,-1,3,3).astype(float)
tri=verts[np.isin(tags[:,0,0],[-6,-17,-18,-19,-28,-30,-32])][:,:,[0,2]]
walks=sh.union_all(sh.polygons(tri)).intersection(sh.box(32,300,54,315))
target=readjson(Path('scripts/field/crossing/target.json'))
t=np.array(target['tangent'])
center=np.array(target['centerXZ'])
assert all(walks.contains(sh.Point(center+side*t*5.2)) for side in [-1,1]),'Missing west or east landing'
assert 'if(i==809||i==808)return 1.524f*Mathf.InverseLerp(325,308,position.y);' in Path('Unity/Assets/Amherst/WorldData.cs').read_text()
assert 'shell.center=new Vector3(0,.64f,.075f);shell.size=new Vector3(1.98f,.74f,4.09f);' in Path('Unity/Assets/Amherst/Handling.cs').read_text()
def sample(path,direction):
    boxes=[]
    for p,q in zip(path,path[1:]):
        v=direction*(q-p)/np.linalg.norm(q-p)
        n=np.array([-v[1],v[0]])
        at=np.linspace(p,q,500)
        at=at[np.abs(at[:,1]-307.6)<4]
        if not len(at):continue
        # WorldData.LanePoint and RightLane. Pose aligns with the segment.
        lane=1.524*np.clip((325-at[:,1])/17,0,1)
        body=at+lane[:,None]*n+.075*v
        box=np.array([.99*n+2.045*v,.99*n-2.045*v,-.99*n-2.045*v,-.99*n+2.045*v])
        boxes.extend(body[:,None,:]+box)
    assert len(boxes)>250
    cars=sh.polygons(np.array(boxes))
    return dict(samples=len(cars),overlaps=int(sh.intersects(cars,walks).sum()),
                min_clearance_m=round(float(sh.distance(cars,walks).min()),4))
def trial(path):
    return dict(inbound=sample(path,1),outbound=sample(path,-1))
old,new=trial(before),trial(points)
assert old['outbound']['overlaps']>0,'Historical graph should fail on the new east landing'
assert all(q['overlaps']==0 and q['min_clearance_m']>0 for q in new.values()),'Vehicle body touches a path'
print(json.dumps(dict(road=808,control=old,registered=new,
    limits='Static 1.98 by 4.09 m body at right-lane guidance samples against the same packed walk. Excludes player input, actual tire paths, speed, animated steering and collision response.'),indent=2))
