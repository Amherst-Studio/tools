"""Player QA. Sample each walk at 50cm intervals on the world grid.
A 30cm inset keeps a walker's body inside each walk. Include both sides of
tile edges and a center sample for each newly parked car.
"""
import shapely as s,math,json
from pathlib import Path
import numpy as np
import os
folder=Path(os.environ.get('AMHERST_LOT_REPORT','output/frontages-study'))
folder.mkdir(exist_ok=True,parents=True)
fs=json.loads(Path('src/valley-lots.json').read_bytes())
cars=json.loads(Path('src/valley-green.json').read_bytes())['cars']
lines=[]
for k,h in fs.items():
    walk=s.Polygon(h['walk']['ring'])
    core=walk.buffer(-.30)
    x,z,u,v=np.array(core.bounds)*2
    pts=[(i/2,j/2)for i in range(math.ceil(x),math.ceil(u))for j in range(math.ceil(z),math.ceil(v))if core.contains(s.Point(i/2,j/2))]
    assert len(pts)>=2,k
    lines.extend(f'{k},{a},{b},walk'for a,b in pts)
lines.extend(f'{n},{x},{z},car'for n,_,x,z,_ in cars)
(folder/'probes.csv').write_text('\n'.join(lines)+'\n')
print(len(lines),len(fs),'walks',len(cars),'cars')
