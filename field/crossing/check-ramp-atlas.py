"""Read-only audit. Pass a native west capture and the proposed JPEG file.
Use --pack by itself to check the packed approach before a native capture.
"""
import argparse,json,sys,struct,zlib
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ramp_atlas import prior,current,world,atlas,sha,digest,mesh,build,crop,pixels,box,jpeg,coefficients
from packed import readjson,readchunk,triples

def pages(f,walks):
 raw=f.read_bytes()
 stream={}
 if walks:
  assert raw[:4]==b'WKS1'
  n=struct.unpack_from('<I',raw,4)[0];pos=8+12*n
  for i in range(n):
   x,z,at,size=struct.unpack_from('<hhII',raw,8+12*i)
   assert at==pos and (x,z) not in stream and size>0
   stream[x,z]=raw[at:at+size];pos+=size
 else:
  assert raw[:4]==b'VGE1';pos=4
  while pos<len(raw):
   x,z,size=struct.unpack_from('<hhI',raw,pos);pos+=8
   assert (x,z) not in stream and size>0
   stream[x,z]=raw[pos:pos+size];pos+=size
 assert pos==len(raw)
 return stream

def plane(raw,walks):
 if walks:return np.frombuffer(zlib.decompress(raw,-15),'u1').reshape(290,290,4)
 pos=end=0
 data=np.zeros((290*290,2),'u1')
 while pos<len(raw):
  idx,n=struct.unpack_from('<IH',raw,pos);pos+=6
  assert end<=idx and 0<n<=290*290-idx
  data[idx:idx+n]=np.frombuffer(raw,'u1',2*n,pos).reshape(n,2)
  end=idx+n;pos+=2*n
 assert pos==len(raw)
 return data.reshape(290,290,2)

def check_walk(before,after):
 # Recover protectWalk independently from the complete draped triangles.
 # The entrance is away from page edges, and no other clearing overlaps.
 z,x=np.mgrid[0:290,0:290]*.5-.25;z+=288
 scope=(x>31)&(x<51)&(z>303)&(z<311)
 pts=sh.points(x,z)
 a,b=[sh.distance(pts,sh.union_all(p))<.74 for p in (before,after)]
 assert not (a&~b).any()
 added=b&~a
 assert added.sum()==71 and not added[~scope].any()
 result={}
 for walks,rel,base in [
  (False,Path('Resources/CurbMargins.bytes'),'d932aa0bfd0a7992dbde587a5a67345e2e7d19661a3c1ac94197b8231ef95864'),
  (True,world/'walks.bin','60729f99d5120c4896f2dc8f52d2cffdebff6d3dc7b2a255dc85ae94528c97ab')]:
  assert digest(prior/rel)==base
  p,q=[pages(folder/rel,walks) for folder in (prior,current)]
  assert list(p)==list(q)
  assert [k for k in p if p[k]!=q[k]]==[(0,2)]
  u,v=[plane(stream[0,2],walks) for stream in (p,q)]
  assert np.array_equal(u[:,:,1][scope]&1,a[scope])
  assert np.array_equal(v[:,:,1][scope]&1,b[scope])
  assert (u[:,:,1][added]==0).sum()==69 and (u[:,:,1][added]==4).sum()==2
  expected=u.copy();expected[:,:,1]|=added
  assert np.array_equal(v,expected),('collateral verge or occupancy change',rel)
  result[rel.name]=digest(current/rel)
 result['newG1']=int(added.sum())
 return result

def markings(raw,after):
 # Read the actual approach buffer instead of counting source rectangles.
 c,p=triples(raw,(0,2))
 target=Path('scripts/field/crossing/target.json')
 plan=readjson(target);C=np.array(plan['centerXZ']);T=np.array(plan['tangent']);N=np.array(plan['normal'])
 used=(np.max(np.abs((p-C)@T),axis=1)<4.4)&(np.max(np.abs((p-C)@N),axis=1)<1.25)
 strips=np.frombuffer(raw,'u1').reshape(-1,13)[used].tobytes()
 assert sha(strips)=='36a8cd2801312846ed6e0ffee00c2301371c3075625868672e2ad5660d326f9e'
 assert used.sum()==129 and not c[used].any()
 paint=sh.union_all(sh.polygons(p[used]))
 assert paint.intersection(sh.union_all(after)).area<1e-8
 assert digest(target)=='a0daaaf66d5268ef2b1341b6a9932df1a671636e7fb7e82e3743f55c108949cc'
 goal=sh.union_all(sh.polygons(np.array(plan['railsThenBarsXZ'])))
 assert paint.symmetric_difference(goal).area<.0251
 for v in np.linspace(-.83,.83,31):
  cuts=sh.LineString([C+N*v-6*T,C+N*v+6*T])
  bars=sorted(sh.get_parts(paint.intersection(cuts)),key=lambda g:g.centroid.x)
  assert len(bars)==7
  for j,g in enumerate(bars):
   assert abs(g.length-.6096)<.004
   assert abs((np.array(g.centroid.coords[0])-C)@T-(j-3)*1.2192)<.003
 # Test the actual far-frame origin convention for every possible
 # approach from Chebyshev rows 4 and 5. The same native mesh supplies
 # the bars. No white double image belongs in the underlying atlas.
 encoded=np.frombuffer(raw,'u1').reshape(-1,13)[:,1:].copy().view('<u2').reshape(-1,3,2)[used]
 positions=0
 for dx in range(-5,6):
  for dz in range(-5,6):
   if max(abs(dx),abs(dz))<4:continue
   center=np.array([-dx,2-dz],np.float32)*144+72
   local=np.array([dx,dz],np.float32)*144-76+encoded*np.float32(.0025)
   assert np.max(np.abs(center+local-p[used]))<.00010
   positions+=1
 assert positions==72
 # Test every 0.5 m square touched by the crossing, strips or chevrons,
 # not just their centre lines. The earlier white tips hung beyond RGB
 # asphalt in three squares. Verge occupancy and shaded asphalt coexist.
 from packed import unpack
 w=current/world
 at,n,_=readjson(w/'index.bin')['0,2']
 _,rgba,_=unpack(readchunk(w/'world.bin',at,n))
 verge=plane(pages(w/'walks.bin',True)[0,2],True)[1:-1,1:-1,1]
 full=sh.union_all(sh.polygons(p))
 assert len(p)==159 and sh.box(34,288,52,315).covers(full)
 z,x=np.mgrid[:54,68:104]*.5
 z+=288
 area=sh.area(sh.intersection(full,sh.box(x,z,x+.5,z+.5)))
 assert abs(area.sum()-full.area)<1e-7
 touched=area>1e-10
 red,green,blue,alpha=rgba[:54,68:104][touched].T
 assert np.all((red>=79)&(red<=89)&(green==86)&(blue==101)), 'Paint beyond asphalt'
 assert np.all(alpha==2) and not (verge[:54,68:104][touched]&254).any()
 assert int(touched.sum())==157
 return dict(bars=7,asphaltSamples=int(touched.sum()),paintSections=31,approachOrigins=positions,paintAreaM2=round(paint.area,6))

def check_atlas(source,file):
 patch,report=build(source)
 assert report['landingTexels']==22
 assert crop(file)==jpeg('jpegtran',data=patch),'JPEG patch out of date'
 def outside(f):return sha(jpeg('jpegtran','-copy','none','-wipe',box,f))
 original=prior/atlas
 assert outside(original)==outside(file),'Unrelated JPEG coefficients changed'
 # Ground survey fields and prior Wildwood reconstruction outside
 # 18..72 east x 270..342 south retain their compressed streams.
 common='48x32+3712+3904'
 assert crop(original,common)==crop(file,common)
 old=crop(original);new=crop(file)
 initial,_=coefficients(old);final,_=coefficients(new)
 # Reconstruct the exact threshold from native color deltas and
 # protected ramps. DCT bins outside that set must be bit-for-bit equal.
 from ramp_atlas import native,coverage
 footprint,oldArea,newArea=coverage(mesh(prior),mesh(current))
 base,live,_=native(source)
 def tone(rgb,b):
  p=rgb*(1-b.sum(axis=2,keepdims=True))+b@np.square([[179.,165.,146.],[76.,77.,84.]])
  return np.sqrt(np.maximum(p,0)).round()
 selected=(tone(base,oldArea)!=tone(live,newArea)).any(2)
 assert sha(selected.tobytes())==report['selected']
 changed={k for k in initial if not np.array_equal(initial[k],final[k])}
 assert (0,1,3) in changed and (0,3,3) in changed
 for component,x,y in changed:
  w=8 if component==0 else 16
  assert selected[w*y:w*(y+1),w*x:w*(x+1)].any()
 # Decode on a halo as the trilinear terrain will see it. Include
 # cross-MCU chroma sharing even if the affected block is at the edge.
 a,b=[pixels(crop(p,'80x96+3648+3872'),True).astype(int)for p in (original,file)]
 diff=np.max(np.abs(b-a),axis=2)
 y,x=np.mgrid[0:96,0:80]
 halo=(x>=15)&(x<65)&(y>=15)&(y<81)
 assert not diff[~halo].any()
 selected=np.pad(selected,16)
 assert np.max(diff[~selected])<=9
 for i,j in [(15,30),(25,30)]:
  assert b[j+16,i+16,1]>=150,'Concrete pad absent'
 assert b[47,30,1]<111 and a[47,30,1]>140,'Recovered asphalt corner missing'
 # Seven bars remain in approach geometry, never doubled in terrain.
 assert b[45:48,33:40,1].max()<130
 report.update(atlas=digest(file),preservedBlocks=72-len(changed),
               outsideCrop=outside(file),maxOutsideTexelDelta=int(diff[~selected].max()))
 return report

if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--pack',action='store_true')
 cli.add_argument('survey',nargs='?',type=Path)
 cli.add_argument('file',nargs='?',type=Path)
 args=cli.parse_args()
 assert (args.pack and not args.survey and not args.file)or(not args.pack and args.survey and args.file)
 before,after=mesh(prior),mesh(current)
 data=check_walk(before,after)
 at,n=next((a,l)for i,j,a,l in readjson(current/'Resources/RoadRules.json')['index']if (i,j)==(0,2))
 data.update(markings(readchunk(current/world/'paint.bin',at,n),after))
 if not args.pack:data.update(check_atlas(args.survey,args.file))
 print(json.dumps(data,indent=2))
