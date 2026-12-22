"""Read cached USGS 2015 tiles and check previous hash before extracting. No downloads."""
import laspy,pyproj,numpy as np
from pathlib import Path
import hashlib,json,io
folder=Path(__file__).parent
src=json.load(open(folder/'laser.json'))
tr=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
raw=[]
bend=[]
for f,n,sha,count in src["blocks"]:
 payload=(Path(".cache/roof-scan")/src['project']/'ept-data'/f).read_bytes()
 assert hashlib.sha256(payload).hexdigest()==sha
 d=laspy.read(io.BytesIO(payload),laz_backend=laspy.LazBackend.Lazrs)
 assert len(d.points)==n
 lon,lat=tr.transform(np.array(d.x),np.array(d.y))
 x,z=(lon+72.515)*82350,(42.39-lat)*111090
 q=(x>25)&(x<58)&(z>280)&(z<328)&(d.withheld==0)
 points=np.column_stack((x,z,d.z,d.classification,d.intensity,d.return_number,d.point_source_id,d.gps_time))
 raw.append(points[q])
 bend.append(points[(x>25)&(x<58)&(z>308)&(z<345)&(d.withheld==0)])
a=np.concatenate(raw)
np.save(Path('.cache/ramp-run')/'bend-ground.npy',np.concatenate(bend))
np.save(Path('.cache/ramp-run')/'evidence-ground.npy',a)
print(a.shape,np.unique(a[:,6],return_counts=True))
