"""Read-only 4591 candidate overlay against Streetside's preserved pack.
Use the alignment Python and -IB at repo root. Node 22 must be on PATH.
XZ in metres, coordinates east and south. No native runtime or mesh writes.
"""
import json, subprocess, sys, math, hashlib
from pathlib import Path
import numpy as np, shapely as s
from shapely.affinity import rotate
sys.path.insert(0, "scripts/park")
from packed import readjson as read, readchunk, unpack

old=Path('.source-versions/streetside-release-01/Unity/Assets')
r=old/'Resources'; t=old/'StreamingAssets/Amherst'
index=read(t/'index.bin')
def box(row,halves=False,margin=0):
 x,z,w,d,a=row[:5]
 if not halves:w,d=w/2,d/2
 return rotate(s.box(x-w-margin,z-d-margin,x+w+margin,z+d+margin),a,use_radians=True)
def poly(t):
 return s.Polygon(np.array(t[5]).reshape(-1,2)) if t[5] else box(t)
def union(tri):
 return s.union_all(s.polygons(tri[:,:,[0,2]]))
def dist(label,g,**objects):
 print(label, ' '.join(k+'='+str(round(g.distance(o),4)) for k,o in objects.items()))
survey=read(Path('scripts/field/stroll/next/plan.json'))['sites']['4591']
q=survey['survey']
packet=read(Path('scripts/field/bend/lot.json')); d=packet['lot']
drive=s.Polygon(d['ring']);walk=s.Polygon(d['walk']['ring'])
steps=s.Polygon(q['STRUCTURES']['7741']['xz']);house=s.Polygon(q['STRUCTURES']['4591']['xz'])
surveyLamp=s.Point(q['INFRA']['4700']['xz'][0])
v=read(r/'LoopPlants.json');w=v['lots']
_,x,z,ang=car=next(k for k in v['cars'] if k[0]==49)
assert car==survey['physical']['vehicle']
parked=box([x,z,1,2.43,ang],True)
assert drive.contains(parked)
script="""
import {Model} from './src/models.js'
import {home4591,solids4591,world,openings,record} from './scripts/field/bend/house.mjs'
import {approach4591,entry4591} from './scripts/field/bend/entry.mjs'
import {sash} from './scripts/field/bend/sash.mjs'
import {local} from './scripts/wildwood/brush.mjs'
import {loopSites} from './.source-versions/streetside-release-01/scripts/loop-sites.mjs'
import {curbGap} from './.source-versions/streetside-release-01/scripts/house-sites.mjs'
import {mailSite} from './.source-versions/streetside-release-01/scripts/path-clearance.mjs'
import {ruralBox} from './.source-versions/streetside-release-01/scripts/postbox.mjs'
import v from './.source-versions/streetside-release-01/Unity/Assets/Resources/LoopPlants.json' with {type:'json'}
const site=loopSites.get('723.7,-1126.1'),m=new Model(),b=new Model()
import {gardenStrip} from './scripts/door-yard.mjs'
import {lot4591} from './scripts/field/bend/entry.mjs'
import {prepareSurface} from './scripts/frontage-surfaces.mjs'
const strip=new Model();prepareSurface(lot4591);prepareSurface(lot4591.walk)
gardenStrip(strip,{...site,townStructure:4591,drive:{...site.drive,surface:lot4591}},[])
const mail=site.world(...mailSite(site,curbGap))
ruralBox(b,...mail,site.yaw,'#993333','#998880')
const t=home4591(m); approach4591(m); sash(m)
const shrubs={}
for(const [i,[id,x,y,z,a,w,h,d]] of v.plantings.entries()){
 if(x>=700&&x<=750&&z>=-1150&&z<=-1094){
   if(id<6||id>8||h>=.35)throw Error('Expected native brush')
   shrubs[i]=local([id,x,z,a,w,h,d,y]).map(q=>q.slice(0,3))
 }
}
const garage=openings[1];process.stdout.write(JSON.stringify({garage:[...world(garage.u,garage.v),record.yaw+garage.a,garage.w],newStrip:strip.pos,shrubs,mail,b:b.pos,p:m.pos,cut:t,tags:m.col.filter((_,i)=>i%9===0),s:solids4591(),e:entry4591}))
"""
j=json.loads(subprocess.check_output(['node','--input-type=module','-e',script]))
M=np.array(j['p'],'<f4').reshape(-1,3,3);tags=np.array(j['tags']);K=poly(j['s'][0])
assert K.hausdorff_distance(house)<.00001
ra,rb,lamp=map(poly,j['s'][1:])
assert surveyLamp.distance(lamp)<1e-6
rear=union(M[(tags==-30)&(np.arange(len(M))<j['cut']['end'])]);front=union(M[(tags==-30)&(np.arange(len(M))>=j['cut']['end'])])
assert rear.symmetric_difference(steps).area<.001
print('Generated near triangles',len(M), 'solids',j['s'][0][:5])
g=read(Path('scripts/field/stroll/private-streetside.json'))
raw=(r/'Cherry.bytes').read_bytes()
assert hashlib.sha256(raw).hexdigest()==g['cherry']
P,C=np.frombuffer(raw,'<f4',offset=4+8*int.from_bytes(raw[:4],'little')).reshape(2,-1,3,3)
post=np.asarray(j['b'],'<f4').reshape(-1,3,3)
start=raw.index(post.tobytes())
assert (start-76)%36==0
mail=union(post)
print('Mailbox',j['mail'],'packed faces',(start-76)//36,len(post))
# Horizontal contact and static render bounds, including alpha-transparent corners.
public=[];edges=[];unrelated=[]; oldWall=[];heightmap=[]
for cell in ('4,-8','5,-8'):
 meta,rgb,mesh=unpack(readchunk(t/'world.bin',*index[cell][:2]))
 for n,k in enumerate(meta[1]):
  (oldWall if cell=='5,-8' and n in (4,5) else unrelated).append(poly(k))
 p,c=np.frombuffer(mesh,'<f4').reshape(2,-1,3,3)
 public.append(union(p[c[:,0,0]==-28]))
 zz,xx=np.mgrid[-1151.75:-1008:.5, .25:144:.5];xx+=int(cell[0])*144
 edge=(rgb[:,:,0]==146)&(rgb[:,:,1]==155)&np.isin(rgb[:,:,3],[9,10,13])
 if edge.any():edges.append(s.MultiPoint(np.stack((xx[edge],zz[edge]),1)))
 water=rgb[:,:,2]>rgb[:,:,0]*1.7
 if water.any():heightmap.append(s.MultiPoint(np.stack((xx[water],zz[water]),1)))
public=s.union_all(public);oldWall=s.union_all(oldWall)
print('Old wall overlap with new 1090',round(oldWall.intersection(drive).area,5))
print('Other packed walls',s.union_all(unrelated).distance(house))
sides=[p for p in g['stats'] if p['drive']==1090]
for o in sides:
 oldP=union(P[slice(*o['globalFaces'])]);current=walk if o['walk'] else drive
 outside=oldP.difference(current)
 print('Old',o['slot'],'area',round(oldP.area,5),'old-only',round(outside.area,5),'new-only',round(current.difference(oldP).area,5),'old inside new house',round(oldP.intersection(K).area,5),'change distance to public sidewalk',round(oldP.symmetric_difference(current).buffer(-.0002).distance(public),4))
 if o['walk']:
  i,k=np.array(o['cheeks'])+o['globalFaces'][0]-o['packetFaces'][0]
  cheeks=s.union_all([s.MultiPoint(a[:,[0,2]]).convex_hull for a in P[i:k]])
  print('Old cheeks',i,k,'directed old to new walk edge',s.distance(s.points(s.get_coordinates(s.segmentize(cheeks,.01))),walk.boundary).max())
for key in ['floors','rails']:
 rows=[row for row in w[key] if row[-1]==7741]
 geom=s.union_all([box(r,True) for r in rows]);print('Old',key,len(rows),'outside',geom.difference(steps).area,'inside-house',geom.intersection(house).area)
 assert len(rows)==(9 if key=='floors' else 6)
path=s.LineString([*q['SWALK_CL']['6409']['xz'][:-1],(np.array(j['e']['base'])+j['e']['step'])/2])
caps=M[(tags==-30)&(np.arange(len(M))<j['cut']['end'])].reshape(-1,6,3)
station=caps.mean(axis=1)
axis=s.LineString([x[[0,2]] for x in station])
rearPath=axis
bad=[]
for id,(x,y,z) in enumerate(station):
 point=s.Point(x,z)
 block=any(box(b,True,.24).covers(point) for b in w['rails'] if b[-1]==7741)
 oldH=max([h for a,b,c,d,e,h,i in w['floors'] if i==7741 and box([a,b,c,d,e],True,.007).covers(point)]+[-math.inf])
 if block or oldH>y+.002:bad.append([id,block,round(float(max(0,oldH-y)),3)])
assert len(bad)==6 and bad[0]==[0,True,1.07] and all(not item[1] for item in bad[1:])
print('New stair centers obstructed by legacy [0-based tread, blocked, lift]',bad)
orch=[]
for i,(x,z,h) in enumerate(v['orchard']):
 if h<=6:continue
 D=.221*np.clip(.21+h*(.038 if ((678<x<690 and z>-1030) or i%11==4) else .05),.47,1.67)
 orch.append((i,s.box(x-D,z-D,x+D,z+D)))
print('Nearest orchard collision to shell',min((b.distance(K),i)for i,b in orch))
woods=s.union_all([b for i,b in orch]);local=dict(house=K,rail=ra.union(rb),lamp=lamp,parked=parked,mail=mail,trees=woods,other=s.union_all(unrelated))
for name,f in [('PWALK 6409 center to stoop',path),('Rear axis',rearPath),('1090',drive),('2454',walk),('Public walk within 8m of 1090',public.intersection(drive.buffer(8)))]:
 dist(name,f,**local)
print('Parked to driveway edge',parked.distance(drive.boundary),'mail to drive',mail.distance(drive))
print('Street curb walk intersection with drive',public.intersection(drive).area,'lamp to packed Cherry vertex',np.min(np.linalg.norm(P[:,:,[0,2]]-np.array(surveyLamp.coords[0]),axis=2)))
targets=K.union(drive).union(walk).union(steps)
# Authored shrubs. Use true projected cards including their transparent pixels.
assert len(j['shrubs'])==9
for i,p in j['shrubs'].items():
 vertices=np.asarray(p).reshape(29,6,3)
 tri=vertices[:,[[0,1,3],[0,3,2],[2,3,5],[2,5,4]],:2].reshape(-1,3,2)
 projected=s.union_all(s.polygons(tri))
 dist('Shrub '+i,projected,house=K,drive=drive,walk=walk,center=path,lamp=lamp)
 assert min(projected.distance(path),projected.distance(K),projected.distance(lamp))>.24
 if projected.intersects(walk):
  print('Card overlap before alpha clip',projected.intersection(walk).area,'root clearance',s.Point(v['plantings'][int(i)][1:4:2]).distance(walk))
oldBorder=union(P[179760:181218]);dist('Fixed border',oldBorder,house=K,drive=drive,walk=walk,lamp=lamp,center=path)
assert P[179760:181218,:,2].min()>-1116 and P[181218:183178,:,2].max()<-1127
# Old public paving is independent of the private entry route.
publicLocal=public.intersection(drive.buffer(8))
assert publicLocal.distance(mail)>1 and publicLocal.distance(parked)>5
# Pixel hits by WoodlandEdge are legitimately possible ONLY where source R,G,A allow.
for key,points in [('WoodlandEdge pixel extent',edges),('water reject pixel extent',heightmap)]:
 if not points: print(key,'none');continue
 xy=s.get_coordinates(s.union_all(points));x,z=xy.T
 squares=s.box(x-.25,z-.25,x+.25,z+.25)
 distances=s.distance(squares,targets)
 k=np.argmin(distances); a=squares[k]
 print(key,'nearest',xy[k],min(distances))
 dist('Nearest pixel',a,house=K,steps=steps,walk=walk,drive=drive)
 assert distances.min()>0
# Reproduce legacy grass seed spill if one retained the OLD fringe.
# The old grass ribbons start immediately after 7741 and consist of four
# triangles coloured by a known sequence from gardenStrip.
lin=C[:,0];rgb=np.rint(np.where(lin<.0031308,12.92*lin,1.055*np.maximum(lin,0)**(1/2.4)-.055)*255).astype(int)@[65536,256,1]
lo=hi=183178
while np.array_equal(rgb[hi:hi+4],[0x677233,0x82803a,0x5a612b,0x9a8545]):hi+=4
assert hi>lo
clumps=P[lo:hi].reshape(-1,4,3,3)
fresh=np.array(j['newStrip'],'<f4').reshape(-1,4,3,3)
for label,bunch in [('old fringe vs new',clumps),('new fringe vs new',fresh)]:
 pts=bunch[:,:,2][:,:,[0,2]]
 for name,geom in [('house',K),('drive',drive),('path',walk)]:
  inside=s.contains_xy(geom,pts[:,:,0],pts[:,:,1])
  depth=s.distance(geom.boundary,s.points(pts))
  print(label,name,'tips inside',int(inside.sum()),'clumps',int(np.any(inside,axis=1).sum()),'deepest tip',round(float(depth[inside].max(initial=0)),4))
ax,az,yaw,width=j['garage']
co,si=np.cos(yaw),np.sin(yaw)
tip=(fresh[:,:,2][:,:,[0,2]]-[ax,az])@np.array([[co,-si],[si,co]])
openings=(np.abs(tip[:,:,0])<=width/2)&(np.abs(tip[:,:,1])<.42)
k=np.flatnonzero(openings.any(1));print('Inside 4591 garage line, XZ only',len(k),'of',len(fresh),'clumps')
print('Forward of +.021 garage seal',int((openings&(tip[:,:,1]>.021)).sum()),'tips')
print('Affect threshold',int((openings&(tip[:,:,1]>=-.002)).sum()),'tips')
assert not (openings&(tip[:,:,1]>.021)).any()
print('Candidate under shell clumps',np.flatnonzero(s.contains_xy(K,fresh[:,:,2,0],fresh[:,:,2,2]).any(1)).tolist())
# Ground under 7741, sampled at proposed toe .16 m outside the first tread.
points=station[:,[0,2]].astype(float)
outside=points[0]+.273*(points[0]-points[1])/np.linalg.norm(points[0]-points[1])
allpoints=np.vstack([outside,points])
readHeights="import {height} from './scripts/graded-height.mjs'; console.log(JSON.stringify("+json.dumps(allpoints.tolist())+".map(p=>height(...p))))"
grade=np.asarray(json.loads(subprocess.check_output(['node','--input-type=module','-e',readHeights])))
heights=np.r_[grade[0],station[:,1]]
assert (heights[1:]-grade[1:]).min()>0 and np.diff(heights).min()>0 and np.diff(heights).max()<.202
borders=[K.buffer(.24),*(box(b,False,.24) for b in j['s'][1:])]
assert not any(g.intersects(path) for g in borders)
assert path.distance(parked)>6.5 and path.distance(woods)>9
for a,b in zip(allpoints[:-1],allpoints[1:]):
 side=(b-a)[::-1]*np.array([1,-1])*.14/np.linalg.norm(b-a)
 for offset in (-side,np.zeros(2),side):
  trail=s.LineString([a+offset,b+offset]);assert all(not g.intersects(trail)for g in borders)
print('New rear axis, proposed probe row [x,z,y]',json.dumps(dict(id=7741,steps=9,drop=.186,probes=np.round(np.column_stack((allpoints,heights))[::-1],5).tolist())))
print('New rear toe ground rise',heights[1]-heights[0],'max rise',np.diff(heights).max())
print('Independent overlay complete, no claim of native contact or actual rendered pixels.')
