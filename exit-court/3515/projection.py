"""Independent packed roof check against TOA09 3515. Run from project root.
Use .cache/alignment/tools/bin/python -IB path/to/projection.py [path/to/packet.json].
"""
from pathlib import Path
import json,sys,subprocess
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
folder=Path(__file__).resolve().parent
src=Path(sys.argv[1]) if len(sys.argv)>1 else folder/'packet.json'
record=json.loads(src.read_bytes())
measured=next(g for i,t,g in read('STRUCTURES',(132,-383,158,-429)) if i==3515)
ring=sh.Polygon(record['worldRing'])
tris=sh.polygons(json.loads(subprocess.check_output(['node',folder/'check.mjs',src,'--mesh'])))
packed=sh.union_all(tris)
assert packed.is_valid and packed.geom_type=='Polygon' and len(packed.interiors)==0
assert abs(packed.area-sum(q.area for q in tris))<1.e-7
assert packed.symmetric_difference(measured).area<.004
assert ring.symmetric_difference(measured).area<.0005
assert packed.hausdorff_distance(measured)<.0002
split={}
for name,region in [('west',sh.box(0,-432,144,-288)),('east',sh.box(144,-432,288,-288))]:
    fit=packed.intersection(region)
    town=measured.intersection(region)
    delta=fit.symmetric_difference(town).area
    assert abs(fit.area-town.area)<.002 and delta<.004
    split[name]=dict(projected=fit.area,source=town.area,symmetricDifference=delta)
seam=sh.LineString([(144,-432),(144,-288)])
joint=packed.intersection(seam)
assert joint.hausdorff_distance(measured.intersection(seam))<.001
print(json.dumps(dict(projected=packed.area,measured=measured.area,
    symmetricDifference=packed.symmetric_difference(measured).area,
    colliderDifference=ring.symmetric_difference(measured).area,
    boundaryOffsetM=packed.hausdorff_distance(measured),
    split=split,cut=sh.to_wkt(joint)),indent=2))
