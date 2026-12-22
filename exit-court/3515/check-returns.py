"""Compare all 4–9 m return locations against the rendered 3515 top triangles."""
import json,math,subprocess,sys
from pathlib import Path
import numpy as np
import shapely as sh
folder=Path(__file__).parent
roof=Path(sys.argv[1])if len(sys.argv)>1 else folder/'roof.mjs'
j=lambda p:json.loads(Path(p).read_bytes())
packet=j(folder/'packet.json')
code="""import {pathToFileURL}from'node:url';import {readFileSync}from'node:fs';import {Model}from'./src/models.js';
const {property3515}=await import(pathToFileURL(process.argv[1])); const p=JSON.parse(readFileSync(process.argv[2]))
const m=new Model();property3515(p).appendRoof(m); const xyz=Float32Array.from(m.pos),top=[]
for(let i=0;i<m.pos.length;i+=9)if(m.col[i]===-10)top.push(...xyz.slice(i,i+9))
process.stdout.write(Buffer.from(Float32Array.from(top).buffer));"""
raw=subprocess.check_output(['node','--input-type=module','-e',code,str(roof),str(folder/'packet.json')])
top=np.frombuffer(raw,dtype='<f4').reshape(-1,3,3).astype(float)
x,z,h=np.load(folder/'returns.npy').T
h=h-packet['groundMetres']
ok=sh.contains_xy(sh.Polygon(packet['worldRing']),x,z)&(h>4)&(h<9)
x,z,h=x[ok],z[ok],h[ok]
i,t=sh.STRtree(sh.polygons(top[:,:,[0,2]])).query(sh.points(x,z),predicate='intersects')
assert len(np.unique(i))==len(x) and len(i)==len(x)==packet['laser']['heightBand4To9']
a,b,c=top[t].transpose(1,0,2)
n=np.cross(b-a,c-a)
assert np.all(n[:,1]>0)
y=a[:,1]-packet['anchor'][1]-((x[i]-a[:,0])*n[:,0]+(z[i]-a[:,2])*n[:,2])/n[:,1]
off=y-h[i]
expected=np.array(list(packet['laser']['untrimmedBandErrorsM'].values()))
distribution=np.quantile(abs(off),[.5,.90,.95,1.])
mode='measured-stations'
if '--extension'in sys.argv:
 mode='inferred-internal-step'
 comparison=j(folder/'transition.json')['extended']
 assert abs(float(np.sqrt(np.mean(off**2)))-comparison['rmsM'])<.00001
 assert abs(distribution[0]-comparison['medianM'])<.00001 and abs(distribution[1]-comparison['p90M'])<.00001
 assert int(np.sum(abs(off)>.25))==comparison['over25cm'] and int(np.sum(abs(off)>1))==comparison['over1m']
else:assert abs(distribution-expected).max()<.00001
w=int(np.argmax(abs(off)))
print(json.dumps(dict(mode=mode,triangles=len(top),rmsM=round(float(np.sqrt(np.mean(off**2))),6),laserComparisons=len(i),
 absoluteErrorM=dict(zip(['median','p90','p95','worst'],np.round(distribution,6).tolist())),
 largest=dict(x=round(float(x[i[w]]),4),z=round(float(z[i[w]]),4),modeled=round(float(y[w]),4),observed=round(float(h[i[w]]),4)),
 samplesExceeding25cm=int(np.sum(abs(off)>.25)),samplesExceeding1m=int(np.sum(abs(off)>1))),indent=2))
