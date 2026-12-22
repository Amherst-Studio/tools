"""Read-only test of the Whitney east verge and all packed 4,7 mask channels.
Use --source to test only signed ROAD 5 upper G against the JS immediately.
"""
import argparse, json, runpy, subprocess, sys
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/park')
from packed import readjson, readchunk, unpack, sha
prior=Path('.source-versions/strong-release-01/Unity/Assets')
stream=Path('StreamingAssets/Amherst')
location=Path(__file__).resolve().parent
scripts=runpy.run_path('scripts/field/crossing/check-ramp-atlas.py')
pages,plane=scripts['pages'],scripts['plane']
def curve(t):
 u=np.clip(t,0,1)
 return u*u*(3-2*u)
def east(x,z):
 geometry=readjson(location/'junction.json')
 road=sh.Polygon(geometry['road'])
 radius=np.hypot(x-599,z-1050.2)
 weight=curve((13.3-radius)/2.3)*curve((x-599.5)/1.1)
 q=weight>0
 d=sh.distance(sh.points(x[q],z[q]),road.boundary)
 d[sh.contains_xy(road,x[q],z[q])]*=-1.
 weight[q]*=curve((d+.78)/.63)*curve((5.2-d)/1.4)
 high=2*np.rint(127*weight).astype('u1')
 assert np.count_nonzero(high)==526
 assert sha(high[1:-1,1:-1].tobytes())=='420ec0bdf642b92c0a1c745c34af80a49618d1a312be8b8669cdce069e5802b6'
 anchors=sh.points(x[high>0],z[high>0])
 for walk in geometry['walks']:assert sh.distance(anchors,sh.Polygon(walk)).min()>6.7
 assert not np.any(high[[0,1,-2,-1],:]) and not np.any(high[:,[0,1,-2,-1]])
 return high
def source(high):
 js="""import {pathToFileURL} from 'node:url'
const {whitneyVerge}=await import(pathToFileURL(process.argv[1]))
const data=Buffer.alloc(290**2)
whitneyVerge((u,v,r,g,low)=>{
 if(r||g&1||low||Math.floor(u/288)!==4||Math.floor(v/288)!==7)throw Error('verge scope')
 const k=1+u%288+(1+v%288)*290
 if(data[k])throw Error('duplicate sample')
 data[k]=g
})
process.stdout.write(data)"""
 raw=subprocess.check_output(['node','--input-type=module','-e',js,str(location/'edge.mjs')])
 assert raw==high.tobytes()
def verify(assets,x,z,high):
 k=(4,7)
 folder=assets/stream
 at,n,_=readjson(folder/'index.bin')['4,7']
 _,_,body=unpack(readchunk(folder/'world.bin',at,n))
 p,c=np.frombuffer(body,'<f4').reshape(2,-1,3,3)
 t=p[np.isin(c[:,0,0],[-6,-17,-18,-28])][:,:,[0,2]].astype(float)
 assert len(t)>=336
 floor=sh.union_all(sh.polygons(t))
 near=(sh.distance(sh.points(x,z),floor)<.74)
 assert not near[high>0].any()
 assert not near[[0,1,-2,-1],:].any() and not near[:,[0,1,-2,-1]].any()
 g=high|near.astype('u1')
 for walks,rel in [(False,'Resources/CurbMargins.bytes'),(True,stream/'walks.bin')]:
  a,b=[pages(root/rel,walks)for root in (prior,assets)]
  assert {u:v for u,v in a.items()if u!=k}=={u:v for u,v in b.items()if u!=k}
  old=plane(a[k],True).copy() if walks else np.zeros((290,290,2),'u1')
  assert not old[:,:,:2].any()
  old[:,:,1]=g
  assert np.array_equal(plane(b[k],walks),old),('Unexpected occupancy, shading or walk edit',rel)
 return int(near.sum())
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('--source',action='store_true')
 p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
 args=p.parse_args()
 z,x=np.mgrid[:290,:290]*.5-.25
 x+=576;z+=1008
 field=east(x,z);source(field)
 count=None if args.source else verify(args.assets,x,z,field)
 print(json.dumps(dict(cell=[4,7],eastHighBits=526,exclusionSamples=count)))
