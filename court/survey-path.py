"""Fit the 2009 common walk to both existing ends of walk 640. Run from repo root."""
from pathlib import Path
import sys,json
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
poly=next(g for i,t,g in read('SWALK',(105,-441,145,-519)) if i==1733)
p=json.loads(Path('src/public-walks.json').read_text())[640][1][0]
seam=sh.LineString([p[-4],p[-3],p[18],p[19]])
assert list(seam.coords)==[(124.9,-492.62),(129.4,-491.95),(130.6,-491.76),(132.11,-491.53)]
# Clip at the existing pair of forks, the eastern court and southern branch.
clip=sh.Polygon([(120,-493.35),*seam.coords,(138.5,-490.55),(138.5,-455),(120,-455)])
parts=sh.get_parts(poly.intersection(clip))
area=max(parts,key=sh.area)
assert area.is_valid
private=json.loads(Path('src/court/site-contact.json').read_text())['attached']
for item in private[4:7]:
    g=sh.geometry.shape(item['geometry'])
    assert area.intersection(g).area < .00015
    assert area.distance(g)<.0001
snapped=sh.snap(area,sh.MultiPoint(list(seam.coords)),.04)
triangles=sh.constrained_delaunay_triangles(snapped)
assert sh.symmetric_difference(sh.union_all(sh.get_parts(triangles)),snapped).area<1e-6
def ring(p):return [[round(x,5),round(z,5)] for x,z in list(p.coords)[:-1]]
doc=dict(source='Town of Amherst TOA09 SWALK 1733. North seam joins the two branches of public walk 640. East and south extents clipped for the first court.',seam=list(seam.coords),exterior=ring(snapped.exterior),holes=[ring(h) for h in snapped.interiors],area=snapped.area,triangles=[ring(t.exterior) for t in sh.get_parts(triangles)])
print(doc['area'],len(doc['triangles']))
Path('src/court/approach.json').write_text(json.dumps(doc,separators=(',',':'))+'\n')
