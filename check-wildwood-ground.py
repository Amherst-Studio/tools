"""Independent Wildwood 999/7386 terrain scope check, read-only at project root.
--dry-run tests a proposed field against the prior source pack. Without it, test
the actual CurbMargins, walks, ground classification and compositor too.
"""
import argparse,hashlib,json,struct,subprocess,zlib
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Enable assertions')
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--dry-run',action='store_true')
cli.add_argument('--module',type=Path,default=Path('scripts/wildwood-ground.mjs'))
cli.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
cli.add_argument('--outer',type=Path,default=Path('src/wildwood-outer.json'))
cli.add_argument('--paint',type=Path,help='Optional raw Float32 XYZ triangles for independent stripe probes.')
args=cli.parse_args()
before=Path('.source-versions/court-drive-release-01/Unity/Assets')
live=Path('.source-versions/wildwood-release-02/Unity/Assets')
target=args.assets
data=Path('StreamingAssets/Amherst')
margins=Path('Resources/CurbMargins.bytes')
field=data/'walks.bin'
keys=[(0,1),(1,1)]
def sha(b):return hashlib.sha256(b).hexdigest()
def load(root,path):
 blob=(root/path).read_bytes()
 pages={}
 if path==field:
  magic,n=struct.unpack_from('<4sI',blob);assert magic==b'WKS1'
  pos=8+12*n
  for i in range(n):
   x,z,at,size=struct.unpack_from('<hhII',blob,8+i*12)
   assert at==pos and size>0 and (x,z)not in pages
   pages[x,z]=blob[at:at+size]
   pos+=size
 else:
  assert blob[:4]==b'VGE1'
  pos=4
  while pos<len(blob):
   x,z,size=struct.unpack_from('<hhI',blob,pos)
   assert (x,z)not in pages and size>0
   pos+=8
   pages[x,z]=blob[pos:pos+size]
   pos+=size
 assert pos==len(blob)
 return pages
def unpack(page,path):
 if path==field:
  raw=zlib.decompress(page,-15)
  return np.frombuffer(raw,'u1').copy().reshape(290,290,4)
 pos=end=0
 raw=bytearray(290*290*2)
 while pos<len(page):
  i,n=struct.unpack_from('<IH',page,pos);pos+=6
  assert i>=end and n>0 and i+n<=290*290
  raw[2*i:2*(i+n)]=page[pos:pos+2*n]
  end=i+n;pos+=2*n
 assert pos==len(page)
 return np.frombuffer(raw,'u1').reshape(290,290,2)
def rgba(root,k):
 table=json.loads((root/data/'index.bin').read_bytes())
 i,n,size=table[','.join(map(str,k))]
 with (root/data/'world.bin').open('rb')as f:
  f.seek(i);raw=zlib.decompress(f.read(n))
 h=4+int.from_bytes(raw[:4],'little')
 assert len(raw)==size
 return np.frombuffer(raw,'u1',288*288*4,h).reshape(288,288,4)
src=Path('src/wildwood-parking.json').read_bytes()
assert sha(src)=='952ae72e73c3c8384e2601c38a9cd1d07d91e950e56b78f127610751341068bd'
packet=json.loads(src)
assert sha(args.outer.read_bytes())=='442891a0997a183c05c9a5e58f11c48fdc309c81cdf29b31eed2e4e39518d13a'
js="""import {pathToFileURL}from'node:url';import {readFileSync}from'node:fs'
import {schoolFrame}from'./scripts/school-sites.mjs'
const {wildwoodGround}=await import(pathToFileURL(process.argv[1])),rows=[]
wildwoodGround(JSON.parse(readFileSync(0)),schoolFrame('wild'),(i,j,r,g,b)=>{
 if(r||g<=0||g>254||g%2)throw Error('invalid stamp')
 rows.push([i,j,g|Number(b)])
},JSON.parse(readFileSync(process.argv[2])))
process.stdout.write(JSON.stringify(rows))"""
raw=subprocess.check_output(['node','--input-type=module','-e',js,str(args.module),str(args.outer)],input=src)
assert sha(raw)=='7628a52348a49ad509ca1107efe38179118d4f3a6a59134fd133a908351c0112','unreviewed mask'
rows=np.asarray(json.loads(raw));assert len(rows)==len(np.unique(rows[:,:2],axis=0))==7526
# First 3,726 samples retain the island-only dry run exactly. Additional
# verge samples must not change grass occupancy, traction or historic data.
assert sha(json.dumps(rows[:3726].tolist(),separators=(',',':')).encode())=='9a01ee5d8632bb41b3d354307079c2f1d65d84833513eabcca5f80f31c7e68be'
assert sha(json.dumps(rows[:5013].tolist(),separators=(',',':')).encode())=='03c66bb2c1cf5e9139ac8995a23281a3517ef0cabb5e3a8632df82f5ee2fe3d0'
assert (rows[3726:5013,2]==4).all()
assert not (rows[5013:,2]&1).any()
lane=np.zeros((288,288),bool)
for i,j,n in [(158,536,11),(159,531,26),(160,541,17)]:lane[j-288:j-288+n,i]=True
assert lane.sum()==54
F=np.zeros((578,578),'u1')
F[rows[:,1]+1,rows[:,0]+1]=rows[:,2]
# Entire 3-by-3 neighbourhood is in the registered asphalt, including
# both bilinear filter taps and the compositor's 67 mm coordinate noise.
for j,i in np.argwhere(lane):
 assert (F[j+288:j+291,i:i+3]==4).all()
assert not F[:289].any()and not F[575:].any()
# Bicycle pad and SWALK 7330. Extract just the two horizontal materials
# used by protectWalk. Independently measure a 74 cm band around their
# union, including its seven duplicated samples on the north tile.
floors="""import {westPad}from'./scripts/wildwood/pad.mjs'
import {westWalk}from'./scripts/wildwood/connector.mjs'
import {Model}from'./src/models.js'
import {schoolFrame}from'./scripts/school-sites.mjs'
const chunks=[westPad,westWalk].map(f=>{
 const m=f(new Model(),schoolFrame('wild')),r=[]
 for(let k=0;k<m.col.length;k+=9)
   if([-6,-32].includes(m.col[k]))r.push([[m.pos[k],m.pos[k+2]],[m.pos[k+3],m.pos[k+5]],[m.pos[k+6],m.pos[k+8]]])
 return r
})
process.stdout.write(JSON.stringify(chunks))"""
priorFloors=floors.replace('./scripts/','./.source-versions/wildwood-release-02/scripts/')
mesh=subprocess.check_output(['node','--input-type=module','-e',priorFloors])
assert sha(mesh)=='4a332301012a62d374cf65698b4817c6bcdebac1c7f440f03264da321556d8d2'
parts=json.loads(mesh)
assert list(map(len,parts))==[342,827]
floor=sh.union_all(sh.polygons(np.concatenate(parts)))
assert abs(floor.area-113.263357)<.000001
assert sh.box(78,288,101,313).contains(floor)
y,x=np.mgrid[0:293,0:290]*.5-.25
dist=sh.distance(sh.points(x,y+287),floor)
assert np.min(abs(dist-.74))>.002
cover=dist<.74
assert not cover[:2].any() and not cover[292:].any()
pad=cover[2:292]
assert pad.sum()==700 and pad[:2].sum()==7
assert not pad[:,[0,1,-2,-1]].any()and not pad[-2:].any()
grove=Path('.source-versions/grove-release-01/Unity/Assets')
# Global page-stream fingerprints from the Grove bake, omitting exactly
# these two pages. Its corresponding Wildwood input pages are byte-for-byte
# identical to Court Drive, the immutable source for the ground comparison.
others={field:'b35c43835405772d76b04b69286365786ed327821cd6edc1c677df41d82c8a0a',
 margins:'3464db76b25861097c8be4fdf0ca4faa304437bed679da07be1ac766317a214d'}
stats=dict(priorPadAndWalk=int(pad.sum()),northCopies=int(pad[:2].sum()))
for path in (margins,field):
 old=load(before,path)
 prior=load(grove,path)[0,2]
 slab=unpack(prior,path)
 assert (slab[:,:,1]&pad).sum()==198
 slab[:,:,1]|=pad
 if not args.dry_run:
  now=load(live,path)
  assert np.array_equal(unpack(now[0,2],path),slab),('unexpected bike pad or SWALK 7330 delta',path)
  # Restore the verified page before applying the full prior fingerprint.
  now[0,2]=prior
  protected=b''.join(struct.pack('<hhI',*k,len(v))+v for k,v in sorted(now.items())if k not in keys)
  assert sha(protected)==others[path],('changed unrelated walk or margin page',path)
 for i,k in enumerate(keys):
  panel=unpack(old[k],path)
  y,x=np.mgrid[0:290,0:290]*.5-.25
  x+=144*i;y+=144
  island=(x>70)&(x<171)&(y>195)&(x+y>298)&(y<284)
  assert not panel[island].any(),('pre-existing verge',k)
  grid=F[288:578,i*288:i*288+290]
  assert not grid[~island].any()
  panel[:,:,1]|=grid
  if i==0:
   assert not (panel[-2:,:,1]&pad[:2]).any()
   panel[-2:,:,1]|=pad[:2]
   assert np.array_equal(panel[-2:,:,1]&pad[:2],slab[:2,:,1]&pad[:2])
  if not args.dry_run:assert np.array_equal(unpack(now[k],path),panel),('collateral channel or page delta',path,k)
  if path==margins:continue
  t=rgba(before,k);values=grid[1:-1,1:-1]
  mask=values>0
  if not args.dry_run:
   actual=rgba(live,k)
   # The separate road registration changes 54 C-CAP class 2 samples.
   # Accept the exact original or that one full-tile preview, never a
   # subset, shifted pixel, class change, or modified alpha.
   if i==0 and not np.array_equal(actual,t):
    assert sha(actual.tobytes())=='e5125f1dc3dc89262c7af01ae1507fd0f9cd020954c64d173dcba1b870629594'
    assert np.array_equal(np.any(actual!=t,axis=2),lane)
    assert (actual[lane,3]==2).all()and (t[lane,3]==2).all()
   else:assert np.array_equal(actual,t),('unexpected Wildwood RGB or alpha delta',k)
  rgb=t[mask].astype(int)
  proposed=np.where(values[mask,None]>=128,[111,139,67],[89,86,101])
  loose=lambda a:(a[:,1]>1.35*a[:,2])|(a[:,0]>1.46*a[:,2])
  stats[str(k)]=dict(active=int(mask.sum()),mirrored=int(np.count_nonzero(grid))-int(mask.sum()),
   changedVisual=int(np.any(rgb[:,:3]!=proposed,axis=1).sum()),
   avoidedGripChanges=int(((loose(rgb)!=loose(proposed))&(rgb[:,3]!=2)).sum()))
if not args.dry_run:
 assert sha((live/'Resources/GroundMix.shader').read_bytes())=='38b18558249b8fac3fb23f73d3f16a85ce85bcde531a34ee6de6bef73c63aa59'
# Extend the signed Wildwood comparison. Existing masks and all raw
# land-cover values still match the original release. Only recalculated pavement
# protection bits and the explicitly reviewed 7330 G samples may change.
newMesh=subprocess.check_output(['node','--input-type=module','-e',floors])
assert sha(newMesh)=='b25f138f3b303eda05323d4f07f4866e978f28060013113f7e1f0b00d8956b3d'
parts=json.loads(newMesh)
assert list(map(len,parts))==[342, 1144]
extended=sh.union_all(sh.polygons(np.concatenate(parts)))
assert abs(extended.area-234.723868)<.000001
assert sh.box(43,288,116,323).contains(extended)
y,x=np.mgrid[0:293,0:290]*.5-.25
dist=sh.distance(sh.points(x,y+287),extended)
assert np.min(abs(dist-.74))>.00001
newCover=dist<.74
assert not newCover[:2].any() and not newCover[292:].any()
newPad=newCover[2:292]
assert newPad.sum()==1572
assert np.array_equal(newPad[:2],pad[:2])
assert not newPad[:,[0,1,-2,-1]].any()and not newPad[-2:].any()
west="""import {schoolFrame}from'./scripts/school-sites.mjs'
import {westGround}from'./scripts/wildwood/west-ground.mjs'
const rows=[]
westGround(schoolFrame('wild'),(i,j,r,g,clear)=>{
 if(r||g<=0||g>254||g%2||clear)throw Error('Unreviewed west ground channel')
 rows.push([i,j,g])
})
process.stdout.write(JSON.stringify(rows))"""
westRaw=subprocess.check_output(['node','--input-type=module','-e',west])
assert sha(westRaw)=='bc9d533dbbd06d637661ea55e08b5b51efac68f05d7e3121b5ecb3128a5eaa28'
stamps=np.asarray(json.loads(westRaw))
assert len(stamps)==len(np.unique(stamps[:,:2],axis=0))==5399
W=np.zeros((866,290),'u1')
W[stamps[:,1]+1,stamps[:,0]+1]=stamps[:,2]
assert not W[:567].any()and not W[670:].any()
assert not W[:,:93].any()and not W[:,238:].any()
# The former maple fork is now 7330. The joined hall ribbon replaces
# its first two segments. Both the old and the new schoolpath.mjs emit
# horizontal -30 triangles with protectWalk. Use the two actual packed
# triangle sets, independent of the new 7330/tables/school generators.
def schoolRibbons(root,digest,count,covered):
 i,n,size=json.loads((root/data/'index.bin').read_bytes())['0,2']
 with (root/data/'world.bin').open('rb')as f:
  f.seek(i);raw=zlib.decompress(f.read(n))
 h=4+int.from_bytes(raw[:4],'little')+288*288*4
 assert len(raw)==size and (size-h)%72==0
 pos,col=np.frombuffer(raw,dtype='<f4',offset=h).reshape(2,-1,3,3)
 triangles=pos[col[:,0,0]==-30][:,:,(0,2)]
 assert len(triangles)==count and sha(triangles.tobytes())==digest,'Unreviewed school path in (0,2)'
 ribbon=sh.union_all(sh.polygons(triangles))
 zz,xx=np.mgrid[0:290,0:290]*.5-.25
 dist=sh.distance(sh.points(xx,zz+288),ribbon)
 assert np.min(abs(dist-.74))>.00015,'Review ribbon G1 rounding near Float32 boundary'
 assert np.count_nonzero(dist<.74)==covered
 return dist<.74
if not args.dry_run:
 priorWalk=schoolRibbons(live,'0a09a266f2b6f04b832ed8cf0b0cb5f41dbaaa06f26641a61a56b3b0d73f7ef1',385,2164)
 joined=schoolRibbons(target,'f0ff3a740b98b6c82c05d94b3a79e255ca2bcfd5cbbab5570590b78fc4647d16',215,1233)
 assert np.count_nonzero(priorWalk&~joined)==946 and np.count_nonzero(joined&~priorWalk)==15
# Half-metre taps are stored twice across z=288. Check each complete
# decompressed page and every other compressed page byte-for-byte.
for path in (margins,field):
 base=load(live,path)
 if not args.dry_run:
  after=load(target,path)
  assert list(base)==list(after)
  for key,page in base.items():
   if key not in ((0,1),(0,2)):assert page==after[key],('changed field outside west Wildwood',key)
 last=None
 for j in [1,2]:
  page=unpack(base[0,j],path)
  zz,xx=np.mgrid[0:290,0:290]*.5-.25
  zz+=144*j
  area=(xx>44)&(xx<120)&(zz>281.95)&(zz<336)
  assert not (page[:,:,1][area]&254).any()
  overlay=W[j*288:j*288+290]
  assert not overlay[~area].any()
  page[:,:,1]|=overlay
  if j==2:
   occupancy=(page[:,:,1]&1)>0
   assert occupancy[pad].all() and newPad[pad].all()
   assert np.count_nonzero(newPad&~occupancy)==436
   if not args.dry_run:
    assert occupancy[priorWalk].all()
    expected=(occupancy&~priorWalk)|joined|newPad
    assert np.count_nonzero(occupancy&~expected)==326
    assert np.count_nonzero(expected&~occupancy)==446
    page[:,:,1]=(page[:,:,1]&254)|expected
    stats.update(releasedClearance=326,newClearance=446)
   else:page[:,:,1]|=newPad
   assert np.array_equal(last,page[:2]),'north seam changed'
  last=page[-2:]
  if not args.dry_run:
   assert np.array_equal(unpack(after[0,j],path),page),('unexpected west field edit',path,j)
if not args.dry_run:
 assert sha((target/'Resources/GroundMix.shader').read_bytes())=='6eb510ee02e85196b91ee2c271bd3ea7eb612988667bbb23e2b6933a1b388361'
 for key in [(0,1),(1,1),(0,2)]:
  assert np.array_equal(rgba(live,key),rgba(target,key)),('west land class or grip change',key)
stats.update(westSamples=len(stamps),westPadAndWalk=int(newPad.sum()),extraPadAndWalk=436)

def sample(x,z):
 a=2*x+.5;b=2*z+.5
 i=a.astype(int);j=b.astype(int)
 u=a-i;v=b-j
 return (1-u)*((1-v)*F[j,i]+v*F[j+1,i])+u*((1-v)*F[j,i+1]+v*F[j+1,i+1])
x,z,a=packet['axes']['origin']
matrix=np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])
def outline(key):return sh.Polygon((np.asarray(packet[key]['ring'])+packet['registration']['offsetUV'])@matrix+[x,z])
median,path=outline('median'),outline('link')
yard=median.difference(path)
outer=sh.Polygon((np.asarray(json.loads(args.outer.read_bytes())['ring'])+packet['registration']['offsetUV'])@matrix+[x,z])
xy=rows[3726:5013,:2]*.5+.25
assert sh.contains_xy(outer.buffer(-.599),*xy.T).all()
assert (xy[:,0]>=73.25).all()and (xy[:,0]<=89.25).all()
assert (xy[:,1]>=242.25).all()and (xy[:,1]<=281.25).all()
assert not sh.contains_xy(median,*xy.T).any()
stats.update(westOnly=len(xy),laneCover=int(lane.sum()))
# All new stamps belong to the one open arc of PARKING 999. Reconstruct
# their signed coverage from TOA09 independently of the JS emitter.
ring=sh.get_coordinates(outer.exterior)
arc=sh.LineString(np.concatenate([ring[102:-1],ring[:9]]))
xyz=rows[5013:,:2]*.5+.25
points=sh.points(xyz)
assert len(points)==2513
along=sh.line_locate_point(arc,points)
assert (along>0).all() and (along<arc.length).all()
dist=sh.distance(outer.boundary,points)*np.where(sh.contains(outer,points),1.,-1.)
reach=np.where(along<97,.88,np.minimum(4.4,np.minimum(1.3+.38*(along-97),1.1+.36*(arc.length-along))))
assert (dist>=-reach).all()and (dist<=2.35).all()and (sh.distance(arc,points)<=4.4).all()
assert np.array_equal(rows[5013:,2],2*np.floor(.5+np.clip(127.5-205*(dist+.03),4,254)/2))
assert (sh.distance(median,points)>4).all()
local=(rows[:,:2]*.5+.25-[x,z])@matrix.T
radius=np.hypot(local[:,0]-np.clip(local[:,0],-55,17),local[:,1]+32)
assert radius[:3726].max()+.71<12.5 and radius[5013:][rows[5013:,2]>=128].min()-.71>12.5
# Test the rendered contour against both sides of each 1 cm station,
# including the x=144 seam. End tapers have 80 cm left for filter support.
stations=np.arange(.8,arc.length-.8,.01)
def at(s):return sh.get_coordinates(sh.line_interpolate_point(arc,s))
q=at(stations)
tangent=at(stations+.005)-at(stations-.005)
normal=tangent[:,::-1]*[-1,1]/np.linalg.norm(tangent,axis=1)[:,None]
def asphalt(offset):
 x,z=(q+normal*offset).T
 center=F[(2*z).astype(int)+1,(2*x).astype(int)+1]
 return (sample(x,z)<127.5)&(center>1.275)&(center<.795*255)
assert asphalt(.005).all()
assert not asphalt(-.06).any()
# Sample the outer footprint for a second line where the verge mask fades.
for offset in np.arange(-1.32,-.09,.01):
 assert not asphalt(offset).any(),('false asphalt outside the measured arc',offset)
stats.update(rimSamples=len(xyz),rimStations=len(q),rimMetres=round(arc.length,3))
assert len(sh.get_parts(yard))==2
def boundary(shape):
 xy=sh.get_coordinates(sh.segmentize(shape.boundary,.003))
 return sample(*xy.T)
outside,inside=boundary(yard),boundary(yard.buffer(-.16))
assert outside.max()<127.5 and inside.min()>127.5 and outside.min()>1.275
Z,X=np.mgrid[252:260:.02,98:106:.02];use=sh.contains_xy(path,X,Z)
lawn=sample(X[use],Z[use])
assert lawn.max()<127.5 and lawn.min()>1.275
assert (F[(2*Z[use]).astype(int)+1,(2*X[use]).astype(int)+1]&1).all()
stats.update(check='simulated' if args.dry_run else 'packed',crossingProbes=len(lawn),
 outerProbes=len(outside),innerProbes=len(inside),unique=len(rows),mown=int((rows[:,2]&1).sum()))
if args.paint:
 p=np.fromfile(args.paint,dtype='<f4').reshape(-1,3,3)
 s=np.concatenate([p.reshape(-1,3),p.mean(1),*((p[:,i]+p[:,(i+1)%3])*.5 for i in range(3))])
 assert sample(s[:,0],s[:,2]).max()<127.5
 stats['paintProbes']=len(s)
print(json.dumps(stats,indent=2))
