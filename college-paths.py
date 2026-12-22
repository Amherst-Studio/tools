"""UMass pedestrian paving. Run with shapely>=2.1 after updating the OSM extract.
Union the overlaps at intersections. The JS bake then cuts the paving on
every three-metre terrain edge, including the diagonal.
"""
import math,json
from pathlib import Path
import shapely as S
m=json.loads(Path('src/map.json').read_text())
def align(x,z):
    return -1081.8+x*math.cos(.30)+z*math.sin(.30),37.4-x*math.sin(.30)+z*math.cos(.30)
def rect(l,t,r,b):
    return S.Polygon([align(l,t),align(r,t),align(r,b),align(l,b)])
plaza=rect(-32.6,-49.3,32.6,49.3)
# The plaza covers several OSM footways. Carve its ring around the open court.
court=rect(-19.1,5.6,12.4,36.9)
area=S.Polygon([(-1152,-15),(-1051,-51),(-960,-74),(-888,-65),(-875,124),
 (-921,163),(-973,176),(-1073,167),(-1129,112),(-1152,109)])
widths={6043:4.6,6049:5,6058:5.5,6234:6.7,6235:6.7,6252:7.5,6463:4.4,6062:3.2,7588:4.3,7284:4.8,6031:4.2,6073:5,6443:5}
def path(p,w):return S.LineString(p).buffer(w*.5,quad_segs=5)
strips=[];meters=0
for i,(_,t,points,*_) in enumerate(m['roads']):
    if t!=-2 or i in (6054,6072,6080):continue  # Independent island and bridge decks
    pts=list(zip(points[::2],points[1::2]))
    line=S.LineString(pts).intersection(area)
    if line.is_empty or line.length<.1:continue
    strips.append(line.buffer(widths.get(i,2.45)*.5,quad_segs=4))
    meters+=line.difference(plaza).length
strips+=[S.Point(-1002.5,83.5).buffer(12.7),path([(-1068,126),(-1061,132),(-1052,134),(-1047,133),(-1021,113)],3.4),
    path([(-1090,105),(-1084,124),(-1077,131),(-1069,133),(-1061,132)],3.1),
    path([(-1045,78),(-1051,84),(-1053,91),(-1052,98),(-1047,111),(-1048,118),(-1058,121)],2.9)]
walks=S.union_all(strips).difference(plaza).simplify(.035,preserve_topology=True)
# Dispatch to the game bake in two indexed layers. Rounding is common to
# both sides of every edge and below the precision of the source map.
def mesh(p):
    vertices=[];faces=[];lookup={}
    def index(x,z):
        key=(round(x,4),round(z,4))
        if key not in lookup:lookup[key]=len(lookup);vertices.extend(key)
        return lookup[key]
    for f in S.get_parts(S.constrained_delaunay_triangles(p)):
        tri=[index(*pt) for pt in f.exterior.coords[:-1]]
        if len(set(tri))==3:faces.extend(tri)
    return [vertices,faces]
result=dict(walks=mesh(walks),plaza=mesh(plaza.difference(court)),meters=round(meters),area=round(walks.area))
Path('src/college-paths.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
print(round(meters),'metres,',round(walks.area),'square metres of paths',len(result['walks'][1])//3,'source triangles')
