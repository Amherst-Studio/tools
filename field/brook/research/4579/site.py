"""Independent local 4579 diagnostic. Run from repository root with the existing GIS interpreter."""
import numpy as np, shapely as sh, json, zlib, math, hashlib
from pathlib import Path
base=Path('.source-versions/linden-pond-01');assert base.is_dir()
assets=base/'Unity/Assets'
parcel=json.loads((base/'scripts/field/stroll/next/plan.json').read_text())['sites']['4579']
survey=parcel['survey']; origin=np.array(parcel['anchor']);datum=parcel['datum'];bearing=parcel['bearing']
turn=lambda a:np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])
rot=turn(bearing)
def data(layer,id,func=sh.Polygon):
 q=survey[layer][str(id)]
 assert np.max(np.abs((np.array(q['xz'])-origin)@rot-np.array(q['uv'])))<.00001
 return func(q['uv'])
def local(ps):return (np.array(ps)-origin)@rot
def world(p):return np.array(p)@rot.T+origin
town=data('STRUCTURES',4579);walk=data('SWALK',2437);cl=data('SWALK_CL',3999,sh.LineString);drive=data('DRIVEWAY',1083)
assert town.is_valid and walk.is_valid and drive.is_valid
s=assets/'StreamingAssets/Amherst'; index=json.loads((s/'index.bin').read_bytes())
p,n,z=index['5,-8']
with (s/'world.bin').open('rb') as stream:
 stream.seek(p);tile=zlib.decompress(stream.read(n))
assert len(tile)==z
meta=json.loads(tile[4:4+int.from_bytes(tile[:4],'little')])
def shape(box):
 x,z,w,d,a,xy=box
 ring=np.array(xy).reshape(-1,2) if xy else np.array(sh.box(-w/2,-d/2,w/2,d/2).exterior.coords)@turn(a).T+[x,z]
 return sh.Polygon(local(ring))
boxes=[(i,shape(b))for i,b in enumerate(meta[1])if shape(b).distance(cl)<.8 or shape(b).intersection(town).area>.01]
solid=sh.union_all([q for i,q in boxes])
r=assets/'Resources';idx=np.fromfile(r/'LoopPackets.bytes',dtype='<i4')
cur=3
for i in range(8):
 size=idx[cur];cur+=1;runs=idx[cur:cur+2*size].reshape(-1,2);cur+=size*2
assert len(runs)>0
ids=np.concatenate([np.arange(a,a+d)for a,d in runs])
raw=np.memmap(r/'Cherry.bytes','<f4',mode='r',offset=76).reshape(2,-1,3,3)
pcs,cols=raw[:,ids]
slots=cols[:,0,0]
ps=local(pcs[:,:,[0,2]])
alt=pcs[:,:,1].astype(float)-datum
def floor(tag):
 t=sh.polygons(ps[slots==tag])
 return sh.union_all(t[sh.area(t)>1e-9],grid_size=.00001)
visible=floor(-17);asphalt=floor(-2)
def lines(q):
 return [[round(x,5)for x in v]for v in q.coords]
if __name__=='__main__':
 print('box rows',[(i,lines(q.exterior),round(q.intersection(cl).length,5)) for i,q in boxes])
 print('packet',len(ids),runs[0],len(runs),'walk n',sum(slots==-17))
 print('original walk',walk.area,'voverlap',walk.intersection(visible).area,'wall',walk.intersection(solid).area,'drive',walk.intersection(asphalt).area)
 for name,b in [('solid',solid),('survey',town),('pavement',visible),('driveway',asphalt)]:
  print(name,cl.intersection(b).length,'blocked 0.24',cl.intersection(sh.buffer(b,.24)).length)
 for d in [0,.01,.1,.2,.5,.75,.95,1,1.3,1.75,2,2.25,2.45,2.6,2.8,3,4]:
  pt=cl.interpolate(-max(d,1e-10))
  print('distance',d,lines(pt),round(solid.distance(pt),3),round(visible.distance(pt),3),round(asphalt.distance(pt),3))
