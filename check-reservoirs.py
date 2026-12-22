"""Reconstruct the playable water meshes from the staged or installed file.
Measure both overfill and holes. Check dry land against the inner OSM rings.
"""
from pathlib import Path
import json,sys,gzip,hashlib,struct
import shapely as s
import numpy as np
root=Path('Unity/Assets/StreamingAssets/Amherst')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
if len(sys.argv)>1:
    pack=Path(sys.argv[1])/'Contents/Resources/Data/StreamingAssets/Amherst'
    for file in ['reservoirs.bin','survey.bin','world.bin','routes.bin','grading.bin','index.bin']:
        assert sha(root/file)==sha(pack/file),file
    root=pack
out=Path('output/waters-study')
report=json.loads((out/'water.json').read_bytes())
file=root/'reservoirs.bin'
assert sha(file)==report['sha256']==sha(Path('native/data/reservoirs.bin'))
waters=json.loads(Path('src/reservoirs.json').read_bytes())['waters']
box=s.box(-10368,-8496,21024,13104)
f=gzip.open(file)
def row(fmt):return struct.unpack('<'+fmt,f.read(struct.calcsize('<'+fmt)))
magic,n,pages,batches=row('4siii')
assert magic==b'LAK1' and n==len(waters)==24
heights=[None]+[row('f')[0] for i in range(n)]
index={}
for k in range(pages):
    i,j,body=row('hhB')
    assert -72<=i<146 and -59<=j<91 and (i,j) not in index and 0<=body<=n,(i,j)
    page=body or np.frombuffer(f.read(6912),'u1').reshape(48,48,3)
    if not body:assert page[:,:,0].max()<=n
    index[i,j]=page
tris=[[]for _ in range(n)]
for k in range(batches):
    water,count,order=row('Bii')
    assert 0<water<=n and 3<=count<=65535 and order%3==0 and order<=9*count
    xyz=np.frombuffer(f.read(12*count),'<f4').reshape(-1,3)
    ids=np.frombuffer(f.read(order*2),'<u2').reshape(-1,3)
    assert np.isfinite(xyz).all() and xyz[:,2].min()>=0 and xyz[:,2].max()<=4.51
    tris[water-1].append(xyz[ids,:2])
assert not f.read(1)
results=[]
for idx,(r,metrics,arrays)in enumerate(zip(waters,report['waters'],tris),1):
    assert abs(metrics['level']-heights[idx])<=.001
    rings=r['loops']
    original=s.Polygon(rings[0],rings[1:]).intersection(box)
    polys=s.polygons(np.concatenate(arrays).astype(float))
    actual=s.union_all(polys,grid_size=.001)
    iou=actual.intersection(original).area/actual.union(original).area
    assert iou>.9997 and abs(actual.area-s.area(polys).sum())<max(.2,original.area*.00003),(r['id'],iou)
    holes=[s.Polygon(ring)for g in s.get_parts(original)for ring in g.interiors]
    for hole in holes:
        assert actual.intersection(hole).area<max(.18,hole.area*.0015)
    results.append(dict(name=r['name'],source=r['id'],iou=round(iou,8),islands=len(holes),triangles=len(polys)))
assert results[0]['islands']==2 and results[4]['islands']==37
assert sum(x['triangles']for x in results)==report['triangles']
print('Coverage',n,'water polygons,',sum(x['islands']for x in results),'islands,',pages,'cells,',batches,'sectors')
print('Min overlap',min(x['iou']for x in results))
(out/('player.json' if len(sys.argv)>1 else 'staged.json')).write_text(json.dumps(dict(installed=len(sys.argv)>1,sha256=sha(file),bodies=results),indent=2)+'\n')
