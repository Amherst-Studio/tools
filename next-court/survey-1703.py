"""SWALK 1733 along house 3515. Run this file with .cache/alignment/tools/bin/python -B."""
from pathlib import Path
import sys,json
import shapely as sh
import numpy as np
sys.path.insert(0,'scripts')
from amherst_2009 import read
folder=Path(__file__).resolve().parent
def local(layer,id):
    return next(g for i,t,g in read(layer,(142,-389,153,-402)) if i==id)
walk,side=local('SWALK',1733),local('SWALK',1703)
axis=sh.get_coordinates(local('SWALK_CL',3776))
assert len(axis)==4
node=axis[-2]
assert np.linalg.norm(node-[148.09108,-391.74851])<.00001
# The center station and the east edge vertex fix the measured south cut.
east=next(p for p in sh.get_coordinates(walk) if 148.91<p[0]<148.93 and -391.62<p[1]<-391.60)
slope=(east[1]-node[1])/(east[0]-node[0])
end=lambda x: node[1]+slope*(x-node[0])
lot=json.loads((folder/'lot-exit.json').read_text())
north=sorted(p for p in lot['exterior']if abs(p[1]+401.23695)<1e-7)
assert len(north)==2
clip=sh.Polygon([(145,north[0][1]),(151,north[1][1]),(151,end(151)),(145,end(145))])
shape=max(sh.get_parts(walk.intersection(clip)),key=sh.area)
outline=np.round(sh.get_coordinates(shape.exterior)[:-1],5).tolist()
assert all(e in outline for e in north)
mesh=sh.Polygon(outline)
assert mesh.is_valid and mesh.intersection(sh.Polygon(lot['exterior'])).area==0
assert mesh.boundary.intersection(sh.LineString(north)).length>1.70
assert mesh.boundary.buffer(.00001).covers(walk.intersection(side))
assert mesh.intersection(side).area<.00001
cut=[p for p in outline if abs(p[1]-end(p[0]))<.00001]
assert len(cut)==2 and sh.LineString(cut).distance(side)>1.90
tri=sh.get_parts(sh.constrained_delaunay_triangles(mesh))
assert mesh.symmetric_difference(sh.union_all(tri)).area<1e-7
doc=dict(source='Town of Amherst TOA09 SWALK 1733 and SWALK_CL 3776. CC BY 4.0. East/south metres. Cut at centerline station, not a surveyed terminus.',
         exterior=outline,north=north,cut=sorted(cut),area=mesh.area,triangles=sh.get_coordinates(tri).reshape(-1,4,2)[:,:3].tolist())
(folder/'walk-1703.json').write_text(json.dumps(doc,separators=(',',':'))+'\n')
print('Walk',mesh.area,'north',north,'cut',sorted(cut),'1703 clearance',sh.LineString(cut).distance(side))
