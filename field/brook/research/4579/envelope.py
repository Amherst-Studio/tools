import runpy,subprocess,json
from pathlib import Path
D=runpy.run_path(str(Path(__file__).with_name('fit.py')))
globals().update({k:v for k,v in D.items()if not k.startswith('_')})
def brush():
 js="""
 import {local} from './scripts/wildwood/brush.mjs'
 import {readFileSync} from 'node:fs'
 const data=JSON.parse(readFileSync('Unity/Assets/Resources/LoopPlants.json')).plantings
 console.log(JSON.stringify(data.flatMap(([kind,x,y,z,a,w,h,d],i)=>kind>=6&&kind<=8&&Math.hypot(x-735.5,z+1070)<5?[[i,local([kind,x,z,a,w,h,d,y])]]:[])))
 """
 return [(i,local(np.array(points)[:,:2]).reshape(29,6,2))for i,points in json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=base))]
if __name__=='__main__':
 shapes={i:sh.union_all(sh.convex_hull(sh.multipoints(pt))) for i,pt in brush()}
 for u in [1.1,1.3,1.5,1.7]:
  for v in [-1.30,-1.34]:
   d,s,l=check(u,v)
   print(u,v,l,min([(s.distance(o),i,s.intersection(o).area)for i,o in shapes.items()]))
