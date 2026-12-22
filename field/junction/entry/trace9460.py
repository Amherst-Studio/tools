"""Project the southeast building and the walks terminating at its two entries."""
import sys,json,math
import shapely as sh
import numpy as np
sys.path.insert(0,'scripts')
from amherst_2009 import read
origin=[545.5009,1599.4354]
yaw=.03179
c,s=math.cos(yaw),math.sin(yaw)
parts={}
for source,ids in dict(STRUCTURES=[9460],SWALK=[5060,5116],WALL=[2555,3997],DRIVEWAY=[2471],FENCE=[5087]).items():
    for fid,kind,g in read(source,(533,1630,564,1586)):
        if fid not in ids:continue
        pts=sh.get_coordinates(g)
        uv=(pts-origin)@[[c,-s],[s,c]]
        parts[fid]=dict(layer=source,label=kind,xz=np.round(pts,6).tolist(),uv=np.round(uv,5).tolist())
assert len(parts)==7
print(json.dumps(dict(origin=origin,yaw=yaw,features=parts),separators=(',',':')))
