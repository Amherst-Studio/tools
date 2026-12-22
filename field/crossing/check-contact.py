"""Read-only Wildwood driveway test. Run from project root with Python -IB.
Accept an optional path to a packed Unity Assets directory. No source mesh
is substituted. Stand positions and ramp dimensions come from the source ledgers.
"""
from pathlib import Path
import argparse,sys,json
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts/park')
from packed import readchunk,readjson,unpack,sha
from grade import Heights

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('assets',nargs='?',type=Path,default=Path('Unity/Assets'))
args=parser.parse_args()
if not __debug__:raise RuntimeError('Assertions required')
root=Path('scripts/field')
target=readjson(root/'crossing/target.json')
signs=readjson(root/'posts.json')
assert [p['point'] for p in signs['posts']]==[[36.29,305.43],[46.05,309.92]]
world=args.assets/'StreamingAssets/Amherst'
o,n,_=readjson(world/'index.bin')['0,2']
chunk=readchunk(world/'world.bin',o,n)
_,rgba,body=unpack(chunk)
mesh,col=np.frombuffer(body,'<f').reshape(2,-1,3,3).astype(float)
mids=col[:,0,0]
allXZ=mesh[:,:,[0,2]]
# Read the actual 3-metre surface used by the stamped meshes, including the table.
H=Heights(args.assets)
H.x0,H.z0=15,279
H.cache=np.array([[H.vertex((10800+15)//3+i,(9300+279)//3+j)for i in range(33)]for j in range(29)])
c,T,N=(np.array(target[k])for k in ('centerXZ','tangent','normal'))
lip=target['lengthM']/2+.045
pad=readjson(root/'crossing/edges.json')['rows']
# Keep only walkable triangles touching the measured crossing window.
ids=np.where(np.isin(mids,[-6,-28,-30,-32]))[0]
ids=ids[sh.intersects(sh.polygons(allXZ[ids]),sh.box(30,302,54,312))]
tri=mesh[ids]
xy=allXZ[ids]
face=sh.polygons(xy)
pavement=sh.union_all(face)
assert abs(sh.area(face).sum()-pavement.area)<1e-7
M=np.concatenate([xy,np.ones((len(xy),3,1))],axis=2)
assert np.all(np.linalg.det(M)<0),'Invalid walking face'
eq=np.linalg.solve(M,tri[:,:,1:2])[:,:,0]
tree=sh.STRtree(face)
def sample(pts):
 ground=H.height(*pts.T)
 i,k=tree.query(sh.points(pts),predicate='intersects')
 top=ground.copy()
 np.maximum.at(top,i,np.sum(eq[k,:2]*pts[i],axis=1)+eq[k,2])
 return top,top-ground

def projection(tag):
 # Separate the four authored parts from the retained approach sections.
 # The west bend starts at the final edge of ribbon() at (34.66,305.20).
 f=xy.mean(axis=1)
 if tag=='westConcrete':use=(mids[ids]==-6)&(f[:,0]<c[0])
 if tag=='eastConcrete':use=(mids[ids]==-6)&(f[:,0]>c[0])
 if tag=='westBlend':
  a,b=np.array([[33.66853474,305.06934811],[35.65146526,305.33065189]])
  use=(mids[ids]==-28)&((b[0]-a[0])*(f[:,1]-a[1])>(b[1]-a[1])*(f[:,0]-a[0]))
 if tag=='eastBlend':
  a,b=np.asarray(target['joins']['retainedEastTipXZ'])
  use=(mids[ids]==-32)&((b[0]-a[0])*(f[:,1]-a[1])>(b[1]-a[1])*(f[:,0]-a[0]))
 choice=np.where(use)[0]
 lengths=np.linalg.norm(eq[choice,:2],axis=1)
 j=choice[lengths.argmax()]
 return dict(count=len(choice),areaM2=sh.area(face[choice]).sum(),maxGradientPct=float(100*lengths.max()),
             steepestFace=int(ids[j]),steepestXYZ=tri[j].round(6).tolist(),
             maxAlongCrossingPct=float(100*np.max(abs(eq[choice,:2]@T))),
             maxTransversePct=float(100*np.max(abs(eq[choice,:2]@N))))

def traversal(direction):
 # 37 full passes over a 1.8 m swath. Independent 5 cm starts in each
 # direction avoid comparing the same rounded samples in reverse order.
 s=direction*np.r_[np.arange(-7.22,7.22,.05),7.22]
 v=np.linspace(-.90,.90,37)
 pts=c+s[:,None]*T+v[:,None,None]*N
 ys,lift=[a.reshape(pts.shape[:2])for a in sample(pts.reshape(-1,2))]
 results={}
 for name,side in [('west',-1),('east',1)]:
  vals=lift[:,side*s>lip]
  assert vals.min()>.0119 and vals.max()<.0582,(name,float(vals.min()),float(vals.max()))
  results[name]=dict(points=int(vals.size),minLiftM=float(vals.min()),maxLiftM=float(vals.max()))
 assert np.max(lift[:,abs(s)<lip-.001])<.0001
 delta=np.diff(ys,axis=1)
 assert np.max(abs(delta))<.02
 return dict(legs=results,tracks=len(v),steps=int(delta.size),maxStepUpM=float(delta.max()),
             maxStepDownM=float(-delta.min()),centerMaxAbsStepM=float(np.max(abs(delta[len(v)//2]))))

# Profiles at the exact design stations, including a 10 mm negative witness.
def profiles(side):
 d=np.array([-.01,.01,.381,.762,1.22,1.75])
 v=np.linspace(-.9,.9,37)
 along=c+side*(lip+d[:,None])*T
 P=along+v[:,None,None]*N
 expected=np.interp(d,[0,.762,1.22,2.10312 if side<0 else 1.9812],
   [.012,.014,.025 if side<0 else .017,.039 if side<0 else .019])
 expected[0]=0
 err=abs(sample(P.reshape(-1,2))[1].reshape(len(v),-1)-expected)
 assert err.max()<.00005,(side,err.max())
 return dict(profiles=len(v),contacts=int(err.size),maximumHeightErrorM=float(err.max()))

# Distances from the full packed stand to the actual walk surface. The
# 2D projection is a lower bound on 3D separation. Include vertical faces.
def footprint(triangles):
 return sh.union_all(sh.convex_hull(sh.polygons(triangles[:,:,[0,2]])))
def separation(A,B):
 # The 2D projections already established disjointness. For two disjoint
 # triangular surfaces the nearest features are vertex/face or edge/edge.
 # Cull with a true upper bound (distance between two actual vertices).
 delta=A[:,None,0]-B[None,:,0]
 upper=np.linalg.norm(delta,axis=2).min()
 gap=np.maximum(np.maximum(A.min(1)[:,None]-B.max(1),B.min(1)-A.max(1)[:,None]),0)
 i,j=np.where(np.linalg.norm(gap,axis=2)<=upper+1e-7)
 a,b=A[i],B[j]
 dot=lambda x,y:np.sum(x*y,axis=-1)
 div=lambda x,y:np.divide(x,y,out=np.zeros_like(x),where=abs(y)>1e-20)
 best=upper
 for P,Q in [(a,b),(b,a)]:
  U,V=Q[:,1]-Q[:,0],Q[:,2]-Q[:,0]
  uu,uv,vv=dot(U,U),dot(U,V),dot(V,V)
  det=uu*vv-uv*uv
  for k in range(3):
   w=P[:,k]-Q[:,0];u,v=dot(w,U),dot(w,V)
   x=div(u*vv-v*uv,det);y=div(v*uu-u*uv,det)
   valid=(x>=0)&(y>=0)&(x+y<=1)&(det>1e-20)
   if valid.any():best=min(best,np.linalg.norm((w-U*x[:,None]-V*y[:,None])[valid],axis=1).min())
   for h in range(3):
    d=Q[:,h]-Q[:,h-1];e=P[:,k]-Q[:,h-1]
    t=np.clip(div(dot(e,d),dot(d,d)),0,1)
    best=min(best,np.linalg.norm(e-d*t[:,None],axis=1).min())
 for k in range(3):
  U=a[:,k]-a[:,k-1]
  for h in range(3):
   V=b[:,h]-b[:,h-1];w=a[:,k-1]-b[:,h-1]
   uu,uv,vv=dot(U,U),dot(U,V),dot(V,V)
   det=uu*vv-uv*uv
   x=div(dot(w,V)*uv-dot(w,U)*vv,det)
   y=div(dot(w,V)*uu-dot(w,U)*uv,det)
   valid=(x>=0)&(y>=0)&(x<=1)&(y<=1)&(det>1e-20)
   if valid.any():best=min(best,np.linalg.norm((w+U*x[:,None]-V*y[:,None])[valid],axis=1).min())
 return float(best)

def stand(post):
 p=np.asarray(post['point'])
 pos=sh.Point(p)
 ground=float(H.height(*p))
 hits=np.where(np.max(np.linalg.norm(allXZ-p,axis=2),axis=1)<.45)[0]
 assert len(hits)>800 and np.all(np.diff(hits)==1),(post['key'],'missing or split post')
 assert np.all((mids[hits]>=0)|(mids[hits]==-29))
 signs=mesh[hits[mids[hits]==-29]]
 assert len(signs)==9,'Expected the pentagon and arrow'
 normal=np.asarray(post['normal']);normal/=np.linalg.norm(normal)
 assert np.max(abs((signs[:,:,[0,2]]-p)@normal-.055))<.00005
 standMesh=mesh[hits]
 bottom=signs[:,:,1].min()
 base=standMesh[standMesh[:,:,1].max(axis=1)<ground+.11]
 assert len(base)>=14
 baseFoot=footprint(base);allFoot=footprint(standMesh)
 assert abs(ground-standMesh[:,:,1].min()-.18)<.00005
 assert abs(np.max(np.linalg.norm(base[:,:,[0,2]]-p,axis=2))-.086)<.00005
 nearest=np.asarray(sh.shortest_line(pos,pavement).coords[-1])
 top=float(sample(nearest[None])[0][0])
 dist=pos.distance(pavement)
 projection=allFoot.distance(pavement)
 baseGap=baseFoot.distance(pavement)
 # Test the whole walk corridor, not just the centre line.
 swath=sh.Polygon([c+i*7.22*T+j*.90*N for i,j in [(-1,-1),(-1,1),(1,1),(1,-1)]])
 gap=swath.distance(allFoot)-.24
 # The upper panel can project closer to the sidewalk than its foot.
 assert projection>.24 and baseGap>.46 and gap>.48 and bottom>top+2.10
 physical=separation(standMesh,tri)
 assert physical>.46 and physical>=projection-.000001
 # Road edge registration and 0.5 m native material mask are different
 # evidence. Neither can certify physical curb location.
 wall=1 if p[0]<c[0] else 2
 verge=sh.union_all([sh.LineString([[a[wall],a[0]],[b[wall],b[0]]])for a,b in zip(pad,pad[1:])if a[wall] is not None and b[wall] is not None])
 dz,dx=np.where(np.all(rgba[:,:,:3]==[89,86,101],axis=2))
 road=sh.box(dx*.5,dz*.5+288,dx*.5+.5,dz*.5+288.5)
 roadGap=float(sh.distance(baseFoot,road).min())
 assert roadGap>.10 and baseFoot.distance(verge)>.30
 return dict(key=post['key'],axisXZ=p.tolist(),faces=len(hits),axisToWalkM=dist,collarToWalkM=baseGap,
    allGeometryToWalkPlanM=projection,standToWalk3DM=physical,remainingGapAt24cmRadiusM=gap,groundM=ground,
    nearWalkXYZ=[*nearest[:1],top,nearest[1]],lowerPanelM=float(bottom),lowerPanelAboveNearWalkM=float(bottom-top),
    embeddedM=float(ground-standMesh[:,:,1].min()),collarToRoadTextureM=roadGap,collarToRegisteredEdgeM=baseFoot.distance(verge))
report=dict(cell='0,2',packedCell=sha(chunk),posts=[stand(p)for p in signs['posts']],
    traversals={name:traversal(d)for name,d in [('eastbound',1),('westbound',-1)]},
    entryProfiles={name:profiles(d)for name,d in [('west',-1),('east',1)]},
    gradients={k:projection(k)for k in ('westConcrete','eastConcrete','westBlend','eastBlend')},
    scope='Packed geometry. Gradient is unsigned rise/run. Projected clearances conservatively bound physical separations, not a native play or compliance test.')
assert sum(p['count'] for p in report['gradients'].values())==66
print(json.dumps(report,indent=2,allow_nan=False))
