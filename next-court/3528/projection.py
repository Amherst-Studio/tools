"""Independent 2D topology check of the Float32 triangles provided to Unity."""
import json
from pathlib import Path
import subprocess
import shapely as sh

folder = Path(__file__).resolve().parent
packet = json.loads((folder / 'packet.json').read_text())
tris = json.loads(subprocess.check_output(['node', str(folder / 'check.mjs'), '--mesh']))
polys = sh.polygons(tris)
merged = sh.union_all(polys)
footprint = sh.Polygon(packet['worldRing'])
assert merged.geom_type == 'Polygon' and merged.is_valid and not len(merged.interiors)
overlap = float(sh.area(polys).sum() - merged.area)
difference = merged.symmetric_difference(footprint).area
distance = merged.hausdorff_distance(footprint)
assert abs(overlap) < 1e-7 and difference < .01 and distance < .0004
print(json.dumps(dict(holes=len(merged.interiors), area=merged.area, overlap=overlap,
                      symmetricDifference=difference, hausdorffDistance=distance), indent=2))
