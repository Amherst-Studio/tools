"""Check both through lanes against the exact 50 cm Handling.LooseGround cells.
This is a conservative plan-view envelope of nominal tire mounts. It does
not evaluate steering, driver drift, slip, wheel motion or turn radii.
--source computes the proposed RGB directly on Strong before installation.
"""
import argparse,json,subprocess,sys
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Assertions required')
sys.path.insert(0,'scripts/park')
from packed import unpack,readchunk,readjson,sha
here=Path(__file__).resolve().parent
prior=Path('.source-versions/strong-release-01/Unity/Assets')
world=Path('StreamingAssets/Amherst')
def page(path):
 at,n,_=readjson(path/world/'index.bin')['4,7']
 return unpack(readchunk(path/world/'world.bin',at,n))[1]
def dry(rgb):
 js="""import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const {whitneyApron}=await import(pathToFileURL(process.argv[1]))
const pixels=readFileSync(0)
whitneyApron('4,7',pixels)
process.stdout.write(pixels)"""
 raw=subprocess.check_output(['node','--input-type=module','-e',js,str(here/'apron.mjs')],input=rgb.tobytes())
 return np.frombuffer(raw,'u1').reshape(rgb.shape)
def loose(img):
 # The single special-case driveway in Handling.cs is outside this cell.
 r,g,b,a=img.transpose(2,0,1).astype('f4')
 return (a!=2)&((g>b*np.float32(1.35))|(r>b*np.float32(1.46)))
def check(assets):
 first=page(prior)
 second=dry(first) if assets is None else page(assets)
 assert sha(first.tobytes())=='946cd6e98df271cd527eaa603882e4dcbd70841ff4191fe0cfe3e765f7d8da79'
 assert sha(second.tobytes())=='7e0155516b8dba3416292448207eeb4a106b091d54e4a8623ad1a2349f096e51'
 assert (first[:,:,3]==second[:,:,3]).all()
 a,b=loose(first),loose(second)
 report=dict(newLoose=int((b&~a).sum()),newFirm=int((a&~b).sum()))
 assert report==dict(newLoose=635,newFirm=72)
 routes=readjson((assets or prior)/world/'routes.bin')['roads']
 profiles=readjson((assets or prior)/'Resources/RoadRules.json')['profile']
 j=readjson(here/'junction.json')
 y,x=np.where(b)
 boxes=sh.box(576+x*.5,1008+y*.5,576.5+x*.5,1008.5+y*.5)
 for rid,clip,tag,width in [(553,slice(0,6),'westEast',6.096),(716,slice(1,4),'northSouth',6.7056)]:
  name,kind,pts=routes[rid]
  one,lanes,_,widths=profiles[rid]
  assert kind>0 and one==0 and lanes==2 and max(widths[clip])==width
  assert np.array_equal(np.array(pts).reshape(-1,2)[clip],j[tag])
  axis=sh.LineString(j[tag]).intersection(sh.box(577,1010,622,1095))
  # WorldData.RightLane uses min(1.77, 44% of interpolated half width).
  # The largest fitted wheel mount on either side is 975 mm from center.
  extent=min(1.77,width*.22)+.975
  separation=sh.distance(boxes,axis)
  closest=int(np.argmin(separation))
  gap=float(separation[closest]-extent)
  assert gap>=(.383 if rid==553 else .40),(rid,gap,boxes[closest].bounds)
  report[name]=dict(spanMeters=round(axis.length,5),envelopeHalfWidth=extent,
                    minimumMarginMeters=round(gap,6),closestCell=boxes[closest].bounds)
 return report
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--source',action='store_true')
 cli.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
 args=cli.parse_args()
 print(json.dumps(check(None if args.source else args.assets),indent=2))
