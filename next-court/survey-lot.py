"""From project root, use .cache/alignment/tools/bin/python -B scripts/next-court/survey-lot.py."""
from pathlib import Path
import sys,json
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
folder=Path(__file__).resolve().parent
j=lambda path:json.loads(Path(path).read_bytes())
lot=next(g for i,t,g in read('PARKING',(143,-390,189,-478)) if i==111 and t=='PRKNG-PAV')
assert lot.is_valid and abs(lot.area-1280.20143)<.00001
east=j(folder/'east.json')
end=east['zone'][3]
assert end==-432.125
assets=Path('Unity/Assets')
roads=j(assets/'StreamingAssets/Amherst/routes.bin')['roads']
rules=j(assets/'Resources/RoadRules.json')['profile']
nodes=np.asarray(roads[3438][2]).reshape(-1,2)
disks=[sh.Point(pt).buffer(w*.5,quad_segs=64) for pt,w in zip(nodes,rules[3438][3])]
drive=sh.union_all([a.union(b).convex_hull for a,b in zip(disks,disks[1:])])
assert lot.distance(drive)>3.6
def ring(edge):return np.round(sh.get_coordinates(edge)[:-1],5).tolist()
# Retain the second piece backing the edge of the SWALK pad. The clip
# passes north of the next parking entrance and its road 3418.
raw=lot.intersection(sh.box(144,-576,288,end))
polys=sorted(sh.get_parts(raw),key=sh.area,reverse=True)
assert len(polys)==2 and not any(g.interiors for g in polys)
main,pad=[sh.Polygon(ring(g.exterior)) for g in polys]
mesh=sh.MultiPolygon([main,pad])
tri=sh.get_parts(sh.constrained_delaunay_triangles(mesh))
assert mesh.symmetric_difference(sh.union_all(tri)).area<1e-7
walk=sh.Polygon(east['exterior'],east['holes'])
assert mesh.intersection(walk).area<.00003
data=dict(source='Town of Amherst TOA09 PARKING 111. CC BY 4.0. See 3528/packet.json. Metres east/south. Clipped at z=-432.125. Triangles include both components.',zone=[round(x,5) for x in mesh.bounds],exterior=ring(main.exterior),holes=[],detached=[dict(exterior=ring(pad.exterior),holes=[],area=pad.area)],area=mesh.area,triangles=[ring(x.exterior) for x in tri])
(folder/'lot-east.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
print('PARKING 111',data['zone'],data['area'],len(tri),'detached',pad.area,'3438 clearance',mesh.distance(drive),'walk overlap',mesh.intersection(walk).area)
