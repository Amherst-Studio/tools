"""Reproduce roof evidence in local frames. Read only, no internet required."""
from pathlib import Path
import hashlib
import io
import json
import sys
import laspy
import numpy as np
import pyproj

here = Path(__file__).parent
registered = Path('scripts/field/whitney/registration.json')
sources = json.loads(registered.read_bytes())["source"]["laser"]
footprints = json.loads((here/'footprints.json').read_bytes())


def samples():
    blocks = Path('.cache/roof-scan')/sources['project']/'ept-data'
    transform = pyproj.Transformer.from_crs(3857,4326,always_xy=True)
    data = []
    for name,count,sha,_ in sources['blocks']:
        f = blocks/name
        if not f.exists():
            f = Path('.cache/whitney-survey')/name
        buf = f.read_bytes()
        if hashlib.sha256(buf).hexdigest()!=sha:
            raise ValueError(name)
        points = laspy.read(io.BytesIO(buf),laz_backend=laspy.LazBackend.Lazrs)
        if len(points.points)!=count:
            raise ValueError(name)
        lon,lat = transform.transform(np.asarray(points.x),np.asarray(points.y))
        x,z=(lon+72.515)*82350,(42.39-lat)*111090
        m=(x>606)&(x<642)&(z>1027)&(z<1080)&(points.withheld==0)
        data.append(np.column_stack((x[m],z[m],np.asarray(points.z)[m],np.asarray(points.classification)[m])))
    return np.concatenate(data).T


# Each line is a manually selected roof zone and rough slope/intercept seed.
# The point samples and residual rejection define the final plane. These
# windows deliberately stop short of visible valleys and overlapping eaves.
zones={
    "10089":[
        ("mainNorth",3.6,8.0,-2.12,1.6,0,.75,8.3),
        ("mainSouth",3.6,12.9,2.12,5.95,0,-.76,11.15),
        ("crossWest",7.45,9.92,-3.93,-.7,.8,0,.73),
        ("crossEast",10.34,12.87,-3.93,-.76,-.8,0,16.95),
        ("porchWest",1.12,3.15,-.72,4.5,.38,0,2.98),
        ("porchNorth",1.3,2.85,-1.52,-.44,0,.42,3.92),
        ("porchSouth",1.66,3.0,4.18,5.32,0,-.42,5.45),
        ("annexNorth",13.26,16.92,.0,3.46,0,.51,3.47),
        ("annexSouth",12.83,16.74,4.05,7.62,0,-.53,7.28),
        ("entryEast",13.05,14.99,-3.57,-.34,-.32,0,8.54),
        ("entryNorth",12.45,14.94,-5.42,-3.92,0,.5,5.35),
        ("garageWest",17.55,20.97,-3,3.16,.42,0,-4.8),
        ("garageEast",21.72,25.25,-3,3.16,-.42,0,13.1)],
    "10114":[
        ("hipNorth",3.9,9.2,-10.95,-7.18,0,.56,11.58),
        ("hipSouth",3.5,9.8,-6.42,-2.62,0,-.56,4.1),
        ("hipWest",2.5,6.25,-9.39,-4.32,.56,0,4.14),
        ("hipEast",6.98,10.72,-9.45,-4.13,-.56,0,11.59),
        ("porchWest",.1,2.26,-7.21,-.12,.10,0,3.42),
        ("porchSouth",1.4,10.22,-2.35,.06,0,-.126,3.36),
        ("breezewayNorth",11.2,12.82,-9.95,-7.99,0,.6,8.56),
        ("breezewaySouth",11.2,12.86,-7.33,-5.58,0,-.6,-.81),
        ("garageWest",13.18,15.89,-10.16,-4.12,.56,0,-4.57),
        ("garageEast",16.66,19.5,-10.16,-4.12,-.56,0,13.68)]}


def rounded(a):
    return np.round(a,4).tolist()


def estimate(row):
    name,x0,x1,z0,z1,a,b,c=row
    zone=(u>x0)&(u<x1)&(v>z0)&(v<z1)
    uvh=np.column_stack((u[zone],v[zone],y[zone]))
    M=np.column_stack([uvh[:,:2],np.ones(len(uvh))])
    co=np.asarray([a,b,c])
    for cutoff in [.34,.18,.12,.105,.105]:
        keep=np.abs(M@co-uvh[:,2])<cutoff
        if keep.sum()<6:
            raise ValueError(f"Review {name}, only {keep.sum()} samples")
        co=np.linalg.lstsq(M[keep],uvh[keep,2],rcond=None)[0]
    errors=M[keep]@co-uvh[keep,2]
    return name,dict(abc=rounded(co),n=int(keep.sum()),rms=rounded(np.mean(errors**2)**.5),
                     window=[x0,x1,z0,z1],minUV=rounded(uvh[keep,:2].min(axis=0)),maxUV=rounded(uvh[keep,:2].max(axis=0)))


def stair(m):
    a=np.column_stack((u[m],v[m],y[m]))
    return rounded(a[np.argsort(a[:,0])])


x,z,h,classification=samples()
result={}
for key,rows in zones.items():
    f=footprints["frames"][key]
    u,v=((np.column_stack((x,z))-f["origin"])@np.linalg.inv([f["u"],f["v"]])).T
    y=h-f["reference"]
    result[key]=dict(reference=f["reference"],planes=dict(estimate(row) for row in rows))
    if key=="10089":
        result[key]["westStairSamples"]=stair((u>-.81)&(u<1.60)&(abs(v)<.59)&(y>-.12)&(y<1.1))
        result[key]["eastStairSamples"]=stair((u>14.30)&(u<16)&(v>-4.6)&(v<-3.0)&(y>-.1)&(y<1.1))
if "--protrusions" in sys.argv:
    # Inspect just the east half of the 10114 hip, away from the northwest canopy.
    roof = result["10114"]["planes"]
    def plane(side):
        a,b,c = roof["hip"+side]["abc"]
        return a*u+b*v+c
    model = np.minimum.reduce([plane(k) for k in ("North","South","East","West")])
    offset = y-model
    selected = (u>5.7)&(u<10.78)&(v>-10.75)&(v<-2.6)&(offset>.30)&(offset<1.8)
    print(json.dumps(rounded(np.column_stack([u,v,y,offset])[selected])))
else:
    print(json.dumps(result,indent=2))
