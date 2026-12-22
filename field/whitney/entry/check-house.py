"""10089 surface, roof and step checks. Run at project root, with --packed for the built world."""
from pathlib import Path
import os,sys,subprocess,json,argparse
import numpy as np,shapely as sh
sys.path.insert(0,'scripts/park')
from packed import readchunk,readjson,unpack
if not __debug__:raise RuntimeError('Keep assertions enabled')
p=argparse.ArgumentParser()
p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
p.add_argument('--packed',action='store_true')
opt=p.parse_args()
entry=Path('scripts/field/whitney/entry')
features=readjson(entry/'footprints.json')['features']
planes=readjson(entry/'roofs.json')['10089']['planes']
fp=features['10089']
W=opt.assets/'StreamingAssets/Amherst'
env=dict(os.environ)
if (W/'grading.bin').exists():env['AMHERST_GRADE_INPUT']=str((W/'grading.bin').resolve())
code="""
import {Model} from './src/models.js'
import {home10089,solids10089} from './scripts/field/whitney/entry/home10089.mjs'
import {height} from './scripts/graded-height.mjs'
const m=home10089(new Model())
const bytes=Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer)
process.stdout.write(JSON.stringify({datum:height(612.865-.5*.9918,1066.403-.5*.1277),solids:solids10089(),model:bytes.toString('base64')}))
"""
import base64
info=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],env=env))
pairs=np.frombuffer(base64.b64decode(info['model']),'<f').reshape(2,-1,3,3).swapaxes(0,1)
assert np.isfinite(pairs).all()
[x,z,w,d,a,ring],=info['solids']
solid=np.array(ring).reshape(-1,2)
assert np.array_equal(np.delete(np.array(fp['xz'][:-1]),[10,11],axis=0),solid)
if opt.packed:
 off,n,_=readjson(W/'index.bin')['4,7']
 meta,_,raw=unpack(readchunk(W/'world.bin',off,n))
 full=np.frombuffer(raw,'<f').reshape(2,-1,3,3).swapaxes(0,1)
 match=full.tobytes().find(pairs.tobytes())
 assert match>=0 and match%72==0 and full.tobytes().count(pairs.tobytes())==1
 pairs=full[match//72:match//72+len(pairs)]
 assert not any([p[1],p[3]] in [[621.9,1068.1],[634.3,1068.3]] for p in meta[0])
 [box]=[p for p in meta[1] if p[:2]==[x,z]]
 assert len(box[5])==len(ring) and np.max(abs(np.array(box[5])-ring))<.0011
 x,z,w,d,a,ring=box
solid=np.array(ring).reshape(-1,2)
M=lambda a:np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
room=np.array([w,d])/2-abs((solid-[x,z])@M(a)).max(axis=0)
assert min(room)>.25
assert sh.Polygon(solid).is_valid
t,col=[pairs[:,i].astype(float)for i in range(2)]
kind=col[:,0,0]
assert len(t)==len(set(tuple(sorted(tuple(p)for p in f))for f in t))
t[:,:,1]-=info['datum']
t[:,:,[0,2]]=(t[:,:,[0,2]]-[612.865,1066.403])@M(np.arctan2(.1277,.9918))
normal=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
assert np.linalg.norm(normal,axis=1).min()>1e-6
assert (normal[np.isin(kind,[-10,-6]),1]>0).all()
roof=t[kind==-10]
assert len(roof)==28 and (kind==-8).sum()==96 and (kind==-6).sum()==30
assert col[kind==-10,:,2].min()>.035 and col[kind==-10,:,2].max()<.9
# Recover the exact measured roof equation independently at all corners.
err=[]
for name,p in planes.items():
 h=roof[:,:,0]*p['abc'][0]+roof[:,:,2]*p['abc'][1]+p['abc'][2]
 fit=abs(h-roof[:,:,1]).max(axis=1)
 assert np.min(fit)<.00012,(name,fit.min())
 err.append(fit.min())
project=lambda t:sh.union_all(sh.polygons(t[:,:,[0,2]]))
foot=sh.Polygon(np.delete(np.array(fp['uv'][:-1]),[10,11],axis=0))
assert foot.difference(project(roof)).area<.000001
stairs=t[kind==-6]
ranges=[]
for n,idx,source,steps,expected in [
 ('west',slice(0,10),np.array(fp['uv'])[9:13],5,.79),
 ('east',slice(10,18),features['14162']['uv'],4,.715),
 ('south',slice(18,30),features['14148']['uv'],6,.569)]:
 faces=stairs[idx];plate=project(faces)
 assert sh.hausdorff_distance(plate.boundary,sh.Polygon(source).boundary)<.00010
 assert not plate.interiors
 profiles=faces[::2,0,1]
 assert len(profiles)==steps and np.max(np.ptp(faces[:,:,1],axis=1))<1.e-5
 assert abs(profiles[-1]-expected)<1e-4 and np.all((np.diff(profiles)>.14)&(np.diff(profiles)<.2))
 pad=project(faces[-2:])
 # Verify a real 24 cm radius can contact the top before the wall.
 usable=pad.difference(foot.buffer(.24)).area
 assert usable>.07,(n,usable)
 ranges.append(dict(name=n,levels=profiles.round(4).tolist(),topReachableM2=round(usable,4)))
print(json.dumps(dict(packed=opt.packed,faces=len(t),planes=len(planes),planeErrorMM=round(max(err)*1000,3),
 boxAllowanceM=room.round(3).tolist(),stairs=ranges),indent=2))
