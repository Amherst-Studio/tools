"""Check 497's near/far native asset delta against the frozen Village Park build.
Run from the project root with Python 3.11+, NumPy, Shapely 2 and project Node.
No asset generators or Unity processes are invoked.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path("scripts/park").resolve()))
from grade import Heights
import argparse,hashlib,json,math,struct,subprocess,zlib
import numpy as np
import shapely as sh

BASE=Path('.source-versions/village-park-release-01/Unity/Assets')
WORLD=Path('StreamingAssets/Amherst')
SHOPS=Path('Resources/Storefronts.bytes')
FAR=Path('Resources/CourtRoof.bytes')
CELL='0,-4'
ANCHOR=(124.9,-474.8)
WALKS={1753,1794,1801}
LINES={3245,3246,3324}
DECKS={3853,3857,3859,3861}

def insist(ok,label):
 if not ok:raise ValueError(label)

def load(path):
 return json.loads(path.read_bytes())

def unpack(blob,size):
 raw=zlib.decompress(blob)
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

def scoped(before,after,baseline):
 a,b=inventory(before),inventory(after)
 insist(not(a-b)and b-a==(set()if baseline else {FAR}),f'resource set changed {a-b}, {b-a}')
 check=a-{WORLD/'index.bin',WORLD/'world.bin'}
 if not baseline:check-=set([SHOPS,WORLD/'walks.bin'])
 changed=[str(path)for path in sorted(check)if checksum(before/path)!=checksum(after/path)]
 insist(not changed,'changed protected data '+str(changed))
 idx=[load(path/WORLD/'index.bin')for path in (before,after)]
 insist(list(idx[0])==list(idx[1])and CELL in idx[0],'tile keys or order changed')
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
   if key==CELL:
    old,new=[unpack(data,table[key][2])for data,table in zip(encoded,idx)]
  insist(not l.read(1)and not r.read(1),'appended bytes outside index')
 insist(difference==([]if baseline else[CELL]),'changed tiles '+str(difference[:10]))
 return old,new,dict(protectedFiles=len(check),tiles=len(idx[0]),changed=difference)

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

def survey(folder):
 ref=load(folder/'sections.json')[0];site=load(folder/'site-contact.json')
 insist(ref['structure']==3531 and ref['osm']==217241442 and tuple(ref['anchor'][::2])==ANCHOR,'site mix-up')
 insist(abs(ref['yaw']-.162933785)<1e-8,'switched yaw convention')
 wall=sh.Polygon(ref['worldRing'])
 insist(len(ref['worldRing'])==26 and abs(wall.area-250.5827)<.003,'reference polygon')
 parts={row['id']:sh.from_geojson(json.dumps(row['geometry']))for row in site['attached']}
 insist(set(parts)==WALKS|LINES|DECKS,'wrong attachment records')
 code="""import {accessWalk} from './scripts/park/access.mjs';import list from './src/public-walks.json' with {type:'json'}
 console.log(JSON.stringify(accessWalk(list[640])))"""
 ring=json.loads(subprocess.check_output(['node','--input-type=module','-e',code]))[1][0]
 public=sh.Polygon(ring).buffer(0)
 insist(abs(wall.distance(public)-site['publicWalkClearanceM'])<.001,'public walk 640 drift')
 return ref,site,wall,parts,public

def metadata(old,new,ref,site,wall,parts,public,baseline):
 insist(old[0][0]==site['frozenInstance']and old[1][0]==site['frozenCollider'],'unexpected control property')
 oldpoly=sh.Polygon(np.array(old[1][0][5]).reshape(-1,2))
 out={'oldIOU':round(oldpoly.intersection(wall).area/oldpoly.union(wall).area,6),
      'oldObstructionM':{i:round(parts[i].intersection(oldpoly).length,5)for i in sorted(LINES)}}
 insist(min(out['oldObstructionM'].values())>1,'control does not exhibit the old entrance issue')
 if baseline:return out
 insist(new[0]==old[0][1:]and old[0][0][0]==41,'remove only type 41 at the stable key')
 insist(new[2:]==old[2:]and new[1][1:len(old[1])]==old[1][1:],'changed labels, roads or other solids')
 box=new[1][0]
 insist(tuple(box[:2])==ANCHOR and abs(box[4]-ref['yaw'])<1e-6,'anchor or yaw changed')
 insist(len(box[5])==52 and np.max(np.abs(np.array(box[5]).reshape(-1,2)-ref['worldRing']))<.00008,'26-corner contact ring mismatch')
 wallbox=solid(box)
 insist(wallbox.symmetric_difference(wall).area<.003,'wall contact drift')
 decksolids=new[1][len(old[1]):len(old[1])+24]
 insist(len(decksolids)==24,'expected six rail contacts per deck')
 additions=[];owners={i:[]for i in DECKS}
 for r in decksolids:
  p=solid(r)
  insist(not r[5] and abs(min(r[2:4])-.079)<.001 and abs(r[4]-ref['yaw'])<.0001,'non-rail contact')
  ids=[i for i in DECKS if parts[i].buffer(1.5).covers(p)and parts[i].distance(p)<.01]
  insist(len(ids)==1,'appended contact outside a recorded deck')
  owners[ids[0]].append(p);additions.append(p)
 axis=np.array([math.cos(ref['yaw']),math.sin(ref['yaw'])])
 for i,group in owners.items():
  insist(len(group)==6,'wrong guard count '+str(i))
  center=np.array(parts[i].centroid.coords[0])
  opening=sh.LineString([center,center-axis*2.5])
  insist(opening.distance(sh.union_all(group))>.53,'blocked deck steps '+str(i))
 contacts=sh.union_all([wallbox,*additions])
 insist(contacts.distance(public)>4,'new solid reaches path 640')
 for i in LINES:
  insist(contacts.intersection(parts[i]).length<.001,'blocked entry centerline '+str(i))
 for i in DECKS|WALKS:
  insist(wallbox.intersection(parts[i]).area<.001,'covered walk or deck '+str(i))
 out.update(remainingInstances=len(new[0]),retainedBoxes=len(old[1])-1,deckSolids=len(additions),
   corners=26,publicClearanceM=round(contacts.distance(public),5),
   obstructionM={i:round(contacts.intersection(parts[i]).length,5)for i in sorted(LINES)})
 return out

def storefronts(before,after):
 old=(before/SHOPS).read_bytes();new=(after/SHOPS).read_bytes()
 magic,n=struct.unpack_from('<4sI',old)
 insist(magic==b'SFP1','unexpected storefront header')
 offset=len(old)-n*32
 rows=np.frombuffer(old,dtype='<f4',offset=offset).reshape(-1,8)
 found=np.flatnonzero(np.all(np.rint(rows[:,[1,3]]*10)==[1249,-4748],axis=1))
 insist(found.tolist()==[23]and rows[23,0]==41,'old storefront address not unique')
 i=offset+23*32
 insist(new==magic+struct.pack('<I',n-1)+old[8:i]+old[i+32:],'non-target storefront delta')
 return dict(removed=23,preserved=n-1)

def extension(old,new):
 n=len(old)//2;m=len(new)//2
 insist(m>n and old[:n]==new[:n]and old[n:]==new[m:m+n],
        'old position or color/UV data changed')
 return new[n:m]+new[m+n:]

def farbody(root):
 buf=(root/FAR).read_bytes()
 n,x,z,i,j,length=struct.unpack_from('<iffiii',buf)
 insist(n==1 and round(x*10)==1249 and round(z*10)==-4748 and (i,j)==(0,-4)and len(buf)==24+length,'far roof placement')
 return buf[24:]

def roof(mesh,ref):
 # Sample the tallest actual triangle along the five measured roof runs.
 # Include both peak lines, the sloping wings and the transitions.
 p=mesh[mesh[:,:,1].max(1)>5]
 a,b,c=p.transpose(1,0,2)
 u,v=(b-a)[:,[0,2]].T;r,s=(c-a)[:,[0,2]].T
 det=u*s-v*r
 active=np.flatnonzero(np.abs(det)>1e-7)
 errors=[];peaks=[]
 for record in ref['sections']:
  lo,hi=record['across'];front,back=record['along']
  ridge=record.get('ridgeAtAndHeight')
  cuts=[lo,*([ridge[0]]if ridge else[]),hi]
  xs=np.concatenate([np.linspace(i+.08,j-.08,11)for i,j in zip(cuts,cuts[1:])])
  if ridge:xs=np.append(xs,ridge[0])
  e=[]
  for x in xs:
   target=min(plane['slope']*x+plane['intercept']for plane in record['planes'])
   for z in np.linspace(front+.11,back-.11,7):
    k=active
    dx=x-a[k,0];dz=z-a[k,2]
    f=(s[k]*dx-r[k]*dz)/det[k];g=(u[k]*dz-v[k]*dx)/det[k]
    inside=(f>=-1e-5)&(g>=-1e-5)&(f+g<=1.00001)
    insist(inside.any(),f'missing roof at {x},{z}')
    k=k[inside]
    y=a[k,1]+f[inside]*(b[k,1]-a[k,1])+g[inside]*(c[k,1]-a[k,1])
    e.append(abs(float(y.max())-target))
    if ridge and x==ridge[0]:peaks.append(float(y.max()))
  errors.append(e)
 worst=[round(1000*max(q),4)for q in errors]
 insist(max(worst)<5,'roof profile mismatch (mm) '+str(worst))
 return dict(samples=sum(map(len,errors)),maxErrorMM=worst,ridgeSamples=len(peaks))

def geometry(data,ref,parts,wall,public,near=True):
 insist(len(data)>0 and len(data)%72==0,'court mesh storage')
 p,uv=np.frombuffer(data,dtype='<f4').reshape(2,-1,3,3).astype('f8')
 insist(np.isfinite(p).all()and np.isfinite(uv).all(),'nonfinite mesh or UV')
 slots=uv[:,:,0]
 texture=slots[slots[:,0]<0]
 insist(np.all(texture==texture[:,[0]])and np.all(texture>=-32)and np.all(texture%1==0),'mixed or invalid material slot')
 region=sh.union_all([wall.buffer(.9),*[parts[i].buffer(1.59 if i in DECKS else .45)for i in parts]])
 insist(np.all(sh.intersects_xy(region,p[slots[:,0]!=-32,:,0],p[slots[:,0]!=-32,:,2])),'vertices outside court')
 insist(np.all((p[:,:,1]>5)&(p[:,:,1]<20)),'building detached from site datum')
 q=p-np.asarray(ref['anchor'])
 c,s=math.cos(ref['yaw']),math.sin(ref['yaw'])
 matrix=np.array([[c,-s],[s,c]])
 q[:,:,[0,2]]=q[:,:,[0,2]]@matrix
 top=slots[:,0]==-10
 cap=p[top];norm=np.cross(cap[:,1]-cap[:,0],cap[:,2]-cap[:,0])
 insist(np.all(norm[:,1]>0),'reversed roof faces')
 proj=sh.union_all(sh.polygons(cap[:,:,[0,2]]))
 insist(proj.symmetric_difference(wall).area<.01 and abs(norm[:,1].sum()/2-proj.area)<.002,'cap mismatch or duplicate')
 profiles=roof(q[top],ref)
 profiles['projectedArea']=round(proj.area,4)
 # Wall backing spans base height to roof underside at both distances.
 low=q[:,:,1].min(1);high=q[:,:,1].max(1)
 # In the distant model the entry return changes siding at 2.595 m.
 # Test both vertically adjacent outlines against the entire perimeter.
 deviation=0
 for h in [1.2,3.6]:
  runs=np.isclose(low,.275,atol=.001)&np.isclose(high,5.04,atol=.001)
  split=(.275,2.595)if h<2.595 else(2.595,5.04)
  runs|=np.isclose(low,split[0],atol=.001)&np.isclose(high,split[1],atol=.001)
  lines=sh.union_all(sh.linestrings(p[runs][:,:,[0,2]]))
  deviation=max(deviation,sh.hausdorff_distance(lines,wall.boundary))
  insist(deviation<.001 and abs(lines.length-wall.length)<.005,'outline of wall backing')
 profiles['wallDeviationMM']=round(1000*deviation,4)
 for slot,ids in ([(-30,DECKS),(-19,WALKS)]if near else[(None,DECKS),(-19,WALKS)]):
  # Both detail levels replicate the three approaches. The distant
  # model simplifies the treads while retaining each timber deck top.
  face=p[slots[:,0]==slot]if slot is not None else p[np.all(abs(q[:,:,1]-.3735)<.001,axis=1)]
  check=sh.union_all(sh.polygons(face[:,:,[0,2]]))
  for i in ids:
   insist(parts[i].difference(check).area<.003,'missing walk or deck surface '+str(i))
 # Exact geometric markers from the modeled full leaf quads. The openings
 # are inferred. Their location is tested against recorded path endpoints.
 span=np.ptp(q,axis=1)
 doors=(span[:,0]<.001)&(abs(span[:,1]-1.95)<.001)&(abs(span[:,2]-.908)<.001)
 stair={}
 for i in sorted(LINES):
  ends=sh.get_coordinates(parts[i])[[0,-1]]
  endpoint=min(ends,key=lambda a:wall.distance(sh.Point(a)))
  u,v=(endpoint-np.array(ANCHOR))@matrix
  hit=doors&(abs(q[:,:,2].mean(1)-v)<.4)&(abs(q[:,:,0].mean(1)-u)<.15)
  insist(hit.sum()==2,'missing pair of door faces at '+str(i))
  center=q[hit].mean((0,1))
  aligned=np.linalg.norm(center-[u+.046,1.472,v])
  insist(aligned<.015,f'entry offset {i} {aligned}')
  stair[i]=round(float(aligned*1000),4)
 return dict(triangles=len(p),roof=profiles,doorErrorsMM=stair)

def check_approach(data,path,parts,public,after):
 a=load(path/'approach.json')
 poly=sh.Polygon(a['exterior'],a['holes'])
 insist(poly.is_valid and abs(poly.area-a['area'])<.001 and sh.box(119,-493,143,-449).covers(poly),'common walk extent')
 insist([list(p)for p in a['seam']]==[[124.9,-492.62],[129.4,-491.95],[130.6,-491.76],[132.11,-491.53]],'public walk fork alignment')
 p,uv=np.frombuffer(data,dtype='<f4').reshape(2,-1,3,3).astype('f8')
 sel=uv[:,0,0]==-32
 face=p[sel];tex=uv[sel]
 insist(len(face)>0 and np.all(tex[:,:,0]==-32)and np.isfinite(face).all()and np.isfinite(tex).all(),'missing or invalid common surface')
 normals=np.cross(face[:,1]-face[:,0],face[:,2]-face[:,0])
 insist(normals[:,1].min()>0,'inverted or collapsed path')
 xy=face[:,:,[0,2]]
 geom=sh.union_all(sh.polygons(xy))
 dev=geom.symmetric_difference(poly).area
 insist(dev<.004 and abs(normals[:,1].sum()/2-geom.area)<.001,'gap, excess or duplicate in 1733')
 # The north edge has TWO joins to public path 640. Preserve the gap in
 # between, then verify contact with each private concrete walk.
 fork=[sh.LineString(a['seam'][:2]),sh.LineString(a['seam'][2:])]
 for line in fork:
  insist(public.boundary.buffer(.0003).covers(line)and geom.boundary.buffer(.0003).covers(line),'missing public fork join')
 insist(geom.intersection(public).area<.001,'overlapping public walk')
 for i in WALKS:
  shared=parts[i].intersection(poly)
  insist(shared.length>1.45 and geom.boundary.buffer(.0003).covers(shared),'torn private join '+str(i))
 for i in LINES:
  insist(parts[i].difference(sh.union_all([geom,*[parts[k]for k in WALKS]]).buffer(.001)).length<.001,'interrupted private route '+str(i))
 terrain=Heights(after)
 lift=face[:,:,1]-terrain.height(face[:,:,0],face[:,:,2])
 center=face.mean(1)
 error=np.abs(center[:,1]-terrain.height(center[:,0],center[:,2])-lift.mean(1))
 east,south=face[:,:,0],face[:,:,2]
 edge=np.minimum.reduce([138.5-east,-455-south,south+492.62-.15*(east-124.9)])
 target=.003+.011*np.clip(edge/.9,0,1)
 insist(np.max(np.abs(lift-target))<.0001 and lift.min()>.0029 and lift.max()>=.0139,'common path elevation')
 insist(error.max()<=.00015,'common path crosses terrain split')
 return dict(faces=len(face),area=round(geom.area,5),symmetricDifferenceM2=round(dev,6),
  forkLengths=[round(line.length,4)for line in fork],heightMM=np.round([lift.min()*1000,lift.max()*1000],3).tolist(),
  maxErrorMM=round(float(error.max()*1000),4))

def walk_pages(m):
 buf=(m/WORLD/'walks.bin').read_bytes()
 magic,n=struct.unpack_from('<4sI',buf)
 insist(magic==b'WKS1','walk field version')
 table={};cursor=8+12*n
 for j in range(n):
  x,z,start,size=struct.unpack_from('<hhII',buf,8+12*j)
  insist(start==cursor and (x,z)not in table and size>0,'invalid walk field offset')
  table[x,z]=buf[start:start+size];cursor+=size
 insist(cursor==len(buf),'walk field truncation')
 return table

def walk_expected(path,source):
 # Independent signed distance evaluation at pixel centres of a 144 m
 # tile including its duplicated half-metre border. GroundMix reads the
 # larger of the old blue channel and the surface suppression mask.
 # Keep the incoming signal below any positive public path classification.
 record=load(path/'approach.json')
 poly=sh.Polygon(record['exterior'],record['holes'])
 x,z=np.meshgrid((np.arange(290)-.5)/2,(np.arange(290)-.5)/2-576)
 wanted=source.copy()
 a,b,c,d=poly.bounds
 insist(a>2 and b>-574 and c<142 and d< -434,'1733 footprint reaches a neighbouring tile')
 area=(x>a-1.1)&(x<c+1.1)&(z>b-1.1)&(z<d+1.1)
 pts=sh.points(x[area],z[area])
 distance=sh.distance(poly.boundary,pts)
 signed=np.where(sh.covers(poly,pts),distance,-distance)
 q=np.clip(np.floor(128.5+120*signed),0,59).astype('u1')
 page=wanted[:,:,2];page[area]=np.maximum(page[area],q)
 return wanted

def walk_delta(old,new,path):
 before=walk_pages(old);after=walk_pages(new)
 insist(list(before)==list(after),'walk directory changed')
 changed=[key for key in before if before[key]!=after[key]]
 insist(changed==[(0,-4)],'unexpected walk cell changes '+str(changed))
 def page(cells):
  return np.frombuffer(zlib.decompress(cells[0,-4],-15),dtype='u1').reshape(290,290,4)
 a,b=page(before),page(after)
 expected=walk_expected(path,a)
 bad=np.argwhere(expected!=b)
 insist(not len(bad),'1733 field differs in '+str(len(bad))+' bytes, first z,x,channel '+str(bad[:2].tolist()))
 insist(np.array_equal(a[:,:,2]>128,b[:,:,2]>128),'introduced a positive public walk value')
 stats=(b!=a).sum((0,1)).tolist()
 insist(stats[2]>500 and stats[:2]+stats[3:]==[0,0,0],'wrong field channel')
 return dict(totalPages=len(before),changed=list(changed),bytesByChannel=stats)

def garden(body,meta,originalCount,source,parts,after,*,far=False):
 data=load(source/'features.json')
 lookup={(f['layer'],f['fid']):np.array(f['xy'])for f in data['features']}
 lamps={i:lookup['INFRA',i][0]for i in (3825,3826)}
 edge=lookup['WALL',1110]
 insist(edge.shape==(2,2)and np.allclose(edge,[[131.4431,-466.2066],[136.1806,-478.9838]],atol=.0001,rtol=0),'wall evidence')
 axis=edge[1]-edge[0];length=np.linalg.norm(axis);axis/=length
 across=np.array([-axis[1],axis[0]])
 target=math.atan2(axis[1],axis[0])
 p,material=np.frombuffer(body,dtype='<f4').reshape(2,-1,3,3).astype(float)
 insist(np.isfinite(p).all()and np.isfinite(material).all(),'nonfinite garden coordinates')
 xy=p[:,:,[0,2]];tag=material[:,0,0]
 rows=meta[1][originalCount+24:]
 insist(len(rows)==3,'garden requires two light bases and one wall contact')
 terrain=Heights(after)
 def checkBox(row,expected):
  insist(len(row)==6 and row[5]==[]and np.max(np.abs(np.array(row[:5])-expected))<.0002,'garden contact '+str(row))
  b=solid(row)
  insist(all(b.distance(parts[i])>.25 for i in WALKS|LINES),'blocked private walk')
 expectedWall=[*edge.mean(0),length,.292,target]
 checkBox(rows[2],expectedWall)
 # Ignore the paving itself underneath the two recorded lights. A fitted
 # post and its globe must share the measured axis, including at height.
 remove=np.zeros(len(p),dtype=bool);out={}
 for item,(i,at)in zip(rows[:2],lamps.items()):
  checkBox(item,[*at,.254,.254,0.])
  radius=np.linalg.norm(xy-at,axis=2)
  hit=(radius.max(1)<.24)&(tag!=-32)
  insist(hit.sum()==(120 if far else 1136) and not np.any(remove&hit),'missing light '+str(i))
  remove|=hit
  allPoints=p[hit].reshape(-1,3)
  base=float(terrain.height(*at))+(.014 if i==3826 else 0)
  y=allPoints[:,1]-base
  center=allPoints[:,[0,2]]-at
  rad=np.linalg.norm(center,axis=1)
  globe=np.abs(np.hypot(rad,y-3.05)-.218)<.0002
  insist(globe.sum()==(216 if far else 1752)and abs(y.max()-3.268)<.0002,'missing globe at '+str(i))
  insist(np.linalg.norm(center[globe].mean(0))<.0002,'off-axis globe')
  rings=[(-.105,.127),(.158,.061),(2.821,.055)]
  rings+=([(2.872,.115)]if far else[(.019,.127),(2.702,.042)])
  for level,radius in rings:
   points=(abs(y-level)<.0002)&(abs(rad-radius)<.0002)
   insist(points.sum()>=8 and np.linalg.norm(center[points].mean(0))<.0002,'missing or shifted light profile '+str(i))
  insist(abs(y.min()+.105)<.0002,'light foot elevation '+str(i))
  insist(y.min()>=-.25 and y.min()<.01 and rad.max()<=.219,'detached light')
  out[i]=dict(triangles=int(hit.sum()),topAboveGradeM=round(float(y.max()),5),baseM=round(base,5))
 # Project the wall onto the two measured endpoints. Require continuous
 # masonry along the full run and a narrow plan cross-section.
 u=(xy-edge[0])@axis;v=(xy-edge[0])@across
 hit=(u.min(1)>-.1)&(u.max(1)<length+.1)&(np.abs(v).max(1)<.18)&(tag!=-32)
 insist(hit.any()and not np.any(remove&hit),'missing stone wall')
 remove|=hit
 masonry=hit&(tag==-14)
 insist(hit.sum()==(162 if far else 918)and masonry.sum()==(162 if far else 810) and np.all(material[masonry,:,0]==-14),'missing wall facing')
 # Nine stepped caps and two masonry courses. Each bay follows the local
 # terrain at its own centre. The shape and height are artistic estimates.
 lengthStep=length/9
 for j in range(9):
  origin=edge[0]+axis*((j+.5)*lengthStep)
  onBay=masonry&(np.abs(u.mean(1)-(j+.5)*lengthStep)<lengthStep*.5)
  top=float(terrain.height(*origin))+.4
  insist(onBay.sum()==(18 if far else 90)and abs(float(p[onBay,:,1].max())-top)<.0003,'missing or detached cap '+str(j))
  ends=[u[onBay].min(),u[onBay].max(),v[onBay].min(),v[onBay].max()]
  limits=[j*lengthStep+.003,(j+1)*lengthStep-.003,-.146,.146]
  insist(np.max(np.abs(np.subtract(ends,limits)))<.0002 and abs(p[onBay,:,1].min()-top+.55)<.0003,'shifted wall bay '+str(j))
 a,b=u[masonry],v[masonry]
 insist(abs(a.min())<.025 and abs(a.max()-length)<.025 and abs(np.abs(b).max()-.146)<.0002,'wall extents')
 h=p[hit,:,1]-terrain.height(xy[hit,:,0],xy[hit,:,1])
 insist(h.min()>-.4 and h.min()<.01 and .15<h.max()<1.5,'wall ground contact')
 projected=sh.union_all(sh.polygons(xy[hit]))
 line=sh.LineString(edge)
 insist(line.difference(projected.buffer(.012)).length<.03,'discontinuous stone wall')
 # Verify the recorded light on the shared walk does not disconnect
 # either northern fork from the three approaches after the capsule margin.
 walk=load(source/'approach.json')
 area=sh.union_all([sh.Polygon(walk['exterior'],walk['holes']),*[parts[i]for i in WALKS]],grid_size=.00001)
 clear=area.buffer(.0001).difference(sh.union_all([solid(row)for row in rows])).buffer(-.24)
 forks=[sh.LineString(walk['seam'][:2]),sh.LineString(walk['seam'][2:])]
 targets=[line.interpolate(.5,normalized=True)for line in forks]
 targets=[sh.Point(t.x,t.y+.38)for t in targets]
 footprint=sh.Polygon(load(source/'sections.json')[0]['worldRing'])
 for i in LINES:
  line=parts[i]
  forward=sh.Point(sh.get_coordinates(line)[0]).distance(footprint)<.01
  targets.append(line.interpolate(.53 if forward else -.53))
 insist(any(p.covers(sh.MultiPoint(targets))for p in sh.get_parts(clear)),'furniture blocks shared access')
 out[1110]=dict(triangles=int(hit.sum()),lengthM=round(float(length),5),widthM=round(float(np.ptp(b)),4),
   reliefM=[round(float(h.min()),5),round(float(h.max()),5)])
 first=int(np.flatnonzero(remove)[0])
 insist(remove[first:].all()and first>0 and tag[first-1]==-32,'garden must follow shared path')
 authored=np.stack([p[~remove],material[~remove]]).astype('<f4').tobytes()
 out['triangles']=int(remove.sum())
 return out,authored

def run(args):
 ref,site,wall,parts,public=survey(args.source)
 old,new,result=scoped(args.before,args.after,args.baseline)
 insist(old[1]==new[1],'half-metre ground field or land cover changed')
 insist(len(old[2])==4717*72,'unexpected old triangle count')
 result['baselineOnly']=args.baseline
 result['preservedFaces']=len(old[2])//72
 result['contact']=metadata(old[0],new[0],ref,site,wall,parts,public,args.baseline)
 if not args.baseline:
  result['walkField']=walk_delta(args.before,args.after,args.source)
  result['storefronts']=storefronts(args.before,args.after)
  body=extension(old[2],new[2])
  result['garden'],body=garden(body,new[0],len(old[0][1]),args.source,parts,args.after)
  result['commonWalk']=check_approach(body,args.source,parts,public,args.after)
  result['farGarden'],far=garden(farbody(args.after),new[0],len(old[0][1]),args.source,parts,args.after,far=True)
  def traces(data):
   mesh=np.frombuffer(data,dtype='<f4').reshape(2,-1,3,3)
   return mesh[:,np.isin(mesh[1,:,0,0],[-19,-32])]
  insist(np.array_equal(traces(body),traces(far)),'near and distant walkway surfaces diverge')
  for level,data in [('near',body),('far',far)]:
   result[level]=geometry(data,ref,parts,wall,public,level=='near')
  result['near']['triangles']+=result['garden']['triangles']
  result['far']['triangles']+=result['farGarden']['triangles']
  insist(result['far']['triangles']<result['near']['triangles'],'far geometry was not simplified')
 return result

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--before',type=Path,default=BASE)
 parser.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 parser.add_argument('--source',type=Path,default=Path('src/court'))
 parser.add_argument('--report',type=Path)
 parser.add_argument('--baseline',action='store_true',help='Require the unmodified Village Park inputs')
 args=parser.parse_args()
 report=run(args)
 if args.report:args.report.write_text(json.dumps(report,indent=2)+'\n')
 print('Village Park baseline only'if args.baseline else 'Native 3531 replacement',json.dumps(report))
