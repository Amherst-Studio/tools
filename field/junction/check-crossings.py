"""Test game bytes, crossing shape, landing, approach separation and old shoulder collision."""
from pathlib import Path
import hashlib,json,sys,subprocess
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
here=Path(__file__).parent
marks=json.loads((here/'crossings.json').read_bytes())
box=(515,1599,554,1565)
road=next(g.intersection(sh.box(515,1565,554,1599)) for i,_,g in read('ROAD',box) if i==5)
walk={i:g for i,_,g in read('SWALK',box)}
base=Path('.source-versions/whitney-release-01/Unity/Assets')
game=Path(sys.argv[1]) if len(sys.argv)>1 else Path('Unity/Assets')
def page(root,j):
 data=json.loads((root/'Resources/RoadRules.json').read_bytes())
 _,_,offset,size=next(row for row in data['index'] if row[:2]==[3,j])
 assert size%13==0
 with (root/'StreamingAssets/Amherst/paint.bin').open('rb') as f:
  f.seek(offset)
  return f.read(size)
def check(name,cell,lips,runs,holes,digest):
 mark=marks[name]
 faces=[sh.Polygon(q) for q in mark['faces']]
 assert all(f.is_valid and f.area>0 and f.convex_hull.area-f.area<1e-10 for f in faces)
 source=sh.union_all(faces)
 assert abs(source.area-sum(f.area for f in faces))<1e-8
 payload=subprocess.check_output(['node',here/'inspect.mjs','--cell',f'3,{cell}'])
 assert hashlib.sha256(payload).hexdigest()==digest
 before,after=page(base,cell),page(game,cell)
 assert payload not in before and after.count(payload)==1
 start=after.index(payload)
 assert start%13==0
 def decode(block):
  rows=np.frombuffer(block,dtype=[('kind','u1'),('xy','<u2',(3,2))])
  return rows['kind'],sh.polygons(rows['xy']/400+[428,144*cell-4])
 kinds,p=decode(payload)
 assert (kinds==0).all() and sh.is_valid(p).all()
 assert sh.is_ccw(sh.get_exterior_ring(p)).all()
 world=sh.union_all(p)
 assert world.geom_type=='Polygon' and len(world.interiors)==holes
 assert abs(sh.area(p).sum()-world.area)<1e-9
 assert world.symmetric_difference(source).area<source.area*.003
 assert road.contains(world) and .098<=road.boundary.distance(world)<=.102
 for lip in lips:assert .098<=world.distance(walk[lip])<=.102
 for uv in mark['rails']:
  rail=sh.LineString(uv)
  assert rail.difference(world).length<.58
 x,z,m=mark['axis']
 axis=sh.LineString([[u,z+m*(u-x)] for u in (x-9.16899,x+9.16899)])
 spans=sh.get_parts(axis.intersection(world))
 assert len(spans)==runs and np.all((sh.length(spans)>.35)&(sh.length(spans)<.39))
 assert np.max(abs(np.sort(sh.get_x(sh.centroid(spans)))-mark['bars']))<.015
 oldk,oldp=decode(before)
 old=[round(sh.union_all(oldp[oldk==k]).intersection(world).area,6) for k in range(4)]
 assert old==([0,0,0,0] if name=='north' else [0,0,.279067,.106966])
 otherk,otherp=decode(after[:start]+after[start+len(payload):])
 clear=world.distance(sh.union_all(otherp))
 white=world.distance(sh.union_all(otherp[otherk==0]))
 assert clear>.06 and white>1.
 print(json.dumps(dict(crossing=name,cell=[3,cell],faces=len(p),sqm=round(world.area,7),inset=round(road.boundary.distance(world),6),
   axisRuns=runs,axisWidths=np.round(sh.length(spans),4).tolist(),oldOverlap=old,otherInkGap=round(clear,5),whiteGap=round(white,5))))
check('north',10,(5306,5171),8,5,'734b85d80efc9ee52326ea5725ce96daff41274db21c51cf226e8b6073eff76d')
check('south',11,(5134,5121),4,3,'b858fee758f7cc351a6b7743a06a71d25f70a29a151a1621b4d756bc5d5e1c32')
