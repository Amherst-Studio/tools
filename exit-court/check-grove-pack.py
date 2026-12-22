"""Compare Grove's native packed geometry with Court Drive. Run at the repository root.
Read-only. Python 3.11+, NumPy, Shapely 2 and the project's Node version are required.
"""
from pathlib import Path
import argparse, hashlib, json, struct, subprocess, zlib
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Assertions are required')
before=Path('.source-versions/court-drive-release-01/Unity/Assets')
data=Path('StreamingAssets/Amherst')
world=data/'world.bin'
index=data/'index.bin'
roof=Path('Resources/GroveRoof.bytes')
roofmeta=Path('Resources/GroveRoof.bytes.meta')
stores=Path('Resources/Storefronts.bytes')
credit=Path('StreamingAssets/Credits.txt')
house,walk='0,-3','1,-3'
frozen={house:'d6f6a359d461b7df433ec33a1845400cb2e0a6f25083a51eeefae89d826d0929',
        walk:'6469e79f876426d382789d5e60984d7d8fa7694892bfb6b8d60f1188fb114f9f'}
src=Path('scripts/exit-court/3515')
record=json.loads((src/'packet.json').read_bytes())
def digest(path):
 with path.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
def files(root):
 return {p.relative_to(root)for d in ('Resources','StreamingAssets')for p in (root/d).rglob('*')if p.is_file()}
margins=Path('Resources/CurbMargins.bytes')
walkfield=data/'walks.bin'
def layers(blob,kind):
 # Check the complete key/offset table and compare raw page bytes. Adding
 # 0,-3 may advance nearby offsets but must never alter neighbouring data.
 rows={}
 if kind==walkfield:
  header,count=struct.unpack_from('<4sI',blob)
  assert header==b'WKS1'
  at=8+12*count
  for i in range(count):
   x,z,b,n=struct.unpack_from('<hhII',blob,8+i*12)
   assert b==at and n>0 and (x,z)not in rows
   rows[x,z]=blob[at:at+n]
   at+=n
 else:
  assert blob[:4]==b'VGE1'
  at=4
  while at<len(blob):
   x,z,n=struct.unpack_from('<hhI',blob,at)
   at+=8
   assert n>0 and (x,z)not in rows
   rows[x,z]=blob[at:at+n]
   at+=n
 assert at==len(blob)
 return rows
def lawn(after):
 # Only the upper G bits hold this verge. Pin both affected pages to the
 # survey trial and require identical old R, G occupancy, B and A channels.
 south=(0,-3);east=(1,-3)
 assert digest(before/margins)=='034a3a851d3fbcb3a1a1862ac8b076d9ca2afb19afae40972ece9cafb67fc85b'
 assert digest(before/walkfield)=='597c9b676144e94ffb7e8ab06e7f903ef5aceaf04af0b73d80ea6e969bee556a'
 sha={margins:['13cf9555a2d0bfa83d3c4f4caa360d97f5dd4a8ee9814dc7b26fb8d2e8aa5760',
               'b20d56405b25be00663374a5787261a12ad3a35297795c245c98beffac626a8e'],
      walkfield:['fa57e27b52cdd90e0580b317528b5806495c68da4a2089b077804fa4a1dec46f',
                 '242a84f71598428cb8018ac684682fc0688f60ed90912e532d2e12f1d53fd263']}
 for kind in (margins,walkfield):
  old=layers((before/kind).read_bytes(),kind)
  new=layers((after/kind).read_bytes(),kind)
  assert south not in old and east in old and [k for k in new if k!=south]==list(old)
  for k,block in old.items():
   if k!=east:assert new[k]==block,('unrelated walk or verge delta',k)
  for i,k in enumerate((south,east)):
   assert hashlib.sha256(new[k]).hexdigest()==sha[kind][i],('unreviewed lawn',kind,k)
 counts=[]
 for k in (south,east):
  blank=bytes(290*290*4)
  a=np.frombuffer(zlib.decompress(old[k],-15)if k in old else blank,'u1').reshape(290,290,4)
  b=np.frombuffer(zlib.decompress(new[k],-15),'u1').reshape(290,290,4)
  assert not ((a^b)&[255,1,255,255]).any()
  counts.append(int((a[:,:,1]!=b[:,:,1]).sum()))
 assert counts==[231,1027]
 return counts
def scope(after):
 a,b=files(before),files(after)
 assert not a-b and b-a in ({roof},{roof,roofmeta}),('inventory',a-b,b-a)
 # Six 16 x 16 JPEG blocks at the retired lawn were refreshed
 # from the signed player's two native pages. All other coefficients
 # were verified against the pinned source by ground-refresh.mjs.
 streets=Path('Resources/DistantStreets.jpg')
 assert digest(before/streets)=='fa9f61b1ef62d39da999337d5c384944410c65b3945078b17995a607a97c7b05'
 assert digest(after/streets)=='28ad3cd172a8a7c8f82dcf368583616068b6183a64edad04f2aec1aaafb2b552'
 preserve=a-{index,world,credit,stores,margins,walkfield,streets}
 for path in sorted(preserve):
  assert digest(before/path)==digest(after/path),('changed protected file',path)
 assert digest(before/index)=='1b7b74203aefdbfb73ba8017a36d5c613ba5b524f29bcb58e4ee5f6950016d7c'
 assert digest(before/credit)=='976d0b79c0bed0304902d13337709ec438d77f02bbcd88ae7f90a6479021186d'
 assert digest(after/credit)=='a25bc08dd9819ecb6d9b8527cbdd73de359dfbb591cf70482ebe1d2ca14d0e10'
 assert digest(before/stores)=='497810afda94fc99066b6f08b2bdd229cded7e6d699c4704b64b2521589de2a6'
 old=(before/stores).read_bytes()
 magic,n=struct.unpack_from('<4sI',old)
 assert magic==b'SFP1'
 offset=len(old)-n*32
 placements=np.frombuffer(old,dtype='<f4',offset=offset).reshape(n,8)
 target=np.flatnonzero((np.rint(placements[:,[1,3]]*10)==[1418,-4065]).all(1))
 assert target.tolist()==[7] and placements[7,0]==41
 assert np.array_equal(placements[7],np.float32(record['alignment']['instance']))
 i=offset+32*7
 assert (after/stores).read_bytes()==magic+struct.pack('<I',n-1)+old[8:i]+old[i+32:],'Unexpected storefront removal'
 sky=np.fromfile(after/'Resources/Skyline.bytes',dtype='<f4').reshape(-1,8)
 hits=np.flatnonzero((np.rint(sky[:,[0,2]]*10)==[1418,-4065]).all(1))
 assert hits.tolist()==[22205]
 return dict(protectedFiles=len(preserve),vergeChanges=lawn(after),credit='Grove only',retainedShops=n-1,removedShop=7,skylineFallback=22205)
def decode(raw):
 end=4+int.from_bytes(raw[:4],'little')
 at=end+288*288*4
 assert end>=4 and at<=len(raw)and(len(raw)-at)%72==0
 return raw[4:end],raw[end:at],raw[at:]
def read_page(buf,n):
 z=zlib.decompressobj()
 raw=z.decompress(buf)+z.flush()
 assert len(raw)==n and z.eof and not z.unused_data
 return raw
def pages(after):
 idx,now=[json.loads((d/index).read_bytes())for d in (before,after)]
 assert list(idx)==list(now)and len(idx)==32700
 changed={}
 with (before/world).open('rb')as f,(after/world).open('rb')as g:
  for k,(start,n,size)in idx.items():
   off,m,num=now[k]
   assert (f.tell(),g.tell())==(start,off)and min(m,n,num,size)>0,k
   u,v=f.read(n),g.read(m)
   assert len(u)==n and len(v)==m
   if k not in frozen:
    assert (size,u)==(num,v),('non-target cell',k)
    continue
   old=read_page(u,size)
   assert hashlib.sha256(old).hexdigest()==frozen[k],('unexpected Court Drive baseline',k)
   a,b,c=decode(old)
   A,B,C=decode(read_page(v,num))
   x,y=len(c)//2,len(C)//2
   assert b==B and y>x and C[:x]+C[y:y+x]==c,(k,'changed pixels or original position/UV prefix')
   assert len(c)//72==(0 if k==house else 11930)
   if k==walk:assert a==A,'changed road, plant, parking or sign metadata'
   changed[k]=(a,A,C[x:y]+C[y+x:],c)
  assert not f.read(1) and not g.read(1)
 return changed
def generated(meta):
 # Independent assembly. Do not invoke the installer, which writes resources.
 js="""import assert from 'node:assert/strict'
 import {readFileSync}from'node:fs'
 import {Model}from'./src/models.js'
 import {shell}from'./scripts/exit-court/3515/shell.mjs'
 import {openings}from'./scripts/exit-court/3515/openings.mjs'
 import {site3515,siteSolids3515}from'./scripts/exit-court/3515/site.mjs'
 import {walk1703}from'./scripts/next-court/walk-1703.mjs'
 import r from './scripts/exit-court/3515/packet.json' with {type:'json'}
 const meta=JSON.parse(readFileSync(0))
 const a=r.alignment
 assert.deepEqual(meta[0][0],a.instance)
 assert.deepEqual(meta[1][0],a.collider)
 meta[0].shift()
 meta[1][0]=a.proposedCollider
 meta[1].push(...siteSolids3515(r))
 assert.deepEqual(meta.map(q=>q.length),[2,39,0,2])
 const bytes=m=>Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer)
 const blocks=[Buffer.from(JSON.stringify(meta))]
 for(const detail of [true,false]){
  const m=new Model(),p=new Model()
  shell(m,r,detail); openings(m.frame(),r,detail); site3515(m.frame(),r,detail,p); walk1703(p.frame())
  blocks.push(bytes(m),bytes(p))
 }
 const sizes=Buffer.from(Uint32Array.from(blocks.map(b=>b.length)).buffer)
 process.stdout.write(Buffer.concat([sizes,...blocks]))"""
 out=subprocess.check_output(['node','--input-type=module','-e',js],input=meta)
 sizes=struct.unpack_from('<5I',out)
 assert sizes[1:3]==(72*19840,72*81)and sizes[3]%72==0 and sizes[3]>0 and sizes[4]==72*81,('generator changed',sizes)
 at=20;parts=[]
 for n in sizes:
  parts.append(out[at:at+n]);at+=n
 assert len(out)==at
 return parts
def mesh(b):
 assert b and len(b)%72==0
 m=np.frombuffer(b,'<f4').reshape(2,-1,3,3).astype(float)
 assert np.isfinite(m).all()
 p=m[0]
 normals=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
 assert np.linalg.norm(normals,axis=1).min()>1e-6,'collapsed triangle'
 return m
def only(m,tag):return m[:,m[1,:,0,0]==tag]
def project(p):return sh.union_all(sh.polygons(p[:,:,[0,2]]))
def solid(row):
 x,z,w,d,t,outline=row
 c,s=np.cos(t),np.sin(t)
 box=sh.Polygon(np.array([[-w,-d],[w,-d],[w,d],[-w,d]])*.5@np.array([[c,s],[-s,c]])+[x,z])
 if not outline:return box
 wall=sh.Polygon(np.asarray(outline,dtype='<f4').reshape(-1,2))
 assert wall.is_valid and box.covers(wall) and box.boundary.distance(wall)>.0019
 return wall
def geometry(cells,far):
 # Decode actual packed surfaces. Labels and dimensions below come from the
 # Town survey, independently of the model builder and its triangle order.
 near=mesh(cells[house][2]);path=mesh(cells[walk][2])
 old=np.frombuffer(cells[walk][3],'<f4').reshape(2,-1,3,3)
 _,boxes,_,_=json.loads(cells[house][1])
 wall=solid(boxes[0])
 observed=sh.Polygon(record['worldRing'])
 assert wall.symmetric_difference(observed).area<.0005
 guards=sh.union_all([solid(row)for row in boxes[3:]])
 contacts=wall.union(guards)
 assert len(boxes)==39 and all(not b[5]for b in boxes[3:])
 eastern=wall.intersection(sh.box(144,-432,288,-288))
 assert abs(eastern.area-28.61806)<.001
 for tag,count in [(-8,116),(-10,216),(-19,56)]:
  a,b=only(near,tag),only(far,tag)
  assert len(a[0])==count and np.array_equal(a,b),('near/far mismatch',tag)
  assert (a[1,:,:,0]==tag).all()
 pane=only(near,-8)[1]
 keys=np.floor(pane[:,:,1]).astype(int)
 ids,counts=np.unique(keys[:,0],return_counts=True)
 assert (keys==keys[:,0,None]).all()and(counts==2).all()
 assert set(ids)=={256+(i*53+89)%251 for i in range(60,118)},'lost or reused East Court pane'
 p=only(near,-10)[0]
 area=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,1]/2
 u=project(p)
 assert area.min()>0 and u.geom_type=='Polygon'and not u.interiors
 assert abs(u.area-area.sum())<1e-6 and u.symmetric_difference(observed).area<.004
 assert abs(u.intersection(sh.box(144,-432,288,-288)).area-eastern.area)<.002
 assert (path[0,:,:,0]>144).all()and abs(path[0,:,:,0].max()-151.03598)<.00002
 connector=only(path,-32)[0];apron=only(path,-19)[0]
 assert len(connector)==49 and len(apron)==20
 link=project(connector)
 walkSpec=json.loads(Path('scripts/next-court/walk-1703.json').read_bytes())
 assert link.symmetric_difference(sh.Polygon(walkSpec['exterior'])).area<.0001
 concrete=project(np.concatenate([only(near,-19)[0],apron]))
 decks=project(only(near,-30)[0])
 prior=project(old[0,np.isin(old[1,:,0,0],[-19,-32])])
 assert link.boundary.intersection(prior.boundary).length>1.709
 assert project(apron).boundary.intersection(prior.boundary).length>1.298
 assert link.union(project(apron)).intersection(prior).area<1e-6
 assert {a['id']for a in record['attached']}=={3835,3833,3831,3828,3824,3820,1714,1709,1703,3321,3322,3255}
 for a in record['attached']:
  if a['layer']=='SWALK_CL':
   assert contacts.intersection(sh.LineString(a['xy'])).length<.001,('entry blocked',a['id'])
  else:
   outline=sh.Polygon(a['xy'])
   cover=decks if a['layer']=='STRUCTURES'else concrete
   assert wall.intersection(outline).area<.0004 and outline.difference(cover).area<.0001,('deck or walk',a['id'])
 return dict(paneKeys=len(ids),roofTopFaces=len(p),roofAreaM2=round(u.area,6),eastOfSeamM2=round(eastern.area,6),
             decks=6,privateWalks=3,entranceLines=3,walkExtensionM2=round(link.area,6))
def verify(after):
 result=scope(after)
 cells=pages(after)
 previous,current,near,_=cells[house]
 path=cells[walk][2]
 meta,body,private,distant,other=generated(previous)
 assert current==meta,'unexpected metadata change in 0,-3'
 assert near==body and path==private and private==other,'incorrect detailed geometry or footpath'
 header=struct.pack('<iffiii',1,141.8,-406.5,0,-3,len(distant))
 frame=struct.pack('<iii',1,-3,len(path))
 assert (after/roof).read_bytes()==header+distant+frame+path,'invalid address, mesh owners or far geometry'
 far=(after/roof).read_bytes()
 result.update(geometry(cells,mesh(far[24:24+len(distant)])))
 result.update(unchangedCells=32698,changedCells=sorted(cells),preservedFaces=11930,
               newTriangles=dict(near=len(near)//72,far=len(distant)//72,path=len(path)//72),guards=36,
               unchangedRGBA=288*288*2)
 return result
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 print(json.dumps(verify(cli.parse_args().after),indent=2))
