"""Verify the exact NW Main shoulder edit and the four walk gaps.
Input is the final road pack, without the 77 synthetic shoulder words.
Run from the repository root. Optionally pass a staged Assets directory.
"""
import argparse,sys
import numpy as np
import shapely as sh
from pathlib import Path
if not __debug__:raise RuntimeError('Assertions required')
sys.path.insert(0,'scripts/park')
from packed import readchunk,sha,readjson,triples
prior=Path('.source-versions/whitney-release-01/Unity/Assets')
location=Path(__file__).resolve().parent
world=Path('StreamingAssets/Amherst')

def words(root,k):
 a,n=next((a,n)for i,j,a,n in readjson(root/'Resources/RoadRules.json')['index']if (i,j)==k)
 return readchunk(root/world/'paint.bin',a,n)
def verify(root,records):
 k=(3,10)
 old=words(prior,k)
 # Retain each non-shoulder word outside the separately audited stop
 # and crossing changes. Inspect the removed triangles in historical order.
 removed=old[1052*13:1129*13]
 assert sha(removed)=='4afa3d576c4962b87013b8cb072ccd93c4c6e990186fd6a5dbe6716c0611024d'
 kinds,pts=triples(removed,k)
 assert kinds.tolist()==[2]*36+[3]*41
 data=words(root,k)
 assert sha(data)=='9f9f925c5be7ee79fa81f1e0ba397722efd1044efccfa208e622840701892e66'
 assert data[(170+8+4)*13:]==old[(8+10)*13:1052*13]+old[1129*13:]
 q=readjson(records/'walk-orig.json')
 assert [r['id']for r in q]==[5306,5171,5134,5121]
 g=[sh.Polygon(q[0]['p']),sh.Polygon(q[1]['p'][4:13]),sh.Polygon(q[2]['p'][1:20]),sh.Polygon(q[3]['p'])]
 road=sh.Polygon(readjson(records/'ground.json')['road'])
 for i,expected in [(2,7.15937),(3,5.21822)]:
  p=sh.union_all(sh.polygons(pts[kinds==i]))
  over=p.intersection(g[0]).area
  assert abs(over-expected)<.001
  assert p.difference(g[0].union(road)).area<.000002
  print('Former type',i,'m² on surveyed sidewalk',round(over,6),'on adjoining return',round(p.area-over,6))
 for i,key in enumerate(((3,10),(3,11))):
  group=sh.union_all(g[2*i:2*i+2])
  tags,t=triples(words(root,key),key)
  gaps=[]
  for tag in [2,3]:
   s=sh.union_all(sh.polygons(t[tags==tag]))
   distance=group.distance(s)
   assert distance>([.437,.210]if i==0 else [1.107,.879])[tag-2]
   gaps.append(round(distance,5))
  print(key,'new class 2/3 clearance m',gaps)
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('assets',type=Path,nargs='?',default=Path('Unity/Assets'))
 parser.add_argument('--records',type=Path,default=location)
 args=parser.parse_args()
 verify(args.assets,args.records)
