"""Regenerate 4571 packet from original Ridgewalk lot lip + town plan + USGS point subset. Prints JSON."""
import math,json,sys
import numpy as np
import shapely as sh
from pathlib import Path
sys.path.insert(0,'scripts')
from amherst_2009 import read
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.source-versions/ridgewalk-release-01/src')
src=lambda k:json.loads((source/(k+'.json')).read_bytes())
h=src('loop-roofs')['homes'][6]
l=src('loopfront')['705.4']; x,z=h['x'],h['z']
assert h['record']=='117144_905893' and h['yaw']==2.90454 and l['id']==1078
def geom(k,i):return next(g for j,_,g in read(k,(683,-985,734,-1055)) if i==j)
def one(k,i):return sh.get_parts(geom(k,i))[0]
t=one('STRUCTURES',4571); d=one('DRIVEWAY',1078); walk=one('SWALK',2427); cl=sh.line_merge(geom('SWALK_CL',4285))
p=sh.get_coordinates(t)
yaw=math.atan2(*(p[1]-p[0])[::-1]); M=np.array([[math.cos(yaw),-math.sin(yaw)],[math.sin(yaw),math.cos(yaw)]])
local=lambda g:sh.transform(g,lambda p:(p-[x,z])@M)
world=lambda g:sh.transform(g,lambda p:p@M.T+[x,z])
def ring(p,d=7):return np.array(p.exterior.coords[:-1]).round(d).tolist()
def pack(p):
 assert p.is_valid and not p.interiors
 tris=[];x0,z0,x1,z1=p.bounds
 for x0 in range(math.floor(x0/3)*3,math.ceil(x1/3)*3,3):
  for z0 in range(math.floor(p.bounds[1]/3)*3,math.ceil(z1/3)*3,3):
   g=p.intersection(sh.box(x0,z0,x0+3,z0+3))
   for tri in sh.get_parts(sh.constrained_delaunay_triangles(g)):
    if tri.area>1e-7:tris.append(ring(tri))
 return dict(ring=ring(p),triangles=tris)
cloud=np.load(Path('.cache/roof-scan')/src('neighborhood-roofs')['project']/'orchard.npy',mmap_mode='r')
pts=cloud[(abs(cloud[:,0]-x)<20)&(abs(cloud[:,1]-z)<20)].astype(float)
pts[:,2]-=95+h['base'];P=pts.copy();P[:,:2]=(P[:,:2]-[x,z])@M;u,v,y,c,last=P.T
R=ring(local(t)); Q=ring(t)
outlines=[[R[0][0],R[0][1],R[6][0],R[7][1]],[R[6][0],R[3][1],R[5][0],R[6][1]]]
parts=[]; stats=[];planes=[]
for i,(l1,r1,split) in enumerate([(-11.45,2.045,-.87),(2.83,9.42,-.95)]):
 B=[];allm=[];kept=0
 for j,(t1,t2) in enumerate([(-5.12,split-.10),(split+.1,3.2 if i==0 else 2.88)]):
  ok=(u>l1)&(u<r1)&(v>t1)&(v<t2)&(y>2.5)&(c==1)&(last==1)
  subset=ok&(np.floor(v*2)%5!=0);test=ok&~subset
  fit=subset.copy()
  for threshold in [.76,.38,.2,.13,.12]:
   b,m=np.polyfit(v[fit],y[fit],1)
   fit=subset&(abs(b*v+m-y)<threshold)
  B.append((b,m)); kept+=int(fit.sum()); allm.append(test)
 pos=(B[1][1]-B[0][1])/(B[0][0]-B[1][0]); peak=pos*B[0][0]+B[0][1];m=np.logical_or.reduce(allm)
 oldv=(pts[m,1]-z)*math.cos(h['yaw'])-(pts[m,0]-x)*math.sin(h['yaw'])
 rid,peakOld,slope=h['parts'][i][5:8]
 prev=np.median(abs(peakOld-slope*abs(oldv-rid)-y[m])); now=np.median(abs(np.minimum(*[a*v[m]+b for a,b in B])-y[m]))
 parts.append([*outlines[i],0,round(pos,8),round(peak,8),round((B[0][0]-B[1][0])/2,8),kept,round(now,5)])
 planes.append(np.array(B).round(9).tolist())
 stats.append(dict(heldOut=int(m.sum()),oldMedian=round(prev,6),newMedian=round(now,6)))
record={**h,'yaw':yaw,'townStructure':4571,'parts':parts,'outline':R,'worldRing':Q}
oldOutline=sh.Polygon(np.array(h['outline'])@np.array([[math.cos(h['yaw']),math.sin(h['yaw'])],[-math.sin(h['yaw']),math.cos(h['yaw'])]])+[x,z])
record.update(oldFit=round(t.intersection(oldOutline).area/t.union(oldOutline).area,4),newFit=1)
# Keep prior road lip, restore town geometry across only the sill.
patch=world(sh.box(1,0,11,6.2))
drive=sh.Polygon(l['ring']).difference(patch).union(d.intersection(patch))
axis,front=np.round(local(cl).coords[-1],7)
garage=5.92; wall=R[6][1];toe=4.897
W=sh.Polygon([[u+(.042 if u>2.5 else 0),v] for u,v in local(walk).exterior.coords])
lot=dict(id=1078,u=garage,v=wall,width=4.90,side=0,**pack(drive),
         walk=dict(source=l['walk']['source'],step=np.array(world(sh.Point(axis,toe)).coords[0]).round(7).tolist(),**pack(world(W))))
openings=[]
def add(u,v,a,w=.965,h=1.42,y=1.09,type='window'):
 openings.append(dict(u=u,v=v,a=a,w=w,h=h,y=y,type=type))
add(axis,front,0,1.17,2.14,.48,'door')
add(garage,wall,0,4.90,2.204,-.045,'garage')
for i in (0,1):
 kw=dict(y=3.99 if i else 1.09,h=1.33 if i else 1.42)
 for s in [-9.95,-7.28,-1.67,.84]+([axis] if i else []):
  add(s,front,0,**kw)
  add(s,R[0][1],math.pi,**kw)
 for s in [-3.08,-.861,1.45]:
  add(R[0][0],s,math.pi/2,**kw)
for s in [-2.91,1.02]:add(R[5][0],s,-math.pi/2,.86,1.15,1.03)
for s in [4.27,7.82]:add(s,R[3][1],math.pi,.86,1.15,1.03)
print(json.dumps(dict(record=record,lot=lot,openings=openings,planes=planes,stats=stats,
 evidence=dict(structure=4571,deck=6009,driveway=1078,walk=2427,centerline=4285,cl=np.array(cl.coords).round(7).tolist(),
  surveyWalk=ring(walk),surveyDrive=ring(d),original=dict(yaw=h['yaw'],parts=h['parts'],lot=l))),separators=(',',':')))
