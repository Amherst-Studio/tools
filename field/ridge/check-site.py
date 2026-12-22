"""Round generated positions through Float32 and measure against surveyed rings."""
import json, subprocess, math
from pathlib import Path
from shapely.ops import substring
import numpy as np
import shapely as sh
P=Path(__file__).parent
case=json.loads((P/'setback.json').read_bytes());plan=json.loads((P/'plan.json').read_bytes())
data=json.loads(subprocess.check_output(['node',str(P/'check.mjs'),'--inspect']))
yaw=case['frame']['yawRad']; origin=case['frame']['originXZ'];base=case['frame']['base']
C,S=math.cos(yaw),math.sin(yaw); M=np.array([[C,-S],[S,C]])
def uv(xz):return (xz-origin)@M
def local(g):return sh.transform(g,uv)
def faces(k):return np.array(data[k],dtype=np.float32).astype(float).reshape(-1,3,3)
def points(a):return a[:,:,[0,2]]
def surface(k):
 a=faces(k);p=points(a)
 assert np.all(np.linalg.det(p[:,1:]-p[:,:1])<0),k
 face=sh.polygons(p);g=sh.union_all(face)
 assert sh.area(face).sum()-g.area<.000015,(k,sh.area(face).sum()-g.area)
 return g
roof,walk,drive,treads=map(surface,['roof','walk','drive','platform'])
survey=case['plan']
outline=sh.Polygon(survey['surveyEnvelope4623']['xz'])
private=sh.Polygon(survey['walk2047']['xz'])
axis=sh.LineString(survey['center2893']['xz'])
target=sh.Polygon(plan['lot']['ring'])
delta=[g.symmetric_difference(q).area for g,q in [(roof,outline),(walk,private),(drive,target)]]
assert np.all(np.array(delta)<[.003,.006,.008]),delta
assert np.max(sh.distance(sh.points(survey['surveyEnvelope4623']['xz']),roof.boundary))<.00014
assert walk.intersection(drive).area>.03
assert axis.difference(walk.buffer(.002)).length<.002
x,z,w,d,a,raw=data['solids'][0];wall=sh.Polygon(np.array(raw).reshape(-1,2))
assert wall.is_valid and len(raw)==60
assert np.max(np.abs((np.array(raw).reshape(-1,2)-[x,z])@M)-[w/2,d/2])<-.0018
assert wall.intersection(private).area<.00015
assert substring(axis,.24,axis.length).distance(wall)>.5
assert wall.distance(sh.Point(survey['endpoint']['xz']))>1.52
sill=sh.LineString(survey['garage']['check23cmOut']['xz'])
assert sill.difference(drive.buffer(.0002)).length<.0001
# Confirm every riser is reachable in the *plan*, and no surveyed opening
# was replaced by a collision box with a narrower passage than the route.
tops=faces('platform')
# Preserve the front test on the six original triangles. Every other
# walkable platform must be in the rear deck or one of its two stair runs.
uvSteps=uv(points(tops))
front=(uvSteps[:,:,1]>6.75).all(axis=1)
assert front.sum()==6
assert (~front).any() and np.all(uvSteps[~front,:,1]<-7.3)
tops=tops[front];Y=tops[:,:,1]-base
for l,r,t,b,top in data['stairs']:
 pick=np.where(np.abs(Y[:,0]-top)<.00002)[0]
 assert len(pick)==2 and abs(Y[pick]-top).max()<.00002
 band=sh.union_all(sh.polygons(uv(points(tops[pick]))))
 assert band.symmetric_difference(sh.box(l,t,r,b)).area<.00045
 assert band.intersection(sh.LineString([[2.727,6.72],[2.727,8.9]])).length>b-t-.00015
 assert abs(band.distance(local(wall))-max(0,t-plan["porch"]["front"]))<.0001
# Vertical clearance of exterior glass panes against first rooftop at
# the corresponding elevation. Offset inward for trim at exterior faces.
pane=faces('glass').reshape(-1,6,3)
roofpts=faces('roof')
def roofH(u,v):
 T=uv(points(roofpts));mat=np.concatenate((T,np.ones((len(T),3,1))),axis=2)
 w=np.array([u,v,1.])@np.linalg.inv(mat)
 return max((w*(roofpts[:,:,1]-base)).sum(axis=1)[w.min(axis=1)>=-1e-6],default=-999.)
pierce=[];rearOpening=0
for i,q in enumerate(pane):
 a=uv(q[:,[0,2]]); A=a[0];B=a[1];t=B-A;n=np.array([-t[1],t[0]])/np.linalg.norm(t)
 if np.linalg.norm(t)<.001:raise ValueError(i)
 # The deck door has deep trim like the overhead garage door. Check
 # both edges under the ceiling 10 mm inside its registered wall.
 rear=abs((A[0]+B[0])*.5-5.68)<.001 and abs(A[1]+7.96543)<.001
 if rear:
  rearOpening+=1
  assert abs(q[:,1].min()-base-1.556)<.00005 and abs(q[:,1].max()-base-2.750)<.00005
 for p in (A,B):
  ceiling=roofH(*(p-n*(.142 if p[0]<-10.45 or rear else .088)))
  if ceiling<q[:,1].max()-base+.04:
   pierce.append([i,np.round(p,2).tolist(),round(ceiling,2),round(q[:,1].max()-base,2)])
print(dict(sides=data['counts'],deltaRoofWalkDrive=delta,sill=sill.length,pierce=pierce,rises=data['lip']+data['steps']))
assert rearOpening==1 and not pierce
assert not any(c['degenerate'] for c in data['counts'].values())
