"""Compare the two next Cherry Lane sites using Eastbank's shipped mesh and contacts.
Run from repo root with GIS Python -IB. Only stdout is written.
"""
from pathlib import Path
import zlib,json,sys,subprocess,math,hashlib
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
base=Path('.source-versions/eastbank-release-01')
src=lambda k:json.loads((base/'src'/(k+'.json')).read_bytes())
assets=base/'Unity/Assets'
rdir=assets/'Resources';sdir=assets/'StreamingAssets/Amherst'
H=src('loop-roofs')['homes'];L=src('loopfront')
project=src('neighborhood-roofs')['project']
cloud=np.load(Path('.cache/roof-scan')/project/'orchard.npy',mmap_mode='r')
idx=json.loads((sdir/'index.bin').read_bytes())
key='5,-8';pos,n,rawSize=idx[key]
with (sdir/'world.bin').open('rb')as b:b.seek(pos);raw=zlib.decompress(b.read(n))
assert len(raw)==rawSize
meta=json.loads(raw[4:4+int.from_bytes(raw[:4],'little')])
def turn(y):return np.array([[math.cos(y),-math.sin(y)],[math.sin(y),math.cos(y)]])
def shape(box):
 x,z,w,d,a,xy=box
 return sh.Polygon(np.asarray(xy).reshape(-1,2))if xy else sh.Polygon(np.array(sh.box(-w/2,-d/2,w/2,d/2).exterior.coords)@turn(a).T+[x,z])
bound=(688,-1030,770,-1160)
SURVEY={k:{i:(ty,g)for i,ty,g in read(k,bound)} for k in ('STRUCTURES','DRIVEWAY','SWALK','SWALK_CL','WALL','TREE','FENCE','INFRA')}
mesh,mat=np.memmap(rdir/'Cherry.bytes',dtype='<f4',offset=76,mode='r').reshape(2,-1,3,3)
slot=mat[:,0,0]
geom=mesh[:,:,[0,2]].astype(float)
def drape(s):return sh.union_all(sh.polygons(geom[slot==s]),grid_size=.0001)
drive0=drape(-2);walk0=drape(-17)
def one(k,i):return SURVEY[k][i][1]
def part(i):return sh.get_parts(one('STRUCTURES',i))[0]
def inspect(i,j):
 global h,l,t,d,P,yaw,m,axis,origin,local,world,u,v,y,c,last,pts
 h=H[i];x,z=h['x'],h['z'];origin=np.array([x,z]);l=L[str(x)];t=part(j);d=one('DRIVEWAY',l['id'])
 ring=sh.get_coordinates(t)
 yaw=math.atan2(*(ring[1]-ring[0])[::-1]);M=turn(yaw)
 local=lambda g:sh.transform(g,lambda p:(p-origin)@M)
 world=lambda g:sh.transform(g,lambda p:p@M.T+origin)
 pts=cloud[(abs(cloud[:,0]-x)<35)&(abs(cloud[:,1]-z)<35)].astype(float)
 pts[:,2]-=95+h['base'];P=pts.copy();P[:,:2]=(P[:,:2]-origin)@M;u,v,y,c,last=P.T
 walls=[(i,a)for i,a in enumerate(meta[1])if shape(a).intersection(t).area>.01]
 shell=sh.union_all([shape(a)for _,a in walls])
 return t,d,shell,walls
def old_height():
 # Intersect vertical sample rays with serialized pitched surfaces, using
 # the high opaque triangle when two overhangs coincide. Exclude ground.
 xmin,ymin,xmax,ymax=t.bounds
 ok=(geom[:,0,0]>xmin-1)&(geom[:,0,0]<xmax+1)&(geom[:,0,1]>ymin-1)&(geom[:,0,1]<ymax+1)&(mesh[:,:,1].min(1)>h['base']+2.3)
 body=mesh[ok].astype(float)
 norms=np.cross(body[:,1]-body[:,0],body[:,2]-body[:,0])
 keep=(np.abs(norms[:,1])>.00002)
 body=body[keep];norms=norms[keep]
 b=sh.polygons(body[:,:,[0,2]])
 k,j=sh.STRtree(b).query(sh.points(pts[:,:2]),predicate='intersects')
 hits=(body[j,0,1]-h['base'])-np.sum((pts[k,:2]-body[j,0][:,[0,2]])*norms[j][:,[0,2]],axis=1)/norms[j,1]
 high=np.full(len(u),-np.inf)
 np.maximum.at(high,k,hits)
 return high
# Restrict fits to interiors of visible facets. Small outlying branches can
# still sit in these windows. Score a deterministic one-in-five test sample.
windows={
 4591:{
    'main.rear':('v',-.8,10.48,-5.85,-.84,[(2.2,6.4,-6.25,-3.44)]),
    'main.front':('v',5.55,10.34,-.28,4.45),
    'garage.rear':('v',-8.65,-1.94,-6.14,-1.54),
    'garage.front':('v',-8.7,-7.68,-.73,3.22),
    'garageCross.left':('u',-7.48,-5.22,1.25,3.7),
    'garageCross.right':('u',-4.9,-2.6,1.55,3.70),
    'mainCross.left':('u',-.4,2.30,4.25,5.45),
    'mainCross.right':('u',2.54,5.09,3.6,4.93),
    'backCross.left':('u',2.38,3.94,-7.24,-5.52),
    'backCross.right':('u',4.19,5.89,-7.24,-5.72),
    'frontLow':('v',4.94,10.8,4.98,6.79),
    'backLow':('v',6.39,9.7,-9.89,-6.68)
 },4579:{
    'main.rear':('v',-1.9,10.63,-5.16,-.83),
    'main.front':('v',-1.96,10.4,-.29,4.10),
    'garage.rear':('v',-10.08,-2.9,-5.49,-1.35),
    'garage.front':('v',-10.08,-2.9,-.63,3.52),
    'frontLow':('v',-2.05,10.03,4.58,5.96)
 }}
def fit(j):
 heights=old_height()
 bucket=(np.rint(pts[:,0]*100).astype(int)+7*np.rint(pts[:,1]*100).astype(int))%5
 fits={}; pooled={}
 for label,(axis,a,b,d,e,*exclude) in windows[j].items():
  available=(u>a)&(u<b)&(v>d)&(v<e)&(last==1)&(c==1)&(y>2.5)
  for left,right,back,front in exclude[0] if exclude else []:available&=~((u>left)&(u<right)&(v>back)&(v<front))
  q=u if axis=='u' else v
  if label.startswith('backCross.'):available&=(y>6.2)
  if label.endswith('Low'):available&=(y<5)
  err=np.full(len(y),np.inf)
  for k in [0,1,2,3,4,5]:
   train=available&(bucket!=k)
   use=train
   for threshold in [.68,.45,.25,.20,.16]:
    slope,intercept=np.polyfit(q[use],y[use],1)
    use=train&(abs(slope*q+intercept-y)<threshold)
   test=available&(bucket==k)
   err[test]=abs((slope*q+intercept-y)[test])
  common=available&np.isfinite(heights)
  assert np.isfinite(err[common]).all()
  key=label.split('.')[0]
  pooled.setdefault(key,[]).extend(np.column_stack([abs(y[common]-heights[common]),err[common]]))
  fits[label]=dict(axis=axis,limits=[a,b,d,e],exclude=exclude[0] if exclude else [],
    slope=slope,intercept=intercept,samples=int(available.sum()),trained=int(use.sum()),missedByOriginal=int((available&~np.isfinite(heights)).sum()))
 ridges={}
 for name,t in [('garage','v'),('main','v'),('garageCross','u'),('mainCross','u'),('backCross','u')]:
  if name not in pooled:continue
  aa,bb=[fits[name+'.'+label]for label in (['rear','front']if t=='v'else['left','right'])]
  pos=(bb['intercept']-aa['intercept'])/(aa['slope']-bb['slope'])
  ridges[name]=dict(axis=t,center=pos,peak=pos*aa['slope']+aa['intercept'])
 comparison={name:dict(count=len(pairs),medianCurrent=np.median(pairs,axis=0)[0],medianFiveFold=np.median(pairs,axis=0)[1],p90FiveFold=np.percentile(pairs,90,axis=0)[1]) for name,pairs in pooled.items()}
 return dict(facets=fits,ridges=ridges,test=comparison)
lots=json.loads((rdir/'LoopPlants.json').read_bytes())
def parcel(i,j):
 t,d,s,boxes=inspect(i,j)
 selection={
 4591:{'STRUCTURES':[4591,7741],'SWALK':[2454],'SWALK_CL':[6409],'DRIVEWAY':[1090],'INFRA':[4700]},
 4579:{'STRUCTURES':[4579,6015,7731,7732,7734],'SWALK':[2436,2437],'SWALK_CL':[3998,3999,6412,7880],'DRIVEWAY':[1083],'WALL':[1989,1991],'INFRA':[6908]}
 }[j]
 def coordinates(g):
  return dict(xz=sh.get_coordinates(g).round(8).tolist(),uv=sh.get_coordinates(local(g)).round(8).tolist())
 def observations(g):
  b=sh.contains_xy(g,*pts[:,:2].T)
  return dict(n=int(b.sum()),ground=int((b&(c==2)).sum()),below1m=int((b&(y<1)).sum()),
       high=int((b&(y>2.5)).sum()))
 def conflict(g,surface):
  patch=g.intersection(s)
  return dict(area=g.area,inExistingWall=patch.area,missingInsideWall=patch.difference(surface).area,
   coveredByPacked=surface.intersection(g).area,observationsInConflict=observations(patch))
 ids={k:{str(o):dict(kind=SURVEY[k][o][0],**coordinates(one(k,o)))for o in v}for k,v in selection.items()}
 tracks={}
 for id in selection['SWALK_CL']:
  path=sh.line_merge(one('SWALK_CL',id)); lastPoint=min([sh.Point(path.coords[i])for i in [0,-1]],key=lambda p:p.distance(t))
  tracks[str(id)]=dict(length=path.length,inExistingWall=path.intersection(s).length,
       inSurveyWall=path.intersection(t).length,nearestEnd=coordinates(lastPoint),
       outsidePackedWalk=path.difference(walk0).length)
 # Nominal painted garage center is an interpretation. Its bearing follows
 # the actual garage wall, while the sill follows the DRIVE-PAV edge.
 oldSill=sh.Point(np.array([l['u'],l['v']])@turn(h['yaw']).T+origin)
 along=sh.get_coordinates(local(d));band=along[along[:,1]<along[:,1].min()+.05]
 lo,hi=band[np.argmin(band[:,0])],band[np.argmax(band[:,0])]
 sill=(lo+hi)/2
 axis=sh.Point(world(sh.Point(sill)))
 frontage=sh.LineString([sh.get_coordinates(local(t))[k]for k in ([14,15] if j==4591 else [5,6])])
 assert frontage.distance(sh.Point(sill))<.001
 facing=math.atan2(*np.diff(frontage.coords,axis=0)[0,::-1])%math.pi
 if facing>1:facing-=math.pi
 apex=fit(j)
 obs={}
 if j==4591:
  g=local(one('INFRA',4700));b=np.hypot(u-g.x,v-g.y)<.16
  obs['light4700']=dict(samples=P[b].round(4).tolist(),nearCherryVertices=int((np.linalg.norm(geom-sh.get_coordinates(one('INFRA',4700))[0],axis=2)<.38).sum()))
  k=(u>10.78)&(u<11.9)&(v>-4.1)&(v<-2.1)&(y>10.8)
  obs['eastStack']=dict(samples=P[k].round(4).tolist(),medianElev=float(np.median(y[k])))
  assert k.sum()==15
  oldLocal=np.array([[h['parts'][0][0]+.794*(h['parts'][0][2]-h['parts'][0][0]),h['parts'][0][5]-.65]])
  oldGuess=origin+oldLocal@turn(h['yaw']).T
  oldStack=(np.abs((geom-oldGuess)@turn(h['yaw']))<np.array([.498,.521])).all(axis=(1,2))&(mesh[:,:,1].min(1)>h['base']+8.85)
  obs['priorStack']=dict(center=coordinates(sh.Point(oldGuess[0])),triangles=int(oldStack.sum()),oldTop=mesh[oldStack,:,1].max().item()-h['base'])
  assert oldStack.sum()==60
 else:
  for k in [7731,7732,7734]:
   g=part(k)
   obs['step'+str(k)]=dict(coveredByPackedWalk=g.intersection(walk0).area/g.area,samples=P[sh.contains_xy(g,*pts[:,:2].T)].round(4).tolist())
  path=sh.line_merge(one('SWALK_CL',3999))
  ptsInService=(sh.contains_xy(path.buffer(.43),*pts[:,:2].T)&(v<6.2)&(y<1.4))
  obs['sideApproach']=P[ptsInService].round(4).tolist()
 # Luma is contextual evidence only. No extraction or import of aerial textures.
 light=json.loads(subprocess.check_output(['node',str(Path(__file__).with_name('luma.mjs')),*map(str,[*origin,yaw])]))
 xx,zz,ll=np.array(light['centers']).T
 def median(a,b,t0,t1):return float(np.median(ll[(xx>=a)&(xx<=b)&(zz>=t0)&(zz<=t1)]))
 if j==4591:
  obs['ortho']=dict(tiles=light['files'],candidateRightFront=median(6.7,9.2,-.45,2.8),
   adjacentRear=median(6.7,9.2,-3,-1.5),adjacentCanopy=median(6.7,9.2,4,5.25))
 else:obs['ortho']=dict(tiles=light['files'],rearField=median(1,9,-4.9,-1.8),frontField=median(1,9,.4,2.3))
 model=49 if j==4591 else 47
 return dict(record=h['record'],road=h['road'],anchor=origin.tolist(),datum=h['base'],siteIndex=i,
  cell=key,bearing=yaw,previousBearing=h['yaw'],rotationDegrees=math.degrees(yaw-h['yaw']),survey=ids,
  physical=dict(oldBoxes=boxes,priorArea=s.area,area=t.area,iou=t.intersection(s).area/t.union(s).area,
     priorExcess=s.difference(t).area,missing=t.difference(s).area,
     walks={str(k):conflict(one('SWALK',k),walk0)for k in selection['SWALK']},paths=tracks,drive=conflict(d,drive0),
     previousStep=coordinates(sh.Point(l['walk']['step'])),vehicle=next(a for a in lots['cars']if a[0]==model)),
  sill=dict(oldCenter=coordinates(oldSill),ends=[lo.tolist(),hi.tolist()],
   center=coordinates(axis),delta=axis.distance(oldSill),driveWidth=float(np.linalg.norm(hi-lo)),garageBearing=yaw+facing,
   retainOpeningWidth=l['width']),
  roof=apex,supplement=obs)
state={str(j):parcel(i,j)for i,j in [(7,4591),(8,4579)]}
assert abs(state['4591']['physical']['drive']['inExistingWall']-10.70862)<.0001
assert abs(state['4579']['physical']['paths']['3999']['inExistingWall']-.95)<.01
payload=dict(source=str(base),project=project,cellHash=hashlib.sha256(raw).hexdigest(),
 cherryHash=hashlib.sha256((rdir/'Cherry.bytes').read_bytes()).hexdigest(),sites=state)
print(json.dumps(payload,separators=(',',':')))

