"""Read only the local survey, packed terrain overlays, four shrubs and their masks."""
from pathlib import Path
import json,math,sys,subprocess
import numpy as np,shapely as s
d=Path(__file__).parent
asset=Path(sys.argv[1] if len(sys.argv)>1 else 'Unity/Assets/Resources')
original=Path('.source-versions/junction-release-01/Unity/Assets/Resources')
packet=json.loads((d/'approach.json').read_bytes())
X,Z,a=packet['datum']
c,r=math.cos(a),math.sin(a)
def local(p):return (np.asarray(p)-[X,Z])@np.array([[c,-r],[r,c]])
survey=packet['survey']
target=s.Polygon(survey['2428']['uv'])
route=s.LineString(survey['6408']['uv'])
def decode(root):
 data=(root/'Cherry.bytes').read_bytes()
 n=int.from_bytes(data[:4],'little')
 assert n==9
 xyz,t=np.frombuffer(data,dtype='<f4',offset=4+8*n).reshape(2,-1,3,3)
 q=local(xyz[:,:,[0,2]])
 ids=(abs(q[:,:,0]).max(axis=1)<15)&(abs(q[:,:,1]).max(axis=1)<25)
 part=lambda slot: s.polygons(q[ids&(t[:,0,0]==slot)])
 return part(-17),s.union_all(part(-2)),s.union_all(part(-27))
walk,drive,bed=decode(asset)
old,oldDrive,_=decode(original)
g=s.union_all(walk)
prior=s.union_all(old)
assert len(walk)==55 and s.is_valid(walk).all()
assert g.geom_type=='Polygon' and not g.interiors
assert s.area(walk).sum()-g.area<1e-8
assert target.difference(g).area<.00031
assert g.difference(target).area<.0322
assert route.difference(g).length<.0001
assert g.intersection(bed).area<1e-9
assert drive.equals(oldDrive)
assert .033<g.intersection(drive).area<.035
for key in ('1405','1406'):
 assert g.distance(s.LineString(survey[key]['uv']))>.16
# Full card hulls include the transparent corners. Keep their scale and seeds.
def plants(base):return json.loads((base/'LoopPlants.json').read_bytes())['plantings']
p0,p1=plants(original),plants(asset)
assert len(p0)==len(p1) and [i for i,p in enumerate(p0) if p!=p1[i]]==[11,12,13,14]
rows=[]
for i in [11,12,13,14]:
 id,x,y,z,angle,w,h,b=p1[i]
 assert id==p0[i][0] and p1[i][4:]==p0[i][4:]
 rows.append([id,*local([x,z]),angle-a,w,h,b,0])
js='import{local}from "./scripts/wildwood/brush.mjs";console.log(JSON.stringify('+json.dumps(rows)+'.map(local)))'
cards=json.loads(subprocess.check_output(['node','--input-type=module','-e',js]))
hulls=[s.multipoints(np.array(row)[:,:2]).convex_hull for row in cards]
clear=[hull.distance(g) for hull in hulls]
assert min(clear)>.26 and min(h.distance(drive) for h in hulls)>2
# Marks, edging and the earlier and later shrub shadows are local to this lot.
def mask(root):return np.fromfile(root/'YardSurface.bytes',np.uint8).reshape(768,864,4)
diff=mask(asset)!=mask(original)
assert not diff[:,:,3].any()
j,i=np.where(diff.any(axis=2))
u,v=local(np.array([552+(i+.5)/4,-1176+(j+.5)/4]).T).T
assert min(u)>-8.4 and max(u)<3.5 and min(v)>1.18 and max(v)<13.1
print(json.dumps(dict(surveyM2=target.area,priorIoU=prior.intersection(target).area/prior.union(target).area,
 packedM2=g.area,IoU=g.intersection(target).area/g.union(target).area,
 coveredM2=g.intersection(target).area,driveJointM2=g.intersection(drive).area,
 centerlineM=route.length,shrubClearanceM=clear,yardSamples=len(i))))
