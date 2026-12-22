"""Compare the installed Unity binary files against one frozen Homeward snapshot."""
from packed import *
import argparse,subprocess
from grade import gradeAudit, Heights
parser=argparse.ArgumentParser()
parser.add_argument('--before',type=Path,default=Path('.source-versions/homeward-release-01/Unity/Assets'))
parser.add_argument('--after',type=Path,default=Path('Unity/Assets'))
parser.add_argument('--report',type=Path)
parser.add_argument('--strict-baseline',action='store_true')
args=parser.parse_args()
old=Pack(args.before);new=Pack(args.after)
def keytext(k):return ','.join(map(str,k))
def inventory(root):
 out={}
 for sub in ['Resources','StreamingAssets/Amherst']:
  for f in (root/sub).iterdir():
   if not f.is_file()or f.suffix=='.meta':continue
   with f.open('rb')as inp:out[f.relative_to(root).as_posix()]=hashlib.file_digest(inp,'sha256').hexdigest()
 return out
frozen=inventory(old.root);active=inventory(new.root)
identical=sorted(p for p in frozen if frozen[p]==active.get(p))
changed=sorted((set(frozen)|set(active))-set(identical))
fail=[]
def require(ok,msg):
 if not ok:fail.append(msg)
out=dict(snapshot=str(args.before),tested=str(args.after),unchangedFiles=len(identical),changedFiles=changed,
 frozenManifest=sha(json.dumps(frozen,sort_keys=True).encode()),changes={})
def extent(x,z):
 if np.size(x)==0:return None
 u,t=local(np.array(x),np.array(z))
 return [round(float(q),4)for q in (np.min(u),np.min(t),np.max(u),np.max(t))]
def fits(box,region=(-15,-53,24,52)):
 return box is None or all(box[i]>=region[i]if i<2 else box[i]<=region[i]for i in range(4))
ref=readjson(Path('src/entrance-574.json'))
parking=Polygon(ref['parkingStrip']);yellow=Polygon(ref['yellowStrip'])
branch=Polygon(ref['southWalk'])
def inSite(x,z):
 u,t=local(x,z)
 return np.all(((u>=-15)&(u<=24)&(t>=-53)&(t<=52))|((x>=-40)&(x<=135)&(np.abs(z+528.4-(x+46.5)*18.1/161.6)<11)))
def within(poly,x,z,r):
 return np.all(sh.intersects_xy(poly.buffer(r),x,z))
def diffrows(rows,x):
 count=Counter(json.dumps(q)for q in rows)-Counter(json.dumps(q)for q in x)
 return list(map(json.loads,count.elements()))
def delta(first,second):
 return dict(removed=diffrows(first,second),added=diffrows(second,first))
def worlds(a,b):
 assert set(a.index)==set(b.index)
 cells={}
 with (a.world/'world.bin').open('rb')as left,(b.world/'world.bin').open('rb')as right:
  for key in a.index:
   def read(f,index):
    pos,n,size=index[key];f.seek(pos);data=f.read(n);assert len(data)==n;return data
   d,e=read(left,a.index),read(right,b.index)
   if d==e:continue
   m,x,g=unpack(d);n,y,h=unpack(e)
   if m==n and np.array_equal(x,y) and g==h:continue
   require(key in [keytext(k)for k in KEYS],'unexpected changed world cell '+key)
   report=cells[key]={}
   if m!=n:
    report['metadata']={str(i):delta(l,r) if isinstance(l,list)and isinstance(r,list)else[l,r]for i,(l,r) in enumerate(zip(m,n))if l!=r}
    require(len(m)==len(n),'metadata schema '+key)
    if m[1]!=n[1]:fail.append('collision boxes changed '+key)
    if m[2:]!=n[2:]:fail.append('labels or extra geometry changed '+key)
    if m[0]!=n[0]:
     for side,rows in report['metadata']['0'].items():
      for row in rows:
       require(side=='added' and 44<=row[0]<=49 and key=='0,-4' and parking.covers(Point(row[1],row[3])),'unexpected placement '+str(row))
   if not np.array_equal(x,y):
    iz,ix=np.where(np.any(x!=y,axis=2))
    i,j=map(int,key.split(','))
    box=extent(i*144+(ix+.5)/2,j*144+(iz+.5)/2)
    values=Counter(str(v) for v in y[iz,ix,:3].tolist())
    report['field']=dict(texels=len(ix),bounds=box,alpha=int(np.sum(x[:,:,3]!=y[:,:,3])),rgb=values)
    require(inSite(i*144+(ix+.5)/2,j*144+(iz+.5)/2),'out of range ground paint '+key)
    require(np.array_equal(x[:,:,3],y[:,:,3]),'surface class alpha '+key)
    require(set(values)<={'[86, 86, 101]','[142, 156, 69]','[145, 155, 67]'},'other ground change '+key)
    was=x[iz,ix,:3];now=y[iz,ix,:3];replaced=now[:,0]>=142
    beige=(was[:,0]>146)&(was[:,0]<=205)&(was[:,1]>=128)&(was[:,1]<=181)&(was[:,2]>=73)&(was[:,2]<=141)
    east=i*144+(ix+.5)/2;south=j*144+(iz+.5)/2
    lip=(east>=-44.5)&(south>=-524)&(south< -522.5)
    edge=(was[:,1]<155)&(was[:,2]>=70)&((east>=-38.5)|lip)
    require(not np.any(replaced&~beige&~edge),'non-path ground erased '+key)
   if g!=h:
    def tris(data):
     mesh=np.frombuffer(data,dtype='<f4').reshape(2,-1,9).transpose(1,0,2).copy()
     return Counter(map(bytes,mesh.reshape(-1,18).view('V72').ravel()))
    gg,hh=tris(g),tris(h);report['geometry']={}
    for name,deltaSet in [('removed',gg-hh),('added',hh-gg)]:
     if not deltaSet:continue
     t=np.frombuffer(b''.join(deltaSet.elements()),dtype='<f4').reshape(-1,2,3,3)
     p=t[:,0];tags=t[:,1,0,0];bounds=extent(p[:,:,0],p[:,:,2])
     slots=Counter(str(int(m)) if m<0 else 'rgb'for m in tags)
     require(inSite(p[:,:,0],p[:,:,2]),'external triangle '+key)
     require(set(slots)<={'rgb','-6','-7','-14','-32'},'house or driveway geometry '+key)
     report['geometry'][name]=dict(faces=len(t),bounds=bounds,slots=slots)
 return dict(total=len(a.index),cells=cells)
out['world']=worlds(old,new)
def paintDelta(first,second):
 assert set(first.paint)==set(second.paint)
 cells={}
 def split(data):return Counter(data[i:i+13]for i in range(0,len(data),13))
 A=(first.world/'paint.bin').read_bytes();B=(second.world/'paint.bin').read_bytes()
 for k,(offset,length) in first.paint.items():
  start,n=second.paint[k]
  a,b=A[offset:offset+length],B[start:start+n]
  if a==b:continue
  require(k in KEYS,'paint outside site '+str(k))
  aa,bb=split(a),split(b);item=cells[keytext(k)]={}
  for side,change in [('removed',aa-bb),('added',bb-aa)]:
   if not change:continue
   kind,xyz=triples(b''.join(change.elements()),k);r={}
   for t in set(kind):
    p=xyz[kind==t];bounds=extent(p[:,:,0],p[:,:,1])
    r[str(t)]=dict(count=len(p),bounds=bounds)
    if k==(0,-4):
     require(side=='added'and t in (0,1)and within(parking if t==0 else yellow,p[:,:,0],p[:,:,1],.25),'outside recorded lines at 497')
    else:require(t!=1 and fits(bounds,(-12,-55,18,53)),'paint extends outside approach '+str((k,t,bounds)))
   item[side]=r
 return dict(indexed=len(first.paint),cells=cells)
out['paint']=paintDelta(old,new)
changes=out['changes']
require(set(old.rules)==set(new.rules),'RoadRules schema')
for k in old.rules:
 if k=='index' or old.rules[k]==new.rules[k]:continue
 if k=='stats':
  stat={t:[v,new.rules[k].get(t)]for t,v in old.rules[k].items()if v!=new.rules[k].get(t)}
  changes[k]=stat;require(set(stat)=={'triangles'},'road stats changed')
 else:
  changes[k]=delta(old.rules[k],new.rules[k])if isinstance(old.rules[k],list)else 'changed'
  if k=='signs':
   a,b=changes[k]['removed'],changes[k]['added']
   require(len(a)==len(b)==1 and a[0][2:]==b[0][2:]and a[0][6:]==['497 East Pleasant Street','East Pleasant Street']and
    a[0][:2]==[-49.65,-522.4821]and b[0][:2]==[-50.0286,-518.2839],'unexpected change of street sign')
  else:fail.append('RoadRules '+k+' changed')
assert len(old.transit)==len(new.transit)
changes['busPosts']=[]
for u,v in zip(old.transit,new.transit):
 if u==v:continue
 changes['busPosts'].append([u,v])
 require(v['id'] in [13,14]and v['roof']==u['roof']==0 and fits(extent([v['x']],[v['z']])),'unrelated transit change '+str(v['id']))
# CurbMargins is R/G run-length data. In walks.bin those channels are
# paired with the independent public footpath fields and a one-pixel seam.
def tiles(path):
 buf=path.read_bytes();n=0;rows={}
 if path.name=='walks.bin':
  assert buf[:4]==b'WKS1'
  n=struct.unpack_from('<I',buf,4)[0]
  for j in range(n):
   a,b,start,size=struct.unpack_from('<hhII',buf,8+12*j)
   rows[(a,b)]=buf[start:start+size]
 else:
  assert buf[:4]==b'VGE1'
  k=4
  while k<len(buf):
   a,b,size=struct.unpack_from('<hhI',buf,k)
   rows[(a,b)]=buf[k+8:k+8+size];k+=size+8
  assert k==len(buf)
 return rows
def decodeWalk(data,margin):
 if not margin:
  if not data:return np.zeros((290,290,4),dtype='u1')
  return np.frombuffer(zlib.decompress(data,-15),dtype='u1').reshape(290,290,4)
 out=np.zeros((290*290,2),dtype='u1')
 k=0
 while k<len(data):
  start,size=struct.unpack_from('<IH',data,k);k+=6
  out[start:start+size]=np.frombuffer(data,dtype='u1',count=size*2,offset=k).reshape(-1,2)
  k+=size*2
 assert k==len(data)
 return out.reshape(290,290,2)
def walkChange(relative):
 a,b=tiles(args.before/relative),tiles(args.after/relative)
 margin=Path(relative).name=='CurbMargins.bytes'
 detail={}
 for tile in sorted(set(a)|set(b)):
  if a.get(tile)==b.get(tile):continue
  x,z=tile
  left=decodeWalk(a.get(tile,b''),margin);right=decodeWalk(b.get(tile,b''),margin)
  j,i=np.where(np.any(left!=right,axis=2))
  if not len(i):continue
  rect=extent(x*144+(i-.5)/2,z*144+(j-.5)/2)
  detail[keytext(tile)]=dict(pixelCount=len(i),changedChannels=(left!=right).sum((0,1)).tolist(),bounds=rect,
   walkBitsSet=int(np.sum((left[:,:,1]&1)<(right[:,:,1]&1))),walkBitsCleared=int(np.sum((left[:,:,1]&1)>(right[:,:,1]&1))))
  require(tile in KEYS and inSite(x*144+(i-.5)/2,z*144+(j-.5)/2),'walk changes outside surveyed block '+keytext(tile))
  if not margin:
   require(np.array_equal(left[:,:,3],right[:,:,3]),'unrelated footpath channel change '+keytext(tile))
   iz,ix=np.where(left[:,:,2]!=right[:,:,2])
   if len(ix):
    dist=sh.distance(sh.points(x*144+(ix-.5)/2,z*144+(iz-.5)/2),branch)
    detail[keytext(tile)]['maxFromWalk']=round(float(dist.max()),4)
    require(dist.max()<=4.5,'walk B outside 497 '+keytext(tile))
 return detail
for path in changed:
 name=Path(path).name
 if name in ('world.bin','index.bin','paint.bin','Transit.bytes','RoadRules.json'):continue
 if name in ('walks.bin','CurbMargins.bytes'):
  changes[name]=walkChange(path)
 elif name=='surface.bin':
  from repairs import auditRepairs
  changes[name]=auditRepairs(old,new)
 elif name=='Shoulders.bytes':
  a=(args.before/path).read_bytes();b=(args.after/path).read_bytes()
  size=4+290*290*2
  assert len(a)%size==len(b)%size==0
  require(b.startswith(a)and len(b)==len(a)+3*size,'original shoulders changed')
  oldKeys={struct.unpack_from('<hh',a,n)for n in range(0,len(a),size)}
  extra={}
  for n in range(len(a),len(b),size):
   tile=struct.unpack_from('<hh',b,n)
   require(tile in KEYS and tile not in oldKeys,'unexpected shoulder '+keytext(tile))
   d=np.frombuffer(b,dtype='u1',offset=n+4,count=size-4).reshape(290,290,2)
   j,i=np.where((d[:,:,0]!=255)|(d[:,:,1]!=0))
   extra[keytext(tile)]=dict(texels=len(i),nonzero=int(np.count_nonzero(d[:,:,1])))
   require(len(i)and inSite(tile[0]*144+(i-.5)*.5,tile[1]*144+(j-.5)*.5),'offsite shoulder '+keytext(tile))
  require(len(extra)==3,'new shoulder count')
  changes[name]=dict(oldPages=len(oldKeys),added=extra)
 elif name=='TransitCards.png':
  # Use the same PNG library as the game, comparing decoded pixel grids.
  code='''import {loadImage,createCanvas} from '@napi-rs/canvas'
  async function pixels(p){const c=createCanvas(2048,2048).getContext('2d'),i=await loadImage(p)
   if(i.width!==2048||i.height!==2048)throw Error('atlas size')
   c.drawImage(i,0,0);return new Uint32Array(c.getImageData(0,0,2048,2048).data.buffer)}
  const a=await pixels(process.argv[1]),b=await pixels(process.argv[2]),n={}
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]){const k=(i%2048>>7)+16*(i>>19);n[k]=(n[k]||0)+1}
  console.log(JSON.stringify(n))'''
  changes[name]=json.loads(subprocess.check_output(['node','--input-type=module','-e',code,args.before/path,args.after/path]))
  require(set(changes[name])=={'13','14'},'unrelated bus card change')
 elif name=='overpasses.bin':
  data0=readjson(old.world/name);data1=readjson(new.world/name)
  unwrap=lambda v:dict(zip(v[::2],v[1::2]))
  a,b=[unwrap(k.pop('vertices'))for k in (data0,data1)]
  require(data0==data1,'non-vertex bridge metadata')
  updates=[]
  for key in sorted(a.keys()|b.keys()):
   if a.get(key)==b.get(key):continue
   x,z=key%11000*3-10800,key//11000*3-9300
   updates.append([x,z,a.get(key),b.get(key)])
   require(fits(extent([x],[z])),'out of range vertical profile '+str((x,z)))
  changes['gradeVertices']=updates
  grade=changes['gradeAudit']=gradeAudit(Heights(args.before),Heights(args.after))
  require(not grade['unmatched'],'unapproved grade change')
  require(not any(q['maxDeltaMM']for row in grade['approachWidths'].values()for q in row.values()),'driving corridor changed grade')
 else:fail.append('unclassified file '+path)
if args.strict_baseline:require(not changed,'baseline files differ')
else:
 require({'Shoulders.bytes','gradeAudit','surface.bin'}<=changes.keys(),'missing shoulder, grade or repair change')
 require([v['id']for u,v in changes['busPosts']]==[13,14],'two bus posts expected')
 require(len(out['world']['cells'])==len(out['paint']['cells'])==3,'unexpected world or paint changes')
out['problems']=fail
if args.report:args.report.write_text(json.dumps(out,indent=2)+'\n')
print('Resource and terrain files identical',len(identical),'changed',changed)
print('World cells',out['world']['total'],'changed',list(out['world']['cells']))
print('Paint cells',out['paint']['indexed'],'changed',list(out['paint']['cells']))
print('Grade vertices',len(changes.get('gradeVertices',[])),'bus posts',len(changes['busPosts']),'issues',len(fail),fail[:8])
if fail:raise SystemExit(1)
