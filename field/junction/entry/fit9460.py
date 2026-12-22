"""Reconstruct roof planes independently of the hand-authored envelope."""
from pathlib import Path
import numpy as np
import laspy,pyproj,io,hashlib,math,json
folder=Path(__file__).parent
info=json.loads((folder/'laser.json').read_text())
record=json.loads((folder/'east9460.json').read_text())
c,s=math.cos(record['yaw']),math.sin(record['yaw'])
tr=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
pts=[]
for name,count,sha,n in info['blocks']:
    if n==0:continue
    f=Path('.cache/roof-scan')/info['project']/'ept-data'/name
    if not f.exists():f=Path('.cache/junction-poles')/name
    b=f.read_bytes()
    assert hashlib.sha256(b).hexdigest()==sha
    las=laspy.read(io.BytesIO(b),laz_backend=laspy.LazBackend.Lazrs)
    assert len(las.points)==count
    lon,lat=tr.transform(np.asarray(las.x),np.asarray(las.y))
    x=(lon+72.515)*82350-record['origin'][0]
    z=(42.39-lat)*111090-record['origin'][1]
    u=x*c+z*s
    v=z*c-x*s
    keep=(u>-3)&(u<12)&(v>-2)&(v<28)&(las.withheld==0)
    pts.append(np.column_stack([u[keep],v[keep],np.asarray(las.z)[keep]]))
u,v,y=np.concatenate(pts).T
A=np.column_stack((u,v,np.ones_like(y)))
zones=[
 ('highW',0,3.33,.19,9.28,.605,0,74.084),
 ('highE',3.66,7.18,.19,9.28,-.595,0,78.26),
 ('porch',0,1.69,10.3,15.65,.405,0,70.405),
 ('lowW',1.91,4.15,10.45,15.82,.637,0,71.28),
 ('lowE',4.49,7.04,10.45,15.82,-.61,0,76.65),
 ('link',1.82,6.68,16.63,18.88,.01,-.011,67.94),
 ('rear',2.4,9.45,19.3,25.94,-.003,-.056,68.89)]
fit={}
for name,l,r,n,b,dx,dz,k in zones:
    pick=(u>l)&(u<r)&(v>n)&(v<b)
    coef=np.array([dx,dz,k])
    for t in range(6):
        good=pick&(np.abs(y-A@coef)<(.16 if not t else .109))
        coef=np.linalg.lstsq(A[good],y[good],rcond=None)[0]
    err=y[good]-A[good]@coef
    assert len(err)>=50
    fit[name]=dict(abc=np.round(coef,7).tolist(),samples=len(err),rmse=round(float(np.sqrt(np.mean(err**2))),5))
print(json.dumps(fit,indent=1))
