"""Read-only diagnostic for 808 pavement edges and guided poses.
Select the world.bin directory or use the current native assets.
"""
import argparse,json,sys
from pathlib import Path
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts/park')
from packed import readchunk,readjson,unpack,sha
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',type=Path,nargs='?',default=Path('Unity/Assets/StreamingAssets/Amherst'))
parser.add_argument('--before',type=Path)
args=parser.parse_args()
if not __debug__:raise RuntimeError('Requires assertions')
def tiles(folder):
 index=readjson(folder/'index.bin')
 return np.vstack([unpack(readchunk(folder/'world.bin',*index[k][:2]))[1]for k in ['0,1','0,2']])
def asphalt(data):return np.abs(data[:,:,:3].astype(int)-[89,86,101]).sum(-1)<39
path=Path('Unity/Assets/StreamingAssets/Amherst')
carpath=np.array(readjson(path/'routes.bin')['roads'][808][2]).reshape(-1,2)
width=np.array(readjson(Path('Unity/Assets/Resources/RoadRules.json'))['profile'][808][3])
assert np.array_equal(carpath[1:4],[[42.65,292.4],[41.041,307.587],[40.2,322.9]])
assert np.array_equal(width,[9.144,9.144,8.5344,9.144,6,5.7])
ix,iz=np.meshgrid(np.arange(288),np.arange(576))
pt=np.stack((.25+.5*ix,144.25+.5*iz),axis=2)
def sweep():
 # Exact half-metre texel-center angular and varying-width convention
 # from scripts/check-pavement-edges.mjs. No site-specific exemptions.
 gaps=[]
 for i,(a,b)in enumerate(zip(carpath,carpath[1:])):
  d=b-a;D=np.linalg.norm(d);t=((pt-a)@d)/(D*D)
  s=(pt-a)@np.array([d[1],-d[0]])/D
  gaps.append(np.where((0<=t)&(t<=1),(.5*width[i]+t*.5*(width[i+1]-width[i]))-abs(s),-999))
 return np.max(gaps,axis=0)
def guide_boxes(direction):
 # WorldData.LanePoint, road 808. Emulate Handling.cs body at <=10 cm spacing.
 poses=[]
 for p,q in zip(carpath,carpath[1:]):
  D=np.linalg.norm(q-p)
  v=direction*(q-p)/D
  n=np.array([-v[1],v[0]])
  at=np.linspace(p,q,int(np.ceil(D/.10))+1)
  lane=1.524*np.clip((325-at[:,1])/17,0,1)
  body=at+lane[:,None]*n+.075*v
  corners=np.array([.99*n+2.045*v,.99*n-2.045*v,-.99*n-2.045*v,-.99*n+2.045*v])
  poses.extend(body[:,None,:]+corners)
 return sh.polygons(np.array(poses))
def check_poses(mask):
 active=(pt[:,:,0]>29)&(pt[:,:,0]<55)&(pt[:,:,1]>278)&(pt[:,:,1]<388)
 X,Z=pt[~mask&active].T
 # Use the half-metre square extent, not only its center.
 trees=sh.STRtree(sh.box(X-.25,Z-.25,X+.25,Z+.25))
 out={}
 for d,name in [(1,'inbound'),(-1,'outbound')]:
  poses=guide_boxes(d)
  _,dist=trees.query_nearest(poses,return_distance=True,all_matches=False)
  out[name]=dict(samples=len(poses),overlaps=int((dist==0).sum()),minimum_m=round(float(dist.min()),3))
 return out
g=sweep()
area=g>=np.sqrt(2)*.25
after=tiles(args.folder)
mask=asphalt(after)
info=dict(tile2=sha(after[288:].tobytes()),road=808,centers=int(area.sum()),failures=int((area&~mask).sum()),guides=check_poses(mask))
if args.before:
 before=tiles(args.before)
 changed=(before!=after).any(-1)
 old=area&~asphalt(before)
 info['originalFailures']=int(old.sum())
 info['restored']=int(changed.sum())
 info['west']=[list(p) for p in pt[changed&(pt[:,:,1]>320)]]
 info['east']=[list(p) for p in pt[changed&(pt[:,:,1]<320)]]
 assert old.sum()==22 and changed.sum()==30 and not (old&~changed).any()
 assert len(info['west'])==24 and len(info['east'])==6
 assert (before[changed,:3]==[111,139,67]).all() and (after[changed,1:3]==[86,101]).all()
 assert np.all((after[changed,0]>=79)&(after[changed,0]<=89)) and (before[:,:,3]==after[:,:,3]).all()
print(json.dumps(info))
assert info['failures']==0 and all(not a['overlaps']for a in info['guides'].values())
