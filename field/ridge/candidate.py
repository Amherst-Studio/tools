"""Print a standalone site override. Uses only the referenced h63 baseline,
the town/USGS/2025 packet, and the local USGS cache for dormer returns.
Run from the repo root with -IB. No editor, asset writes or imports of bakes."""
from pathlib import Path
import sys,json,math
import shapely as sh
import numpy as np
P=Path(__file__).parent
def read(path):return json.loads(path.read_bytes())
s=read(P/'setback.json')
frame=s['frame']; plan=s['plan']; ridges=s['elevations']['ridges']
source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.source-versions/junction-release-01/src')
home=read(source/'neighborhood-roofs.json')['homes'][63]
lot=read(source/'valley-lots.json')['63']
assert home['record']==frame['record'] and home['yaw']==frame['sourceYawRad'] and lot['id']==989
angle=frame['yawRad']
origin=np.array(frame['originXZ'])
M=np.array([[math.cos(angle),-math.sin(angle)],[math.sin(angle),math.cos(angle)]])
def world(p):return (np.array(p)@M.T+origin).tolist()
def ring(p,d=7):return np.array(p.exterior.coords[:-1]).round(d).tolist()
def pack(p):
 assert p.is_valid and not p.interiors
 tris=[];x0,z0,x1,z1=p.bounds
 for x in range(math.floor(x0/3)*3,math.ceil(x1/3)*3,3):
  for z in range(math.floor(z0/3)*3,math.ceil(z1/3)*3,3):
   g=p.intersection(sh.box(x,z,x+3,z+3))
   for tri in sh.get_parts(sh.constrained_delaunay_triangles(g)):
    if tri.area>1e-7:tris.append(ring(tri))
 return dict(ring=ring(p),triangles=tris)
p=plan['surveyEnvelope4623']['uv'][:-1]; outline=sh.Polygon(p)
# Upper floor projects over the two low returns at v=6.79..6.96.
# Only recess the porch in front of PWALK_CL 2893. No alterations to bays.
l,r,back,front=1.10,4.40,6.77,8.3400861
recess=sh.box(l,back,r,front+.2)
floor=outline.difference(recess)
assert floor.is_valid and floor.area>300
porch=dict(l=l,r=r,back=back,front=front,axis=plan['endpoint']['uv'][0],toe=plan['candidateLowStepToe']['uv'][1],
           top=.815,landingEnd=8.08,head=3.395)
g=plan['garage'];gu,gv=g['estimatedSillCenter']['uv']
lot['bay']={'side':3,'wing':0,'width':4.9,'u':gv,'v':-gu}
lot['anchor']=plan['endpoint']['xz']
lot['walk']=dict(source=2047,step=plan['candidateLowStepToe']['xz'],public=False,**pack(sh.Polygon(plan['walk2047']['xz'])))
drive=sh.Polygon(lot['ring']);wedge=sh.Polygon(g['restoreOnly']['xz'])
# Snap only where the seven-decimal packet rounds a shared endpoint.
drive=sh.snap(drive,wedge,1e-6)
cover=drive.union(wedge); assert abs(cover.area-drive.area-7.194)<.001
# Preserve original apron triangles; merge only the new wedge.
# Adjacent native triangles use historical 0.1 mm grid rounding.
# Reuse their exact boundary points at each pavement grid cut.
tiled=sh.union_all([sh.Polygon(q)for q in lot['triangles']])
seam=sh.get_coordinates(tiled.boundary)
def tie(points):
 q=points.copy()
 for i,a in enumerate(points):
  d=np.linalg.norm(seam-a,axis=1)
  if d.min()<.0006:q[i]=seam[d.argmin()]
 return q
added=pack(wedge)
added['triangles']=[tie(np.array(t)).tolist() for t in added['triangles']]
lot['ring']=ring(cover)
lot['triangles']+=added['triangles']
# These broad-phase parts drive landscape setbacks only. No mesh, higher
# detail or contact approximation ever comes from these rectangles.
def bounds(a,b,c,d,k):
 ridge=ridges[k]
 return [a,b,c,d,int(ridge['axis']=='u'),ridge['station'],ridge['peak'],.83,0,None]
stateRecord={k:home[k]for k in ('yaw','outline','imagery','oldFit','newFit')}
# Carry forward the exact observations, not the legacy fit score.
for own in ['oldFit','newFit']:del home[own]
home.update(yaw=angle,townStructure=4623,priorState=stateRecord,
 oldFit=s['baseline']['footprintIoU'],newFit=round(sh.Polygon(p).intersection(outline).area/outline.area,7),fitReference='TOA09_STRUCTURES 4623 exact plan, not 2011 imagery',
 outline=p,floor4623=ring(floor),parts=[
 bounds(-10.415,-7.661,-.903,4.850,'garage'),bounds(-.903,-7.83,5.915,8.34,'main'),
 bounds(5.915,-7.83,12.367,10.975,'main'),bounds(-.504,-10.663,4.419,-7.83,'main')])
# Fit the three south-facing gables to the actual elevated returns,
# excluding ordinary points on the underlying pitch. No added flat boxes.
cloud=np.load(Path('.cache/roof-scan')/s['source']['lidar']/'orchard.npy',mmap_mode='r')
sub=cloud[(abs(cloud[:,0]-origin[0])<20)&(abs(cloud[:,1]-origin[1])<20)].astype(float)
u,v=((sub[:,:2]-origin)@M).T;y=sub[:,2]-95-home['base']
abc={k:np.array([q['slope']if q['slopeAxis']=='u'else 0.,q['slope']if q['slopeAxis']=='v'else 0.,q['intercept']]) for k,q in s['elevations']['fitWindows'].items()}
def z(k,p):return float(abc[k]@[p[0],p[1],1])
dormers=[]
for i,(mid,lo,hi,faceU) in enumerate([(-5.2,-7.26,-3.18,11.90),(.07,-1.42,1.56,12.05),(5.86,3.94,7.86,11.86)]):
 keys=[];n=[];err=[]
 for side in [-1,1]:
  mask=(u>9.15)&(u<12.05)&(v>=lo)&(v<=hi)&((v-mid)*side>.05)&(sub[:,3]==1)&(sub[:,4]==1)&(y>15.145-.820*u+.28)&(y<9.2)
  slope,b=np.polyfit(v[mask],y[mask],1);assert .72<abs(slope)<1.02
  name='south'+str(i)+('N' if side<0 else 'S')
  keys.append(name);abc[name]=np.array([0,slope,b])
  n.append(int(mask.sum()));err.append(float(np.median(abs(y[mask]-slope*v[mask]-b))))
 t1,t2=map(abc.get,keys);ridge=(t2[2]-t1[2])/(t1[1]-t2[1])
 dormers.append(dict(keys=keys,samples=n,inSampleMedian=err,ridgeV=ridge,top=z(keys[0],[0,ridge]),v=[lo,hi],outerU=faceU))
# Partition a single continuous footprint, never stack intersecting roofs.
# Overlay the higher of two competing planes inside each support polygon.
def positive(coeff):
 a,b,c=coeff;size=1000.
 D=np.array([a,b]);R=np.array([-b,a]);d=np.linalg.norm(D)
 C=-D*c/d**2
 return sh.Polygon([C+(j*D+k*R)*size/d for j,k in [(0,-1),(1,-1),(1,1),(0,1)]])
def pieces(g):return [p for p in sh.get_parts(g) if p.area>1e-7]
surfaces={}
def add(k,g,force=False):
 g=g.intersection(outline)
 for other,old in list(surfaces.items()):
  if not g.intersects(old):continue
  if force:take=g
  else:take=g.intersection(positive(abc[k]-abc[other]))
  g=g.difference(old.difference(take));surfaces[other]=old.difference(take)
 surfaces[k]=g
xmin,ymin,xmax,ymax=-20,-20,20,20
station=ridges['main']['station']
add('mainNorth',sh.box(-.90357,ymin,station,ymax))
add('mainSouth',sh.box(station,ymin,xmax,ymax))
joint=ridges['garage']['station']
add('garageRear',sh.box(xmin,-7.6611,3.7,joint))
add('garageStreet',sh.box(xmin,joint,3.7,4.85041))
# Where the garage ends, the taller wing's return must reach the garage roof.
# Some elevations are lower than the main pitch at this junction.
for k,l0,r0 in [('dormerOne',-9.26,-5.65),('dormerTwo',-4.63,-1.03)]:
 add(k,sh.box(l0,0,r0,3.775))
for d in dormers:
 for k,(s0,s1) in zip(d['keys'],[(d['v'][0],d['ridgeV']),(d['ridgeV'],d['v'][1])]):
  add(k,sh.box(8,s0,d['outerU'],s1))
add('rearBay',sh.Polygon(p[1:7]),True)
add('lowBay',sh.Polygon(p[9:17]),True)
# Node all junctions on a 10-micron grid. Preserve a shared edge between
# contrasting roof heights to close cheeks and gable returns.
borders=sh.union_all([sh.set_precision(g.boundary,.00001) for g in surfaces.values()],grid_size=.00001)
faces=list(sh.get_parts(sh.polygonize(sh.get_parts(borders))))
margins={};roofs=[];sides=[]
for face in faces:
 poly=sh.orient_polygons(face,exterior_cw=True)
 if face.area<1e-7:continue
 center=face.representative_point()
 key=next((name for name,g in surfaces.items()if g.covers(center)),None)
 if not key:continue
 for tri in sh.get_parts(sh.constrained_delaunay_triangles(poly)):
  roofs.append([key,ring(sh.orient_polygons(tri,exterior_cw=True),5)])
 for path in [poly.exterior,*poly.interiors]:
  q=np.array(path.coords).round(5).tolist()
  for A,B in zip(q,q[1:]):
   edge=tuple(sorted([tuple(A),tuple(B)]))
   margins.setdefault(edge,[]).append([key,A,B])
def side(hi,lo,A,B):
 # A->B follows clockwise top perimeter in local XZ.
 # Interior lies to the right, outward normal points left.
 sides.append([hi,lo,A,B])
for edge,duo in margins.items():
 if len(duo)==1:
  key,A,B=duo[0];side(key,None,A,B);continue
 (ka,A,B),(kb,C,D)=duo
 x=z(ka,A)-z(kb,A);y1=z(ka,B)-z(kb,B)
 if max(abs(x),abs(y1))<.0001:continue
 def piece(start,end,sign):
  if sign>0:side(ka,kb,start,end)
  else:side(kb,ka,end,start)
 if x*y1<0 and min(abs(x),abs(y1))>.0001:
  pivot=(np.array(A)+(np.array(B)-A)*x/(x-y1)).tolist()
  piece(A,pivot,x);piece(pivot,B,y1)
 else:piece(A,B,x+y1)
mesh=sh.union_all([sh.Polygon(tri) for key,tri in roofs])
assert mesh.symmetric_difference(outline).area<.001
print(json.dumps(dict(record=home,lot=lot,porch=porch,roof=dict(planes={k:t.tolist()for k,t in abc.items()},dormers=dormers,patches=roofs,sides=sides)),separators=(',',':'),allow_nan=False))
