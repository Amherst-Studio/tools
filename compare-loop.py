"""Compare the local baseline and packed loop mesh on identical laser returns.
Pass a saved pre-change Cherry.bytes from the previous build to reproduce.
"""
import json,math,struct,sys
from pathlib import Path
from runpy import run_path
import numpy as np
from shapely import Polygon,contains_xy
cast=run_path('scripts/roof-test.py')['cast']
def triangles(path):
    data=Path(path).read_bytes()
    assert struct.unpack_from('<I',data)[0]==9
    return np.frombuffer(data,dtype='<f4',offset=76,count=(len(data)-76)//8).reshape(-1,3,3).astype('f8')
models=[triangles(sys.argv[1]),triangles('Unity/Assets/Resources/Cherry.bytes')]
def stats(a):
    return np.percentile(np.abs(a),[50,90]).round(3).tolist()
def measure(points):
    valid=np.isfinite(points[:,:2])
    paired=points[valid.all(axis=1)]
    delta=paired[:,:2]-paired[:,2:]
    return dict(samples=len(points),paired=len(paired),misses=(~valid).sum(axis=0).tolist(),
                before_m=stats(delta[:,0]),after_m=stats(delta[:,1]))
rows=[];cases=[];interior=[]
for site,h in enumerate(json.loads(Path('src/loop-roofs.json').read_text())['homes']):
    x,z,yaw,ground=[h[k] for k in ('x','z','yaw','base')]
    s,c=math.sin(yaw),math.cos(yaw)
    M=np.array([[c,0,-s],[0,1,0],[s,0,c]])
    pts=np.load(f'.cache/orchard/check-{x}.npy')
    results=[]
    for mesh in models:
        local=mesh[(np.abs(mesh[:,0,0]-x)<21)&(np.abs(mesh[:,0,2]-z)<21)]
        block=(local-[x,ground,z])@M
        results.append(cast(block,pts,.002))
    values=np.stack([*results,pts[:,2]],axis=1)
    footprint=Polygon(h['outline']).buffer(0)
    core=contains_xy(footprint.buffer(-1.5),pts[:,0],pts[:,1])
    interior.append(core)
    row=dict(record=h['record'],site=site,**measure(values),interior=measure(values[core]))
    print(site,row['paired'],row['before_m'],row['after_m'],row['misses'])
    cases.append(values);rows.append(row)
allpts=np.concatenate(cases)
core=np.concatenate(interior)
result=measure(allpts)
result['interior']=measure(allpts[core])
result['edges']=measure(allpts[~core])
result['interior_rule']='At least 1.5 m from the MassGIS footprint boundary. All samples remain in the headline figures.'
print(result)
out=Path('output')/(sys.argv[2] if len(sys.argv)>2 else 'loop-study')
out.mkdir(exist_ok=True,parents=True)
(out/'fit.json').write_text(json.dumps(dict(description='Median and 90th-percentile absolute height difference in metres on paired returns from a withheld fifth of the same 2015 survey. Misses count missing roof coverage before and after. Returns can include trees or chimneys. Model fit only.',summary=result,sites=rows),indent=2)+'\n')
