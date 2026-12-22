"""Locations only, restricted to the 2009 Amherst public basemap and the selected residential district."""
from amherst_2009 import read
import shapely as s
from pathlib import Path
from collections import Counter
import json
houses=json.loads(Path('src/cushman-roofs.json').read_text())['homes']
idx=s.STRtree([s.Point(h['x'],h['z']) for h in houses])
# Match in map space. A historical point falling on today's sidewalk,
# apron, parking stall or a surveyed wall is left out, never relocated.
edges=json.loads(Path('.cache/gables/edges.json').read_text())
clear=s.STRtree([s.Polygon(q) for k in ['walks','pavement','footprints'] for q in edges[k]])
cars=s.STRtree([s.Point(p) for p in edges['parking']])
items=[]
for fid,kind,g in read('INFRA',(-1460,1090,1190,-3320)):
    if kind not in ('POLE','POLE-LT','LIGHT'):continue
    pt=g.centroid
    if not len(idx.query(pt,'dwithin',distance=96)):continue
    if len(clear.query(pt,"dwithin",distance=.52)) or len(cars.query(pt,"dwithin",distance=4.1)):continue
    items.append([fid,kind,round(pt.x,3),round(pt.y,3)])
Path('src/cushman-infra.json').write_text(json.dumps(sorted(items),separators=(',',':'))+'\n')
print(Counter(q[1] for q in items))
