"""Check grade and plan-view clipping of white/yellow street paint against
the actual Westgate and Strong geometry. Report three values per surface,
[hidden square metres of paint, minimum clearance in mm, affected triangles].
The 3 m foreground has a 12 mm offset. The 6/12 m approach paint has a
43 mm offset above the separate coarse terrain. Its -540 mm base cancels.
This test excludes screen-space antialiasing, visibility and occlusion by
the player, vegetation, cars or other scenery.
"""
import sys, argparse, json
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/park')
from packed import readjson,readchunk,triples,unpack
from grade import Heights
old=Path('.source-versions/westgate-release-01/Unity/Assets')
world=Path('StreamingAssets/Amherst')
def region(root,key=(0,1)):
 w=root/world
 at,n,_=readjson(w/'index.bin')['%d,%d'%key]
 data=readchunk(w/'world.bin',at,n)
 meta,rgba,geo=unpack(data)
 p,c=np.frombuffer(geo,'<f4').reshape(2,-1,3,3).astype(float)
 tags=c[:,0,0]
 t=p[:,:,[0,2]]
 return t,tags,p[:,:,1],rgba
def marks(root,key=(0,1)):
 w=root/world
 return next((triples(readchunk(w/'paint.bin',a,l),(i,j))for i,j,a,l in readjson(root/'Resources/RoadRules.json')['index'] if(i,j)==key),(np.array([]),np.empty((0,3,2))))
def area(t):return np.sum(sh.area(sh.polygons(t)))
def drape(t,field,ux,uz):
 # 6/12 m first ring is globally aligned. All cell origins, including
 # 72 m centre offsets, are multiples of both lattice spacings.
 step=np.array([ux,uz])
 corner=np.floor(t/step)*step
 uv=(t-corner)/step
 u,v=uv[:,:,0],uv[:,:,1]
 def sample(i,j):return field.height(corner[:,:,0]+i*ux,corner[:,:,1]+j*uz)
 a,b=sample(1,0),sample(0,1)
 return np.where(u+v<=1,a*u+b*v+sample(0,0)*(1-u-v),a*(1-v)+b*(1-u)+sample(1,1)*(u+v-1))
def terrain(t,h,ux,uz):
 bounds=t.reshape(-1,2)
 lower=np.floor(bounds.min(0)/[ux,uz])*[ux,uz]
 upper=np.ceil(bounds.max(0)/[ux,uz])*[ux,uz]
 z,x=np.mgrid[lower[1]:upper[1]:uz,lower[0]:upper[0]:ux]
 q=np.stack([x.ravel(),z.ravel()],axis=1)[:,None,:]
 pts=np.concatenate([q+[[0,0],[ux,0],[0,uz]],q+[[0,uz],[ux,0],[ux,uz]]])
 return pts,h.height(pts[:,:,0],pts[:,:,1])
def compute(t,h,target,obstruction):
 # Exact positive polygon overlap under piecewise affine planes.
 a,b=sh.polygons(t),sh.polygons(target)
 ids,jds=sh.STRtree(b).query(a,predicate='intersects')
 clip=sh.intersection(a[ids],b[jds])
 good=sh.area(clip)>1e-10
 if not good.any():return 0.,None,0
 clip=clip[good];ids=ids[good];jds=jds[good]
 pts,pair=sh.get_coordinates(clip,return_index=True)
 def y(coords,height,idx):
  q=coords[idx]
  ab=q[:,1:,:]-q[:,:1,:]
  w=np.linalg.solve(ab,(height[idx,1:]-height[idx,:1])[:,:,None])[:,:,0]
  return height[idx[pair],0]+np.sum(w[pair]*(pts-q[pair,0]),axis=1)
 dif=y(t,h,ids)-y(target,obstruction,jds)
 # Convert each intersection to 2D area where paint is lower.
 low=np.full(len(clip),np.inf)
 high=-low.copy();np.minimum.at(low,pair,dif);np.maximum.at(high,pair,dif)
 hidden=list(clip[high<=0])
 for k in np.flatnonzero((low<0)&(high>0)):
  pts2,ds=pts[pair==k],dif[pair==k]
  line=[]
  for j in range(1,len(pts2)):
   if ds[j-1]<=0:line.append(pts2[j-1])
   if (ds[j-1]<0)!=(ds[j]<0):line.append(pts2[j-1]+(pts2[j]-pts2[j-1])*(ds[j-1]/(ds[j-1]-ds[j])))
  if len(line)>2:hidden.append(sh.Polygon(line))
 return round(sh.union_all(hidden).area,6),round(float(dif.min()*1000),4),len(set(ids[low<0]))
def inspect(root,key,scope,site=None,roads=None):
 k,all_t=marks(roads or root,key)
 if not len(k):return {'raw':0}
 Q=sh.intersects(sh.polygons(all_t),scope)&(sh.area(sh.polygons(all_t))>1e-9)&(k<2)
 t=all_t[Q]
 if not len(t):return {'raw':len(k),'whiteYellow':0}
 bottom=t.reshape(-1,2).min(0)
 top=t.reshape(-1,2).max(0)
 x0,z0=map(int,np.floor(bottom/12)*12)
 xs,zs=map(int,np.ceil(top/12)*12+18)
 H=Heights(root);H.x0,H.z0=x0,z0
 H.cache=np.array([[H.vertex((10800+x)//3,(9300+z)//3)for x in range(x0,xs,3)]for z in range(z0,zs,3)])
 res=dict(raw=len(k),white=int(np.sum(Q&(k==0))),yellow=int(np.sum(Q&(k==1))),ink=round(float(area(t)),6))
 for ux,uz in [(3,3),(6,12),(12,6),(12,12)]:
  lift=.012 if ux==3 else .043
  height=drape(t,H,ux,uz)+lift
  res[f'{ux}x{uz}']=compute(t,height,*terrain(t,H,ux,uz))
  if ux==3:
   xz,tags,h,rgba=region(site or root,key)
   for m in (-6,-14,-28,-32):
    s=(tags==m)&(sh.area(sh.polygons(xz))>1e-9)
    if np.any(s):res[f'slot{m}']=compute(t,height,xz[s],h[s])
 return res
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--control',action='store_true')
 cli.add_argument('--site',type=Path)
 cli.add_argument('--roads',type=Path)
 args=cli.parse_args()
 assert (args.site is None)==(args.roads is None)
 root=old if args.control or args.site else Path('Unity/Assets')
 check={'strong':((0,1),sh.box(32,193,65,221)),
        'westgate':((0,2),sh.box(34,287,53,315)),
        'vanMeter':((0,-12),sh.box(3,-1637,18,-1621))}
 report={}
 for label,(key,scope)in check.items():
  data=inspect(root,key,scope,args.site,args.roads)
  report[label]=data
  for grid in ['3x3','6x12','12x6','12x12']:
   hidden,gap,count=data[grid]
   assert not hidden and gap>10 and not count,(label,grid,data[grid])
  if args.control and label=='strong':
   assert abs(data['slot-6'][0]-1.121463)<1e-5
   assert abs(data['slot-14'][0]-.018715)<1e-5
  else:
   for k,v in data.items():
    if k.startswith('slot'):assert v[0]==0 and v[2]==0,(label,k,v)
 report['paintTriangleCountByCherryCell']={str(k):len(marks(args.roads or root,k)[0])for k in [(3,-8),(4,-8),(4,-7)]}
 print(json.dumps(report,indent=2))
