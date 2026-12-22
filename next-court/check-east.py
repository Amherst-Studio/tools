"""Verify the 3528 extension against frozen Courtyard assets, without opening Unity.
Run from project root with Python 3.11+, NumPy and Shapely 2. --baseline tests
the unchanged Courtyard inputs, without asserting 3528 was integrated.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path("scripts/park").resolve()))
from grade import Heights
import argparse,hashlib,json,math,struct,zlib
import numpy as np
import shapely as sh

BASE=Path('.source-versions/courtyard-release-01/Unity/Assets')
WORLD=Path('StreamingAssets/Amherst')
SHOPS=Path('Resources/Storefronts.bytes')
FAR=Path('Resources/EastRoof.bytes')
CELL='1,-4'
WEST='0,-4'
ANCHOR=(152.4,-461.4)
WALKS={1791,1750,1745}
LINES={3242,3243,3244}
DECKS={3858,3856,3854,3852,3851,4450}

def insist(ok,label):
 if not ok:raise ValueError(label)

def load(path):
 return json.loads(path.read_bytes())

def unpack(blob,size):
 dec=zlib.decompressobj()
 raw=dec.decompress(blob)+dec.flush()
 insist(dec.eof and not dec.unused_data,"trailing or partial cell")
 insist(len(raw)==size,'uncompressed world size')
 h=4+struct.unpack_from('<I',raw)[0]
 m=json.loads(raw[4:h])
 end=h+288*288*4
 insist(len(m)==4 and (len(raw)-end)%72==0,'metadata or geometry size')
 return m,raw[h:end],raw[end:]

def inventory(path):
 return {p.relative_to(path)for group in [WORLD,Path('Resources')]for p in (path/group).rglob('*')
         if p.is_file()and p.suffix!='.meta'and not p.name.startswith('.')}

def checksum(path):
 with path.open('rb')as f:return hashlib.file_digest(f,'sha256').digest()


GLASS=Path('Resources/MarketGlass.shader')
BASE_GLASS='48e4321b4dee157fff8bb806198d7e6f36ae266ea1493c62c1c3f927315955ec'
EAST_GLASS='6b69189a7468679258fb64311a90e8bb79546d6de4a78cdc7c163bd0ee79b373'

def glazing(before,after,baseline):
 # Hash the frozen shader, the precise conditional change, and prove
 # that all text outside the single added conditional stayed identical.
 a=(before/GLASS).read_bytes();b=(after/GLASS).read_bytes()
 insist(hashlib.sha256(a).hexdigest()==BASE_GLASS,'wrong starting glass shader')
 if baseline:
  insist(a==b,'changed baseline shader')
  return BASE_GLASS
 start=b.index(b'       // Residential pane keys 256..506.')
 stop=b.index(b'       // A negative coordinate marks Town Hall',start)
 insist(b[:start]+b[stop:]==a and b'if(_House>.5 && i.pane.x>=256. && i.pane.x<507.)'in b[start:stop],'unrelated glass shader delta')
 digest=hashlib.sha256(b).hexdigest()
 insist(digest==EAST_GLASS,'unreviewed glass shader')
 return digest

def cladding(old,west,body):
 p,c=body[:,:BODY['near'][0]].astype(float)
 # The 3528 panes occupy distinct IDs from the earlier court and the
 # retained faces in the owner's tile. The shader also checks _House.
 for cell in (old,west):
  col=mesh(cell[2])[1]
  keys=col[col[:,0,0]==-8,:,1]
  insist(not ((keys>=256)&(keys<507)).any(),'pane shader key affects a prior neighbor')
 panes=c[c[:,0,0]==-8,:,1]
 ids=np.floor(panes)
 insist(len(ids)==120 and ids.min()>=256 and ids.max()<507 and np.all(ids[:,0]==ids[:,1])and np.all(ids[:,0]==ids[:,2]),'3528 pane outside reserved key range')
 keys,n=np.unique(ids[:,0],return_counts=True)
 insist(len(keys)==60 and np.all(n==2),'duplicate or missing pane keys')
 edge=((np.array([121,105,85])/255+.055)/1.055)**2.4
 lips=p[(abs(c-edge)<1e-6).all((1,2))]
 insist(len(lips)==2452 and abs(np.ptp(lips[:,:,1],axis=1)-.007).max()<.000003,'siding lip depth')
 return dict(paneKeys=len(keys),lipFaces=len(lips),riseMM=7)

def scoped(before,after,baseline):
 a,b=inventory(before),inventory(after)
 insist(not(a-b)and b-a==(set()if baseline else {FAR}),f'resource set changed {a-b}, {b-a}')
 check=a-{WORLD/'index.bin',WORLD/'world.bin'}
 if not baseline:check-={SHOPS,GLASS}
 shader=glazing(before,after,baseline)
 changed=[str(path)for path in sorted(check)if checksum(before/path)!=checksum(after/path)]
 insist(not changed,'changed protected data '+str(changed))
 idx=[load(path/WORLD/'index.bin')for path in (before,after)]
 insist(list(idx[0])==list(idx[1])and {CELL,WEST}<=idx[0].keys(),'tile keys or order changed')
 difference=[]
 with (before/WORLD/'world.bin').open('rb')as l,(after/WORLD/'world.bin').open('rb')as r:
  for key in idx[0]:
   encoded=[]
   for f,table in zip([l,r],idx):
    pos,n,raw=table[key]
    insist(n>0 and pos==f.tell(),f'{key} offset')
    data=f.read(n)
    insist(len(data)==n,f'{key} truncation')
    encoded.append(data)
   if encoded[0]!=encoded[1]or idx[0][key][2]!=idx[1][key][2]:difference.append(key)
   if key==WEST:west=unpack(encoded[0],idx[0][key][2])
   if key==CELL:
    old,new=[unpack(data,table[key][2])for data,table in zip(encoded,idx)]
  insist(not l.read(1)and not r.read(1),'appended bytes outside index')
 insist(difference==([]if baseline else[CELL]),'changed tiles '+str(difference[:10]))
 return old,new,west,dict(protectedFiles=len(check),glassSHA256=shader,tiles=len(idx[0]),changed=difference)

def solid(row):
 x,z,w,d,t,flat=row
 c,s=math.cos(t),math.sin(t)
 bounds=np.array([[-w,-d],[w,-d],[w,d],[-w,d]])*.5@np.array([[c,s],[-s,c]])+[x,z]
 box=sh.Polygon(bounds)
 if not flat:return box
 # Decode the actual float32 vertices read by WorldData.Footprint.
 poly=sh.Polygon(np.asarray(flat,dtype='f').reshape(-1,2))
 insist(poly.is_valid and box.covers(poly),'broad phase cuts into contact polygon')
 return poly


def storefronts(before,after):
 old=(before/SHOPS).read_bytes();new=(after/SHOPS).read_bytes()
 magic,n=struct.unpack_from('<4sI',old)
 insist(magic==b'SFP1','unexpected storefront header')
 offset=len(old)-n*32
 rows=np.frombuffer(old,dtype='<f4',offset=offset).reshape(-1,8)
 found=np.flatnonzero(np.all(np.rint(rows[:,[1,3]]*10)==[1524,-4614],axis=1))
 insist(found.tolist()==[29]and rows[29,0]==41,'old storefront address not unique')
 i=offset+29*32
 insist(new==magic+struct.pack('<I',n-1)+old[8:i]+old[i+32:],'non-target storefront delta')
 return dict(removed=29,preserved=n-1)

def extension(old,new):
 n=len(old)//2;m=len(new)//2
 insist(m>n and old[:n]==new[:n]and old[n:]==new[m:m+n],
        'old position or color/UV data changed')
 return new[n:m]+new[m+n:]

def farbody(root):
 buf=(root/FAR).read_bytes()
 n,x,z,i,j,length=struct.unpack_from('<iffiii',buf)
 insist(n==1 and round(x*10)==1524 and round(z*10)==-4614 and (i,j)==(1,-4)and len(buf)==24+length,'far roof placement')
 return buf[24:]


# Immutable packet and both source-review meshes from the 3528 clearance study.
# Validate the measured geometry independently first. Hash the Float32 position
# and material streams as well to catch changes outside the geometric probes.
PACKET='a4ad4d685de4b217e966eaeb971160455513828f056f18b1a2846fc6b5cd4134'
BODY={'near':(21339,'d172c79b624c2e2397651de708762f787bdcbbaa2e54a009c5bd7a6111ce5b19'),
      'far':(1822,'1efb4a63b1704c679913ecd81b79c0261308a74878ed37703e60740f838ebb9a')}
WESTERN=sh.box(0,-576,144,-432)
STAIRS={3858:8,3856:5,3854:9,3852:6,3851:5,4450:5}

def mesh(data):
 insist(len(data)>0 and len(data)%72==0,'mesh section byte count')
 a=np.frombuffer(data,dtype='<f4').reshape(2,-1,3,3)
 insist(np.isfinite(a).all(),'nonfinite vertex or material')
 return a

def frame(ref):
 c,s=math.cos(ref['yaw']),math.sin(ref['yaw'])
 return np.array([[c,-s],[s,c]])

def project(p):
 rings=sh.polygons(p[:,:,[0,2]].astype('f8'))
 return sh.union_all(rings[sh.area(rings)>1e-9],grid_size=.00001)

def references(source,root,west):
 insist(checksum(source).hex()==PACKET,'3528 survey or datum drift')
 r=load(source)
 insist(r['structure']==3528 and r['osm']==217241365 and r['anchor']==[152.4,12.857,-461.4],'address')
 wall=sh.Polygon(r['worldRing'])
 parts={i['id']:sh.from_geojson(json.dumps(i['geometry']))for i in r['attached']}
 insist(len(r['worldRing'])==26 and abs(wall.area-253.39612)<.0001 and set(parts)==DECKS|LINES|WALKS,'TOA09 records')
 road=load(root/WORLD/'routes.bin')['roads'][3438]
 wd=load(root/'Resources/RoadRules.json')['profile'][3438][3]
 pts=np.array(road[2]).reshape(-1,2)
 insist(len(pts)==len(wd)==8,'3438 control changed')
 rings=[sh.Point(p).buffer(w/2,quad_segs=64)for p,w in zip(pts,wd)]
 edge=sh.union_all([a.union(b).convex_hull for a,b in zip(rings,rings[1:])])
 wm,_,faces=west
 insist(len(faces)==25926*72 and len(wm[1])==34 and wm[1][0][:2]==[124.9,-474.8],'3531 frozen control')
 p,uv=mesh(faces)[:,4717:]
 prior={'3438-axis':sh.LineString(pts),'3438-width':edge,'1110':solid(wm[1][-1]),
        '1733-west':project(p[uv[:,0,0]==-32]),'3531':project(p[uv[:,0,0]==-10])}
 insist(prior['3531'].symmetric_difference(solid(wm[1][0])).area<.01,'old court roof or contact')
 return r,wall,parts,prior

def metadata(old,new,r,wall,parts,baseline):
 ctrl=r['alignment']
 insist(old[0][3]==ctrl['instance']and old[1][8]==ctrl['collider'],'old 3528 instance or collider')
 prior=sh.Polygon(np.asarray(old[1][8][-1]).reshape(-1,2))
 prior=prior.intersection(solid(old[1][8][:5]+[[]]))
 shared=sh.from_geojson(json.dumps(r['walk']['excerpt']))
 oldOverlap=prior.intersection(shared).area
 insist(oldOverlap>12,'old registration expected to block 1733')
 result={'formerOverlapM2':round(oldOverlap,5),'oldIoU':round(prior.intersection(wall).area/prior.union(wall).area,6)}
 if baseline:return result
 insist(new[0][:len(old[0])-1]==old[0][:3]+old[0][4:],'only the 3528 type 41 placement may be removed')
 n=len(old[1])
 insist(new[2:]==old[2:]and new[1][:8]==old[1][:8]and new[1][9:n]==old[1][9:],'unrelated solid, street or label')
 row=new[1][8];expected=ctrl['proposedCollider']
 insist(tuple(row[:2])==ANCHOR and np.max(np.abs(np.subtract(row[:5],expected[:5])))<.00001,'3528 anchor, broad bounds or yaw')
 insist(len(row[5])==52 and np.max(np.abs(np.subtract(row[5],expected[5])))<.00002,'26 measured corners')
 main=solid(row)
 insist(main.symmetric_difference(wall).area<.001 and main.distance(shared)>.994,'wall registration')
 west=main.intersection(WESTERN).area
 insist(abs(west-20.6162)<.001,'body at x=144')
 additions=new[1][n:n+36]
 insist(len(additions)==36,'deck guard count')
 # Reconstruct the six collision segments per deck from the town rings
 # independently of the authored instance order.
 axis=frame(r)
 expected=[]
 for i in sorted(DECKS):
  uv=(sh.get_coordinates(parts[i])-ANCHOR)@axis
  u,l=uv.min(0);h,k=uv.max(0);v=(k+l)/2;end=u-.275*STAIRS[i]
  for a,b,c,d in [(u+.039,l+.042,u+.039,v-.58),(u+.039,v+.58,u+.039,k-.042),
                  (u+.039,l+.042,h-.053,l+.042),(u+.039,k-.042,h-.053,k-.042),
                  (end,v-.58,u+.039,v-.58),(end,v+.58,u+.039,v+.58)]:
   center=np.array([(a+c)/2,(b+d)/2])@axis.T+ANCHOR
   expected.append([*center,abs(c-a)+.079,abs(d-b)+.079,r['yaw']])
 dist=np.max(np.abs(np.asarray(expected)[:,None,:]-np.array([q[:5]for q in additions])[None,:,:]),axis=-1)
 insist(all(not x[5]for x in additions)and np.all((dist<.0003).sum(0)==1)and np.all((dist<.0003).sum(1)==1),'missing, duplicate or displaced guards')
 guards=[solid(q)for q in additions]
 westGuards=sum(g.bounds[0]<144 for g in guards)
 insist(westGuards==24,'wrong number of rails crossing x=144')
 contacts=sh.union_all([main,*guards])
 for i in DECKS|WALKS:insist(main.intersection(parts[i]).area<.001,f'wall obstructs {i}')
 for i in LINES:insist(contacts.intersection(parts[i]).length<.001,f'obstructed entrance axis {i}')
 for i in DECKS:
  uv=(sh.get_coordinates(parts[i])-ANCHOR)@axis
  u=uv[:,0].min();v=(uv[:,1].min()+uv[:,1].max())/2
  run=sh.LineString(np.array([[u+.12,v],[u-.275*STAIRS[i],v]])@axis.T+ANCHOR)
  insist(run.distance(contacts)>.53,f'obstructed stair axis {i}')
 result.update(westAreaM2=round(west,5),westGuards=westGuards,solidGapM=round(contacts.distance(shared),5),
               preservedSolids=n-1,preservedInstances=len(old[0])-1)
 return result

def roof(p,q,ref,wall):
 # Vertical rays through both gables, three single planes and the B/C valley.
 norm=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
 insist(len(p)==214 and np.all(norm[:,1]>1e-6),'missing or inverted roof')
 proj=project(p)
 insist(proj.symmetric_difference(wall).area<.004 and abs(norm[:,1].sum()/2-proj.area)<.001,'gap, excess or duplicate roof')
 a,b,c=q.transpose(1,0,2)
 u,v=(b-a)[:,[0,2]].T;r,s=(c-a)[:,[0,2]].T
 det=u*s-v*r
 err={};total=0
 def probe(points,label):
  nonlocal total
  x,z=np.array(points).T;total+=len(x)
  dx=x[:,None]-a[:,0];dz=z[:,None]-a[:,2]
  f=(s*dx-r*dz)/det;g=(u*dz-v*dx)/det
  inside=(f>=-1e-6)&(g>=-1e-6)&(f+g<=1.000001)
  insist(inside.any(1).all(),'missing roof '+label)
  y=a[:,1]+f*(b[:,1]-a[:,1])+g*(c[:,1]-a[:,1])
  sampled=np.where(inside,y,-np.inf).max(1)
  target=np.full(len(x),-np.inf)
  for section in ref['sections']:
   lo,hi=section['along']
   target=np.maximum(target,np.where((lo<z)&(z<hi),
           np.min([plane['slope']*x+plane['intercept']for plane in section['planes']],axis=0),-np.inf))
  delta=float(np.abs(sampled-target).max()*1000)
  insist(delta<1.5,f'roof section {label} off by {delta} mm')
  err[label]=round(delta,4)
 for section in ref['sections']:
  lo,hi=section['across'];front,back=section['along']
  xs=list(np.linspace(lo+.08,hi-.08,21))
  if 'ridgeAtAndHeight'in section:xs.append(section['ridgeAtAndHeight'][0])
  probe([(x,z)for x in xs for z in np.linspace(front+.23,back-.23,7)],section['id'])
 probe([(u,z)for u in np.linspace(-4.997,-.497,91)for z in np.linspace(-3.672,-3.485,12)],'BC')
 return dict(samples=total,maxErrorMM=err,projectedAreaM2=round(proj.area,5))

def decks(p,q,tags,name,ref,parts,terrain):
 if name=='far':
  tops=p[np.all(abs(q[:,:,1]-.5635)<.0002,axis=1)]
  proj=project(tops)
  for i in DECKS:insist(parts[i].difference(proj).area<.001,'missing far landing '+str(i))
  return dict(landings=6)
 t=q[tags==-30]
 insist(len(t)==88 and np.all(np.ptp(t[:,:,1],axis=1)<.00001),'timber step count or grade')
 tops=project(p[(tags==-30)&(abs(q[:,0,1]-.56)<.0001)])
 insist(tops.symmetric_difference(sh.union_all(list(parts[i]for i in DECKS))).area<.002,'deck coverage')
 axis=frame(ref)
 rises={}
 for i,n in STAIRS.items():
  uv=(sh.get_coordinates(parts[i])-ANCHOR)@axis
  u=uv[:,0].min();v=(uv[:,1].min()+uv[:,1].max())/2
  run=t[(abs(t[:,:,2].mean(1)-v)<.56)&(t[:,:,0].mean(1)<u)&(t[:,:,0].mean(1)>u-n*.275)]
  insist(len(run)==2*n,f'wrong number of treads {i}')
  heights=[.56]
  for k in range(n):
   center=u-.275*(k+.5)
   slab=run[abs(run[:,:,0].mean(1)-center)<.136]
   target=sh.box(center-.1375,v-.56,center+.1375,v+.56)
   insist(len(slab)==2 and project(slab).symmetric_difference(target).area<.0001 and np.ptp(slab[:,:,1])<.00001,f'tread extent {i}/{k}')
   heights.append(float(slab[0,0,1]))
  lip=np.array([[u-.275*n,v+h]for h in np.linspace(-.56,.56,17)])@axis.T+ANCHOR
  heights.append(float(np.min(terrain.height(*lip.T)))-ref['anchor'][1])
  steps=-np.diff(heights)
  insist(np.ptp(steps)<.0003 and steps.min()>.13 and steps.max()<.1751,'uneven treads or first drop '+str(i))
  rises[i]=round(float(steps.max()*1000),2)
 west=float(p[tags==-30,:,0].min())
 insist(abs(west-139.3712)<.001 and west>=144-7,'western contact outside neighboring walk lookup')
 return dict(landings=6,treads=sum(STAIRS.values()),westX=round(west,5),riseMM=rises)

def geometry(stream,name,r,wall,parts,prior,terrain):
 size,signature=BODY[name]
 body=stream[:,:size]
 p,uv=body.astype(float)
 insist(len(p)==size,'truncated '+name)
 tags=uv[:,0,0]
 q=p-r['anchor']
 q[:,:,[0,2]]=q[:,:,[0,2]]@frame(r)
 profiles=roof(p[tags==-10],q[tags==-10],r,wall)
 low=q[:,:,1].min(1);high=q[:,:,1].max(1)
 for split in [(.435,2.755),(2.755,5.04)]:
  backing=((abs(low-.435)<.0001)&(abs(high-5.04)<.0001))|((abs(low-split[0])<.0001)&(abs(high-split[1])<.0001))
  lines=sh.union_all(sh.linestrings(p[backing][:,:,[0,2]]))
  insist(abs(lines.length-wall.length)<.003 and sh.hausdorff_distance(lines,wall.boundary)<.0005,'wall backing')
 stair=decks(p,q,tags,name,r,parts,terrain)
 span=np.ptp(q,axis=1)
 leaf=(span[:,0]<.001)&(abs(span[:,1]-1.968)<.001)&(abs(span[:,2]-.922)<.001)
 public=sh.from_geojson(json.dumps(r['walk']['excerpt']))
 top=p[tags==-19]
 insist(len(top)==78 and project(top).symmetric_difference(sh.union_all([parts[i]for i in WALKS])).area<.002,'entrance coverage')
 errors={}
 for line,spur in zip(sorted(LINES),[1791,1750,1745]):
  endpoint=sh.get_coordinates(parts[line])[-1]
  u,v=(endpoint-ANCHOR)@frame(r)
  match=leaf&(abs(q[:,:,2].mean(1)-v)<.4)
  insist(match.sum()==2,f'missing door {line}')
  diff=np.linalg.norm(q[match].mean((0,1))-[u+.051,1.665,v])
  insist(diff<.0002,f'entry alignment {line}')
  errors[line]=round(float(diff*1000),4)
  pts=top.reshape(-1,3)
  pts=pts[sh.intersects_xy(parts[spur].buffer(.0001),pts[:,0],pts[:,2])]
  toe=pts[sh.intersects_xy(public.buffer(.0001),pts[:,0],pts[:,2])]
  insist(len(toe)>=2 and np.max(abs(toe[:,1]-terrain.height(toe[:,0],toe[:,2])-.014))<.0001,f'toe height {spur}')
  insist(abs(pts[:,1].max()-r['anchor'][1]-.56)<.0001,'stoop height '+str(spur))
 allfaces=project(p)
 distances={i:round(g.distance(allfaces),5) for i,g in prior.items()}
 minimum={'3438-axis':4.26,'3438-width':2.91,'1110':8.84,'1733-west':5.91,'3531':13.01}
 for k,v in distances.items():insist(v>minimum[k],f'{name} clearance {k} {v}')
 straddling=int(((p[:,:,0].min(1)<144)&(p[:,:,0].max(1)>144)).sum())
 insist(straddling==(955 if name=='near'else 70),'wrong coverage through x=144')
 insist(hashlib.sha256(body.tobytes()).hexdigest()==signature,'unreviewed geometry or material change '+name)
 return dict(authoredTriangles=size,roof=profiles,clearanceM=distances,doorErrorsMM=errors,stairs=stair,straddlingTriangles=straddling)

def heights(root):
 # Park's fast terrain table stops at x=171. Extend the same survey and
 # grade lookup eastward for the public walk and the parking strip.
 t=Heights(root)
 rows,cols=t.cache.shape
 u,v=(t.x0+10800)//3,(t.z0+9300)//3
 t.cache=np.column_stack((t.cache,[[t.vertex(u+i,v+j)for i in range(cols,cols+16)]for j in range(rows)]))
 return t

def shared(stream,source,parts,prior,t):
 raw=load(source/'east.json')
 area=sh.Polygon(raw['exterior'],raw['holes'])
 insist(abs(area.area-156.63607)<.001 and area.is_valid and len(area.interiors)==1,'1733 eastern extent')
 public=sh.Polygon(load(Path('src/public-walks.json'))[771][1][0])
 seam=sh.LineString([[173.97,-474.58],[173.26,-469.16]])
 # The survey contact ends 9.6 mm before walk 771's second node.
 join771=sh.LineString([[173.97,-474.58],[173.26125,-469.16953]])
 insist(public.boundary.buffer(.00001).covers(seam)and area.boundary.buffer(.00001).covers(join771),'771 public seam')
 p,uv=stream.astype(float)
 insist(len(p)==525 and np.all(uv[:,:,0]==-32),'wrong shared path surface')
 normals=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
 proj=project(p)
 delta=proj.symmetric_difference(area).area
 insist(normals[:,1].min()>1e-7 and delta<.004 and abs(normals[:,1].sum()/2-proj.area)<.002,'gap, overlap, duplicate or inverted path')
 clearance=proj.distance(prior['3438-width'])
 insist(.0029<clearance<.0031 and proj.distance(prior['1733-west'])>5.5 and proj.intersection(public).area<.001,'path encroachment')
 insist(sh.box(144,-576,288,-432).covers(proj),'1733 breaks tile scope')
 for i in WALKS:
  join=parts[i].intersection(area)
  insist(join.length>1.25 and proj.boundary.buffer(.0001).covers(join),'spur gap '+str(i))
 joined=sh.union_all([proj,*[parts[i]for i in WALKS]]).buffer(.0001)
 for i in LINES:insist(joined.covers(parts[i]),'interrupted entrance '+str(i))
 east,south=p[:,:,0],p[:,:,2]
 points=sh.points(east,south)
 taper=np.minimum.reduce([(east-144.05)/.8,(-432.125-south)/.2,sh.distance(points,seam)/.2,
                         sh.distance(points,sh.LineString(raw['roadEdge']))/.65])
 expected=.003+.011*np.clip(taper,0,1)
 lift=p[:,:,1]-t.height(east,south)
 mid=p.mean(1)
 err=np.abs(mid[:,1]-lift.mean(1)-t.height(mid[:,0],mid[:,2]))
 insist(abs(expected-lift).max()<.0001 and err.max()<.00015,'1733 grade or taper')
 insist(hashlib.sha256(stream.tobytes()).hexdigest()=='a751f0d0092aa43efa8ff28d1b1ea55a0dc854485b11fb32c8ad170759bdbcfd','unreviewed approach data')
 return dict(triangles=len(p),projectedAreaM2=round(proj.area,5),deviationM2=round(delta,6),
             roadGapMM=round(1000*clearance,4),maxGradeErrorMM=round(float(1000*err.max()),4))


CONTEXT={'near':(2430,1136,'3c8aba93e5cdf05dcbea72e8f846b1a6eff5e256b1dff0d305e5b3282b348aaa'),
         'far':(160,120,'b9404e0a87a310320f31499519da315df32ddde0cd458ec3230b549f4ad98070')}

def fixtures(plants,boxes,tail,source,t,prior):
 a,b=np.array([144.7303,-477.8711]),np.array([148.4713,-477.1973])
 lamp=np.array([167.5442,-472.6341])
 mid=(a+b)/2
 w=math.dist(a,b)+.124
 angle=math.atan2(*(b-a)[::-1])
 want=[[*lamp,.254,.254,0],[*mid,w,.124,angle]]
 insist(len(boxes)==2 and all(not box[5]for box in boxes)and np.max(abs(np.array([s[:5]for s in boxes])-want))<.00001,'lamp 3890 or fence 1848 contact')
 planned=load(source/'east.json')
 area=sh.Polygon(planned['exterior'],planned['holes'])
 geom=sh.union_all([solid(box)for box in boxes])
 insist(area.distance(geom)>.17 and prior['3438-width'].distance(geom)>.93,'fence or lamp intrudes on shared way')
 bushes=[[6,151.941,-455.177,.153719185,.16,.114,.216],[8,150.619,-447.176,.153719185,.147,.111,.129]]
 insist(len(plants)==3,'expected two shrubs and one evergreen')
 kind,x,y,z,yaw,s,u,v,h=plants[2]
 insist([kind,x,z,yaw,s,u,v,h]==[22,176.85,-442.17,.44,.985,1,.985,13.55],'pine transform or crown height')
 insist(abs(t.height(x,z)-y)<.00001 and abs(y+95+h-122.56)<.01,'pine root or crown registration')
 lot=load(source/'lot-east.json')
 trunk=sh.Point(x,z)
 clearance=trunk.distance(sh.Polygon(lot['exterior'],lot['holes']))
 insist(clearance>.89 and area.distance(trunk)>.89,'pine on asphalt')
 for row,want in zip(plants,bushes):
  kind,x,y,z,yaw,s,u,v=row
  insist([kind,x,z,yaw,s,u,v]==want and abs(y-t.height(x,z)+.085)<.00001,'shrub placement')
 stats={}
 for name,data in tail.items():
  count,n,signature=CONTEXT[name]
  block=data[:,:count];p=block[0].astype(float).reshape(-1,3)
  insist(len(p)==3*count and np.all(p[:3*n,0]>160)and np.all(p[3*n:,0]<149),name+' fixture location')
  for center in (lamp,a,mid,b):
   lampCheck=center is lamp
   radius=.22 if lampCheck else .11
   fit=p[np.linalg.norm(p[:,[0,2]]-center,axis=1)<radius]
   y=fit[:,1]-t.height(*center)
   top=3.268 if lampCheck else(1.679 if name=='near'else 1.645)
   insist(len(y)>0 and y.min()<-.09 and abs(y.max()-top)<.00005,'lamp or fence ungrounded '+name)
  insist(hashlib.sha256(block.tobytes()).hexdigest()==signature,name+' lamp or fence changed')
  stats[name+'Faces']=count
 return dict(shrubs=2,solids=2,pineHeightM=h,pineGapM=round(clearance,4),**stats)

# These fitted records are constrained to PARKING 111 in the 2025 reference.
# Actual registration is approximate. This guard detects changed placement,
# not inaccuracies in the photograph or differences from present-day parking.
POSES=[[46,163.36,-467.33,-1.4058,.98],[44,162.19,-459.16,1.7358,1],
       [47,160.66,-451.16,-1.4058,.96],
       [45,176.36,-460.48,1.7508,.96],[48,175.88,-457.74,1.7508,.94]]



def joint_grade(xwalk,parking):
 # Compare actual triangle planes on both sides at regular seam samples.
 # Include the extra knot where the east sidewalk's taper ends mid-edge.
 surfaces=[sh.polygons(faces[:,:,[0,2]])for faces in (xwalk,parking)]
 point=np.array([173.26125,-469.16953],dtype='<f4')
 for p in [xwalk,parking]:
  insist(np.all(p[:,:,[0,2]]==point,axis=-1).any(),'missing common walk endpoint in packed tile')
 a,b=map(sh.union_all,surfaces)
 seam=a.boundary.intersection(b.boundary.buffer(.00004))
 insist(seam.length>40 and a.intersection(b).area<.0001,'missing or overlapping shared pavement')
 samples=sh.get_coordinates(sh.segmentize(seam,.025))
 values=[]
 for faces,polys in zip([xwalk,parking],surfaces):
  i,j=sh.STRtree(polys).query_nearest(sh.points(samples),all_matches=False,max_distance=.00005)
  insist(len(i)==len(samples),'pavement joint outside support')
  p,q,r=faces[j].transpose(1,0,2)
  n=np.cross(q-p,r-p)
  rise=((samples[i]-p[:,[0,2]])*n[:,[0,2]]).sum(1)/n[:,1]
  values.append((p[:,1]-rise)[np.argsort(i)])
 worst=float(abs(values[0]-values[1]).max()*1000)
 insist(worst<.025,'gap between shared walk and lot in mm '+str(worst))
 return dict(samples=len(samples),lengthM=round(seam.length,4),maxGapMM=round(worst,5))

def finish_treads(streams,r):
 # The collision membrane sits 4 mm below the visual tread surfaces.
 # Require the exact near model finish and elevations on the far stairs.
 pairs=[]
 for name,m in streams.items():
  p,col=m[:,:BODY[name][0]]
  q=p-r['anchor'];q[:,:,[0,2]]=q[:,:,[0,2]]@frame(r)
  dx,dy,dz=np.ptp(q,axis=1).T
  up=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])[:,1]>0
  pick=(abs(dx-.275)<.0001)&(dy<.0001)&(abs(dz-1.12)<.0001)&(col[:,0,0]>=0)&up
  insist(pick.sum()==76,'wrong finished stair count '+name)
  pairs.append(np.hstack([p[pick].reshape(-1,3),col[pick].reshape(-1,3)]))
  if name=='near':
   membrane=p[(col[:,0,0]==-30)&(q[:,0,1]<.55)]
   tops=p[pick].reshape(-1,6,3).mean(1)
   support=membrane.reshape(-1,6,3).mean(1)
   insist(abs(tops-support-[0,.004,0]).max()<.00008,'stair finish is detached from walkable surface')
 def sorted_rows(arr):return arr[np.lexsort(arr.T)]
 insist(np.array_equal(*map(sorted_rows,pairs)),'changed tread appearance or position with distance')
 return 38

def stripe_coverage(coating,tarmac,plan):
 # Use unsnapped packed float32 vertices to detect even submillimetre slits
 # or overlapping triangles where the aisle slashes meet the boundary rails.
 projected=sh.polygons(coating[:,:,[0,2]])
 paint=sh.union_all(projected)
 parts=list(sh.get_parts(paint))
 holes=sorted(len(g.interiors)for g in parts)
 insist(paint.is_valid and holes==[0]*14+[7],'broken separator or hatch topology '+str(holes))
 overlap=float(sh.area(projected).sum()-paint.area)
 insist(abs(overlap)<1e-8,'stacked paint triangles')
 # The 2025 separators stop at the 2009 asphalt edge. Reconstruct the
 # reviewed end cuts in metres from their source centerlines, independent
 # of the triangle generator. All fourteen strokes are exactly 100 mm wide.
 cuts=[.01,0,0,.14,0,0,.04,0,0,-.13,-.08,-.09,0,-.11]
 dividers=plan['west']+plan['east']
 insist(len(dividers)==len(cuts),'parking bay count')
 expected=[]
 for seg,k in zip(dividers,cuts):
  a,b=np.asarray(seg)
  axis=(b-a)/np.linalg.norm(b-a)
  expected.append(sh.LineString([a+max(0,k)*axis,b+min(0,k)*axis]).buffer(.05,cap_style='flat'))
 ring=plan['hatch']
 strokes=list(zip(ring,ring[1:]+ring[:1]))+plan['slashes']
 insist(len(ring)==4 and len(strokes)==10,'aisle stroke count')
 ref=sh.union_all([sh.LineString(v).buffer(.05,cap_style='flat')for v in strokes])
 actual=max(parts,key=lambda g:g.area)
 insist(len(ref.interiors)==len(actual.interiors)==7,'missing hatch openings')
 for opening in ref.interiors:
  matched=[g for g in actual.interiors if g.hausdorff_distance(opening)<.000025]
  insist(len(matched)==1 and abs(sh.Polygon(matched[0]).area-sh.Polygon(opening).area)<.00006,'aisle opening drift')
 goal=sh.union_all([ref,*expected])
 deviation=paint.symmetric_difference(goal).area
 limit=paint.boundary.hausdorff_distance(goal.boundary)
 insist(deviation<.0011 and limit<.000025,'lot markings drift from source')
 # Test the three corners and centroid of each triangle against the
 # actual underlying Float32 tarmac triangles at that horizontal location.
 points=np.concatenate([coating,coating.mean(1,keepdims=True)],axis=1).reshape(-1,3)
 ix,tri=sh.STRtree(sh.polygons(tarmac[:,:,[0,2]])).query(sh.points(points[:,[0,2]]),predicate='intersects')
 insist(len(np.unique(ix))==len(points),'paint leaves parking mesh')
 a,b,c=tarmac[tri].transpose(1,0,2)
 n=np.cross(b-a,c-a)
 gaps=((points[ix]-a)*n).sum(1)/n[:,1]
 insist(abs(gaps-.007).max()<.00001,'paint offset from actual asphalt')
 report=dict(openings=7,components=len(parts),samples=len(points),hatchM2=round(actual.area,6),
             projectedDeltaM2=round(deviation,8),maxErrorMM=round(1000*limit,5),
             overlapM2=round(overlap,10),minLiftMM=round(1000*float(gaps.min()),4),maxLiftMM=round(1000*float(gaps.max()),4))
 return paint,report

def parking_delta(cars,tail,t,source):
 raw=load(source/'lot-east.json')
 area=sh.union_all([sh.Polygon(c['exterior'],c['holes'])for c in [raw,*raw['detached']]])
 insist(area.is_valid and abs(area.area-687.18976)<.001,'PARKING 111 extent')
 data=tail['near']
 insist(data.tobytes()==tail['far'].tobytes(),'parking surfaces diverge between levels')
 p,uv=data.astype(float)
 floor=uv[:,0,0]==-32
 insist(len(p)==1676 and floor.sum()==1303,'unexpected parking surface or paint count')
 norm=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,1]
 surface=project(p[floor])
 paint,paintTest=stripe_coverage(p[~floor],p[floor],load(source/'paint.json'))
 insist(np.all(norm>0)and surface.symmetric_difference(area).area<.002 and abs(norm[floor].sum()/2-area.area)<.001,'parking coverage')
 insist(paint.difference(area).area<.0001 and abs(paint.area-9.96056)<.001 and abs(norm[~floor].sum()/2-paint.area)<.00025,'paint leaves lot or changes area')
 lift=p[:,:,1]-t.height(p[:,:,0],p[:,:,2])
 insist(lift[floor].min()>.0029 and lift[floor].max()<.0141 and abs(lift[~floor]-.021).max()<.0001,'parking grade')
 insist(hashlib.sha256(data.tobytes()).hexdigest()=='e579c4dd3bc4d2406a1d67cbdc7e6f3d4919e7ea31ee689649979cf1edd14dd5','unreviewed parking tail')
 insist(len(cars)==len(POSES),'parked car count')
 paintPlan=load(source/'paint.json')
 aisle=sh.Polygon(paintPlan['hatch'])
 footprints=[]
 lip=[]
 for row,goal,liftmm in zip(cars,POSES,[14,48,19,26,24]):
  kind,x,y,z,ang,s,u,v=row
  insist([kind,x,z,ang,s]==goal and u==s==v and abs(y-t.height(x,z)-liftmm/1000)<.00001,'parked pose '+str(kind))
  box=solid([x,z,2*s,s*(5.06 if kind==47 else 4.86),ang,[]])
  insist(area.covers(box)and all(box.disjoint(q)for q in footprints),f'parked contact {kind} outside bay')
  insist(aisle.distance(box)>2 and abs(y-t.height(x,z)-.012)<.04,'hatched aisle or vehicle lift '+str(kind))
  footprints.append(box)
  lip.append(area.boundary.distance(box))
 return dict(markings=paintTest,vehicles=len(cars),minEdgeGapM=round(min(lip),5),pavingFaces=int(floor.sum()),paintFaces=int((~floor).sum()),
             projectedAreaM2=round(surface.area,5),paintM2=round(paint.area,5))

def registration(root):
 # Skyline uses the same rounded address keys. Both fallbacks remain in
 # the shared skyline resource, each overridden by exactly one unique roof.
 skyline=np.fromfile(root/'Resources/Skyline.bytes','<f4').reshape(-1,8)
 for x,z,record,key,name in [(124.9,-474.8,22214,(0,-4),'CourtRoof'),(152.4,-461.4,22157,(1,-4),'EastRoof')]:
  idx=np.flatnonzero(np.all(np.rint(skyline[:,[0,2]]*10)==[round(10*x),round(10*z)],axis=1))
  insist(idx.tolist()==[record],'fallback registration '+name)
  raw=(root/'Resources'/(name+'.bytes')).read_bytes()
  n,a,b,u,v,k=struct.unpack_from('<iffiii',raw)
  insist(n==1 and (a,b)==(np.float32(x),np.float32(z)) and (u,v)==key and len(raw)==24+k and k%72==0,'roof asset '+name)
 return dict(EastRoof=22157,CourtRoof=22214)

def run(args):
 old,new,west,report=scoped(args.before,args.after,args.baseline)
 r,wall,parts,prior=references(args.source/'3528/packet.json',args.before,west)
 insist(len(old[2])==13024*72 and old[1]==new[1],'changed ground field or wrong baseline')
 report.update(baselineOnly=args.baseline,preservedFaces=len(old[2])//72,
               contact=metadata(old[0],new[0],r,wall,parts,args.baseline))
 if args.baseline:return report
 report['storefronts']=storefronts(args.before,args.after)
 report['fallbackRows']=registration(args.after)
 streams={'near':mesh(extension(old[2],new[2])),'far':mesh(farbody(args.after))}
 terrain=heights(args.after)
 tail={}
 for name,data in streams.items():
  report[name]=geometry(data,name,r,wall,parts,prior,terrain)
  report[name]['totalTriangles']=int(data.shape[1])
  n=BODY[name][0]
  path=data[:,n:n+525]
  if name=='near':
   report['sharedEast']=shared(path,args.source,parts,prior,terrain)
   first=path
  else:insist(path.tobytes()==first.tobytes(),'1733 detail levels diverge')
  tail[name]=data[:,n+525:]
 additions=new[0][0][len(old[0][0])-1:]
 contacts=new[0][1][len(old[0][1])+36:]
 report['cladding']=cladding(old,west,streams['near'])
 report['matchedTreads']=finish_treads(streams,r)
 report['context']=fixtures(additions[:3],contacts,tail,args.source,terrain,prior)
 parking={k:v[:,CONTEXT[k][0]:]for k,v in tail.items()}
 report['parking']=parking_delta(additions[3:],parking,terrain,args.source)
 report['pavementJoint']=joint_grade(first[0].astype(float),parking['near'][0,:1303].astype(float))
 return report

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--before',type=Path,default=BASE)
 parser.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 parser.add_argument('--source',type=Path,default=Path('scripts/next-court'))
 parser.add_argument('--report',type=Path)
 parser.add_argument('--baseline',action='store_true',help='Require unchanged Courtyard packs')
 args=parser.parse_args()
 report=run(args)
 if args.report:args.report.write_text(json.dumps(report,indent=2)+'\n')
 print(json.dumps(report,indent=2))
