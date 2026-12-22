"""PWALK 2437 / 3999. Signed asset reads only. JSON to stdout."""
import runpy, json, subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
D=runpy.run_path(str(here/'envelope.py'))
globals().update({k:v for k,v in D.items()if not k.startswith('_')})
assert np.array_equal(runs[0],[161214,13400])
assert len(ids)==23730 and list(ids[[a,b]])==[166072,166300]
assert [(i,round(q.intersection(cl).length,5))for i,q in boxes]==[(1,0.),(2,0.),(3,.94921)]
assert cl.intersection(town).length<.00002
assert walk.covers(r.buffer(.24)) and visible.covers(r.buffer(.24)) and obstruction.distance(r)>.24
d,s,clear=check(1.10,-1.30)
assert min(clear.values())>.094 and clear['surveyWalk']>.56
roots=ps[[a,a+114],0]
for j,crown in enumerate(pots):
 i=a+j*114
 assert (ps[i:i+114:3,0]==roots[j]).all()
 assert walk.contains(sh.Point(roots[j])) and visible.contains(sh.Point(roots[j]))
 assert visible.intersection(crown).area>.18
assert not s.intersects(visible)
# Verify the staged treatment gate on the real plot and evaluate height() on
# only this approach. No scene generation or terrain modification.
xs=world(np.array(r.coords))
points=np.concatenate([xs,world(roots),world(roots+d)])
gate=next(x[1:]for x in (here/'door-yard.patch').read_text().splitlines() if x.startswith('+   if(h.record'))
js="""
 import {loopSites} from './scripts/loop-sites.mjs'
 import {height} from './scripts/graded-height.mjs'
 import {readFileSync} from 'node:fs'
 const owners=[]
 for(const h of loopSites.values())for(let i=0;i<10;i++){
   let u=-2.16,v=0
 """+gate+"""
   if(u!==-2.16||v!==0)owners.push([h.id,i,h.id%3,(h.id+i)%7,u,v])
 }
 console.log(JSON.stringify([owners,JSON.parse(readFileSync(0)).map(p=>height(...p))]))
"""
owners,ys=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=json.dumps(points.tolist()).encode(),cwd=base))
assert len(owners)==1 and owners[0][:4]==[88,0,1,4] and np.allclose(owners[0][4:],[-1.06,-1.30])
ys=np.array(ys)
orig=alt[[a,a+114],0]+datum
assert np.max(abs(orig+.06-ys[-4:-2]))<.00005
new=ys[-2:]-.06
plantings=json.loads((assets/'Resources/LoopPlants.json').read_text())['plantings']
near=sorted((sh.distance(s,sh.Point(local([q[1],q[3]]))),i)for i,q in enumerate(plantings))
assert near[0][0]>.60
cards=sorted((s.distance(sh.union_all(sh.convex_hull(sh.multipoints(pt)))),i) for i,pt in brush())
assert cards[0][0]>.087
assert np.max(abs(new-orig))<.10
# Use the retained packed triangles and their actual slopes.
t=pcs[slots==-17].astype(float)
m=np.concatenate((t[:,:,[0,2]],np.ones(t.shape[:2]+(1,))),axis=2)
ok=np.abs(np.linalg.det(m))>1.e-9
w=np.einsum('ki,tij->ktj',np.column_stack((xs,np.ones(len(xs)))),np.linalg.inv(m[ok]))
hits=w.min(axis=-1)>-1e-5
assert hits.any(axis=1).all()
surfaces=np.where(hits,np.einsum('ktj,tj->kt',w,t[ok,:,1]),-np.inf).max(axis=1)
lifts=surfaces-ys[:-4]
assert np.max(abs(lifts-.036))<.00001
q=dict(
 baseline=str(base),record=parcel['record'],packet=7,cell='5,-8',
 surveyedLineLength=cl.length,surveyIntrusion=cl.intersection(town).length,collisionRow3=cl.intersection(solid).length,
 blockedWithRadius024=cl.intersection(solid.buffer(.24,quad_segs=256)).length,
 surveyWalkArea=walk.area,coveredByWalk=walk.intersection(visible).area,underCollision=walk.intersection(solid).area,
 shapeOnlyProbe=dict(startXZ=xs[0].tolist(),endXZ=xs[-1].tolist(),width=.48,stopsShort=.52,
 length=r.length,clearance={k:r.distance(q)for k,q in [('packedTopBoundary',visible.boundary),('walkBoundary',walk.boundary),('models',obstruction),('solid',solid)]},
 liftRange=[min(lifts),max(lifts)],maxStep=max(abs(np.diff(surfaces))),samples=len(xs)),
 hostas=[dict(span=[int(ids[i]),int(ids[i+114])],before=world(roots[j]).tolist(),proposal=world(roots[j]+d).tolist(),
          beforeOverlapWalk=c.intersection(visible).area,beforeOverlapLine=c.intersection(cl).length,
          beforeY=orig[j],adjustedY=new[j],resampleY=new[j]-orig[j],rootDepth=.06)
         for j,(i,c)in enumerate(zip([a,a+114],pots))],
 proposedHullClearances=clear,closestInstancedOrigin=near[0],closestFullCardEnvelope=cards[0],stagedGate=owners,
 note='Geometry-only replay. Probe excludes last 52 cm. House, route and parked collision are unchanged. Crown translations inferred within 0.2 mm from Float32 roots and source yaw. Full card envelopes include transparent corners. Coat, camera, door, and runtime contact have not been tested.')
import sys
if len(sys.argv)>1:
 candidate=Path(sys.argv[1])
 assert candidate.name=='Cherry.bytes'
 after=np.memmap(candidate,'<f4',mode='r',offset=76).reshape(raw.shape)
 assert np.array_equal(after[1,ids],cols)
 untouched=ids[(beds<a)|(beds>=b)]
 assert np.array_equal(raw[0,untouched],after[0,untouched])
 expected=pcs[a:b].astype(float)
 expected[:,:,[0,2]]+=d@rot.T
 expected[:,:,1]+=np.repeat(new-orig,114)[:,None]
 err=np.max(abs(expected-after[0,ids[a:b]]),axis=(0,1))
 assert max(err)<.0002,err
 q['packet7Recheck']=dict(candidate=str(candidate),maxErrorXYZ=err.tolist(),preservedFaces=len(untouched))
print(json.dumps(q,indent=2))
