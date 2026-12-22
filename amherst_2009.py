"""Read a local metric window in the town geometry archive from register-pine.py."""
import hashlib,pyproj,pyogrio
from pathlib import Path
import shapely as s
import numpy as np
p=Path('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
if hashlib.sha256(p.read_bytes()).hexdigest()!='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff':
    raise ValueError('Check Amherst map version')
file='/vsizip/{'+str(p.absolute())+'}/data/TOA_2009_Landbase.gdb'
proj=pyproj.Transformer.from_crs(2249,4326,always_xy=True)
def local(a):
    x,z=proj.transform(a[:,0],a[:,1])
    return np.column_stack(((x+72.515)*82350,(42.39-z)*111090))
def feet(x,z):return proj.transform(x/82350-72.515,42.39-z/111090,direction='INVERSE')
def read(name,window=(-1400,1020,854,-3010)):
    x,z,X,Z=window
    bbox=(*feet(x,z),*feet(X,Z))
    meta,ids,records,(types,)=pyogrio.raw.read(file,layer='TOA09_'+name,columns=['TYPE'],bbox=bbox,return_fids=True,force_2d=True)
    for i,t,g in zip(ids,types,s.transform(s.from_wkb(records),local)):
        yield int(i),t,g
