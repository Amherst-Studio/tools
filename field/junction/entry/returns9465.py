"""Stream laser measurements directly from the pinned 2015 blocks."""
from pathlib import Path
import io,json,sys,hashlib
import numpy as np,laspy,pyproj
info=json.loads(Path("scripts/field/junction/entry/laser.json").read_text())
pts=[]
tr=pyproj.Transformer.from_crs(4326,3857,always_xy=True)
def local(x,z):return tr.transform(x/82350-72.515,42.39-z/111090)
west,north,east,south=info['bounds']
x0,z0=local(west,south)
x1,z1=local(east,north)
for name,n,checksum,count in info["blocks"]:
 if not count:continue
 f=Path('.cache/roof-scan')/info['project']/'ept-data'/name
 if not f.exists():f=Path('.cache/junction-poles')/name
 b=f.read_bytes()
 if hashlib.sha256(b).hexdigest()!=checksum:raise ValueError(name)
 d=laspy.read(io.BytesIO(b),laz_backend=laspy.LazBackend.Lazrs)
 x,z=np.asarray(d.x),np.asarray(d.y)
 m=(x>=x0)&(z>=z0)&(x<=x1)&(z<=z1)&(d.withheld==0)
 if len(x)!=n or m.sum()!=count:raise ValueError('Point set changed '+name)
 lon,lat=tr.transform(x[m],z[m],direction='INVERSE')
 pts.append(np.column_stack([(lon+72.515)*82350,(42.39-lat)*111090,np.asarray(d.z)[m],np.asarray(d.classification)[m]]))
buf=io.BytesIO()
np.save(buf,np.concatenate(pts))
sys.stdout.buffer.write(buf.getvalue())
