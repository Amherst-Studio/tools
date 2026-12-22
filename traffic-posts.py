"""Bring only municipal sign points into the local east/south metre frame."""
from pathlib import Path
import json
import hashlib
import pyogrio
import pyproj
import shapely

base=Path('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
digest='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff'
if hashlib.sha256(base.read_bytes()).hexdigest()!=digest:
    raise ValueError('Check the changed town reference before fitting signs')
file='/vsizip/{'+str(base.absolute())+'}/data/TOA_2009_Landbase.gdb'
info,ids,raw,(types,)=pyogrio.raw.read(file,layer='TOA09_INFRA',return_fids=True,force_2d=True,columns=['TYPE'])
horizontal=pyproj.CRS(info['crs']).sub_crs_list[0]
assert horizontal.name=='NAD83 / Massachusetts Mainland (ftUS)'
tr=pyproj.Transformer.from_crs(horizontal,4326,always_xy=True)
points=[]
for fid,tag,record in zip(ids,types,raw):
    if tag!='TRAFFIC_SIGN':continue
    pt=shapely.from_wkb(record)
    assert pt.geom_type=='Point'
    lon,lat=tr.transform(pt.x,pt.y)
    points.append([int(fid),round((lon+72.515)*82350,3),round((42.39-lat)*111090,3)])
points.sort()
# Compare the previously transformed Cherry / Emily point in INFRA.
# Standard parallels in the GDB are in the reverse order from EPSG 2249.
_,x,z=next(row for row in points if row[0]==6286)
assert abs(x-542.8)<.06 and abs(z+1130.7)<.06
assert len(set(item[0] for item in points))==len(points)
print(len(points),'TRAFFIC_SIGN points in Town of Amherst 2009 landbase')
Path('src/traffic-posts.json').write_text(json.dumps(points,separators=(',',':'))+'\n')
