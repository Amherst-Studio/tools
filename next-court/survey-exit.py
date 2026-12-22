"""Run from project root with .cache/alignment/tools/bin/python -B."""
from pathlib import Path
import sys,json
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read

out=Path(__file__).resolve().parent
read_json=lambda path:json.loads(Path(path).read_bytes())
assets=Path('Unity/Assets')
roads=read_json(assets/'StreamingAssets/Amherst/routes.bin')['roads']
rules=read_json(assets/'Resources/RoadRules.json')['profile']
window=(144,-398,195,-442)
def shape(layer,id,kind):
    return next(g for i,t,g in read(layer,window) if i==id and t==kind)
lot=shape('PARKING',111,'PRKNG-PAV')
walk=shape('SWALK',1733,'BITUMINOUS')
east=shape('PARKING',179,'PRKNG-PAV')
assert abs(lot.area-1280.20143)<.00001 and abs(east.area-11.223674)<.00001
north=read_json('scripts/next-court/lot-east.json')
end=north['zone'][3]
assert end==-432.125
# Non-profiled radii from WorldData.HalfWidths. Circumscribe rounded caps
# to within 2 mm, so a flat chord never cuts into the reserved width.
def reserve(id,nodes):
    t=roads[id][1]
    assert rules[id][3] is None and t=={3418:0,471:1}[id]
    src=np.array(roads[id][2]).reshape(-1,2)
    assert np.array_equal(src[:2] if id==3418 else src[3:6],nodes)
    radius=(2.85,4.3)[t]
    path=sh.LineString(nodes)
    return path.buffer(radius+.002,quad_segs=32),dict(road=id,halfWidth=radius,nodes=nodes)
drive,drive_info=reserve(3418,[[161.7,-406.1],[158.2,-388.2]])
street,street_info=reserve(471,[[189,-451.1],[191.7,-433.6],[212.1,-399.1]])
def boundary(edge):
    return np.round(sh.get_coordinates(edge)[:-1],5).tolist()
def publish(file,source,geometry,info):
    assert geometry.geom_type=='Polygon' and geometry.is_valid and not geometry.interiors
    outline=boundary(geometry.exterior)
    mesh=sh.Polygon(outline)
    assert mesh.is_valid and mesh.distance(sh.LineString(info['nodes']))>info['halfWidth']
    # Split at the same 3 m planes as the game before triangulation.
    # Clipping long, narrow fan triangles afterwards costs six times more.
    x0,z0,x1,z1=mesh.bounds
    def starts(a,b):return range(3*int(np.floor(a/3)),3*int(np.ceil(b/3)),3)
    cells=sh.polygons([t for x in starts(x0,x1) for z in starts(z0,z1)
                       for t in [[(x,z),(x+3,z),(x,z+3)],[(x+3,z+3),(x,z+3),(x+3,z)]]])
    pieces=sh.get_parts(sh.intersection(cells,mesh))
    tri=sh.get_parts(sh.constrained_delaunay_triangles(pieces))
    assert sh.area(tri).min()>.0001
    assert mesh.symmetric_difference(sh.union_all(tri)).area<1e-7
    doc=dict(source='Town of Amherst TOA09 '+source+'. CC BY 4.0. See 3528/packet.json. East/south metres. Clip lines are not survey termini.',
             zone=[round(v,5)for v in mesh.bounds],join=end,**info,exterior=outline,
             area=mesh.area,triangles=np.round(sh.get_coordinates(tri).reshape(-1,4,2)[:,:3],9).tolist())
    (out/file).write_text(json.dumps(doc,separators=(',',':'))+'\n')
    print(file,doc['zone'],mesh.area,len(tri),'reserve clearance',mesh.distance(sh.LineString(info['nodes']))-info['halfWidth'])
    return mesh
# Keep only the connected walk along the lot. Stop at the west spur,
# the south junction and the 4537 gap. The 1733 and 111 edges coincide.
south=lot.intersection(sh.box(144,end,187,-398))
corner=next(p for p in sh.get_coordinates(walk) if 150.49<p[0]<150.50 and -401.24<p[1]<-401.23)
clip=sh.Polygon([(147,end),(157,end),(157,-400),corner,(147,corner[1]),(147,-422),
                 (150.97,-422),(150.97,-429),(147,-429)])
# Retain the eastbound arm's original outside edge beyond the corner.
clip=clip.union(sh.box(corner[0],-403,157,-400))
path=walk.intersection(clip)
assert 63<path.area<63.2 and south.intersection(path).area<1e-8
exit=publish('lot-exit.json','PARKING 111, adjoining SWALK 1733',south.union(path).difference(drive),drive_info)
# 1733 on the east side is also public walk 771. Keep its inside and
# outside edges, and split the former exactly on the previous lot seam.
w=walk.intersection(lot).intersection(sh.box(184,-440,186,-430))
e=walk.intersection(east)
a,b=sorted(w.coords,key=lambda p:p[1])
c,d=sorted(e.coords,key=lambda p:p[1])
edge=sh.LineString([a,b])
join=edge.intersection(sh.LineString([(184,end),(186,end)]))
throat=sh.Polygon([a,join.coords[0],b,d,c])
assert throat.difference(walk).area<1e-8 and 11<throat.area<14
mouth=publish('throat.json','SWALK 1733 at PARKING 179 and 111',throat.union(east).difference(street),street_info)
old=sh.Polygon(north['exterior'])
assert old.intersection(mouth).area<1e-8 and exit.intersection(mouth).area<1e-8
assert abs(sh.LineString(mouth.exterior).intersection(old.boundary).length+mouth.boundary.intersection(exit.boundary).length-w.length)<.00002
print('SWALK west/east',path.area,throat.area,'111 south',south.area,'179',east.area,'3418/471 reserve',south.intersection(drive).area,east.intersection(street).area)
