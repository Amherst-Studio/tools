"""From the project root, run .cache/alignment/tools/bin/python -B scripts/next-court/survey-east.py
Uses the verified local Amherst 2009 GDB, the earlier court, public walk and 3438 widths.
"""
from pathlib import Path
import sys,json
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
folder=Path(__file__).resolve().parent
j=lambda path:json.loads(Path(path).read_bytes())
assets=Path('Unity/Assets')
packet=j('scripts/next-court/3528/packet.json')
window=(141,-430,178,-486)
town=next(g for i,t,g in read('SWALK',window)if i==1733 and t=='BITUMINOUS')
lot=next(g for i,t,g in read('PARKING',window)if i==111)
assert lot.intersection(town).area==0
road=j(assets/'StreamingAssets/Amherst/routes.bin')['roads'][3438]
nodes=np.array(road[2]).reshape(-1,2)
width=j(assets/'Resources/RoadRules.json')['profile'][3438][3]
assert list(nodes[1])==[174.2,-476] and list(nodes[3])==[146.3,-480.3] and width[:5]==[2.96,2.68,2.64,2.72,2.8]
# The mapped service drive doubles as the middle of this asphalt path.
# Remove its varying width and preserve only the contiguous southern piece.
disks=[sh.Point(pt).buffer(w*.5+.003,quad_segs=64) for pt,w in zip(nodes,width)]
drive=sh.union_all([a.union(b).convex_hull for a,b in zip(disks,disks[1:])])
public=j('src/public-walks.json')[771][1][0]
assert public[45:47]==[[173.97,-474.58],[173.26,-469.16]]
seam=sh.LineString(public[45:47])
west,south=144.05,-432.125
clip=sh.box(west,-482,public[45][0],south)
shape=max(sh.get_parts(town.intersection(clip).difference(drive).difference(sh.Polygon(public))),key=sh.area)
assert shape.is_valid and shape.area>130 and len(shape.interiors)==1
assert shape.intersection(lot).area<.000001
old=j('src/court/approach.json')
assert shape.distance(sh.Polygon(old['exterior'],old['holes']))>5.5
for row in packet['attached']:
 if row['layer']=='SWALK':
  q=sh.geometry.shape(row['geometry'])
  assert q.intersection(shape).area<.0001 and q.distance(shape)<.00001
def ring(edge):return np.round(sh.get_coordinates(edge)[:-1],5).tolist()
exterior=ring(shape.exterior);holes=[ring(x)for x in shape.interiors]
mesh=sh.Polygon(exterior,holes)
tri=sh.get_parts(sh.constrained_delaunay_triangles(mesh))
assert mesh.symmetric_difference(sh.union_all(tri)).area<1e-7
# Public 771 is rounded to centimetres. Test its registered join to the
# five-decimal pavement within ten microns rather than an exact floats test.
join=mesh.boundary.intersection(seam.buffer(.00001)).length
assert 5.45<join<5.47 and mesh.intersection(sh.Polygon(public)).area<.00003
roadEdge=[p for p in exterior if sh.Point(p).distance(drive.boundary)<.00001]
roadEdge.sort()
zone=[round(x,5) for x in mesh.bounds]
doc=dict(source='Town of Amherst TOA09 SWALK 1733. CC BY 4.0. See 3528/packet.json. Projected in east/south metres. Existing drive 3438 excluded. Clip edges are not survey termini.',zone=zone,roadEdge=roadEdge,publicEdge=public[45:47],exterior=exterior,holes=holes,area=mesh.area,triangles=[ring(x.exterior) for x in tri])
(folder/'east.json').write_text(json.dumps(doc,separators=(',',':'))+'\n')
print('Zone, area, triangles',zone,mesh.area,len(tri))
print('Public edge length, drive cut vertices, quantized lot overlap',join,roadEdge,mesh.intersection(lot).area)
