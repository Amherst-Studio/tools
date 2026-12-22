"""Validate the packed 111 exit against the frozen East Court release. Run at project root."""
import sys,json,hashlib,zlib,subprocess
from pathlib import Path
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts/park')
from grade import Heights
if not __debug__:raise RuntimeError("Do not disable assertions")
src=Path('scripts/next-court')
before=Path('.source-versions/east-court-release-01/Unity/Assets')
import argparse
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--after',type=Path,default=Path('Unity/Assets'))
live=cli.parse_args().after
world=Path('StreamingAssets/Amherst/world.bin')
index=world.with_name('index.bin')
east=Path('Resources/EastRoof.bytes')
keys={'1,-3':(386,895,'lot-exit'),'1,-4':(41,182,'throat')}
def files(p):return {f.relative_to(p) for r in ('StreamingAssets','Resources')for f in (p/r).rglob('*')if f.is_file()}
def digest(f):
 with f.open('rb')as fp:return hashlib.file_digest(fp,'sha256').hexdigest()
def unpack(data,n):
 z=zlib.decompressobj()
 raw=z.decompress(data)+z.flush()
 assert z.eof and not z.unused_data and len(raw)==n
 h=4+int.from_bytes(raw[:4],'little')
 assert len(json.loads(raw[4:h]))==4
 end=h+288*288*4
 assert (len(raw)-end)%72==0
 return raw[:h],raw[h:end],raw[end:]
def mask(key,g):
 if key=='1,-3':
  assert hashlib.sha256(g).hexdigest()=='bb4a98123fbeb3880c6467998a35a073f4fee03b0166187f6fe94269b66d23b2'
  u=np.frombuffer(g,np.uint8).reshape(288,288,4)
  v=u.copy()
  road=sh.LineString([(161.7,-406.1),(158.2,-388.2)])
  for j in range(45,59):
   for i in range(27,42):
    x,z=144.25+i*.5,-431.75+j*.5
    if x>=161.7 and z> -403.75:continue
    if 2.45<=road.distance(sh.Point(x,z))<=3.45:v[j,i,:3]=[89,86,101]
  changed=np.any(u!=v,axis=2)
  assert changed.sum()==56 and np.array_equal(u[:,:,3],v[:,:,3]) and (v[changed,3]==2).all()
  assert hashlib.sha256(v).hexdigest()=='fd44806b0e5c2d0c132b0a697a8b62f12d445dafcb27fb82776f4b62ef0bff34'
  return v.tobytes()
 assert hashlib.sha256(g).hexdigest()=='6c1f13bb7916d7fa9e8d32263210e393687ed0337814da37d28147b29ac7c0cd'
 u=np.frombuffer(g,np.uint8).reshape(288,288,4)
 v=u.copy()
 for z,x0,x1 in [(-436.75,169.75,177.25),(-436.25,169.75,183.75),(-435.75,170.25,182.75),(-435.25,170.75,181.25),(-434.75,171.75,179.25)]:
  v[int((z+575.75)*2),int((x0-144.25)*2):int((x1-144.25)*2)+1,:3]=[146,155,67]
 assert np.any(u!=v,axis=2).sum()==109 and np.array_equal(u[:,:,3],v[:,:,3])
 assert hashlib.sha256(v).hexdigest()=='2e06b12d7f52f8fa0e8c891ff36006381b481ae3fb80d58d465ca688c5c8a63f'
 return v.tobytes()
def expected(k):
 js="""import assert from 'node:assert/strict'
 import {extension} from './scripts/next-court/extension.mjs'
 import {southExit,eastThroat} from './scripts/next-court/exit.mjs'
 const k=process.argv[1],m=extension(k),core=k==='1,-3'?southExit():eastThroat()
 assert.equal(core.pos.length,Number(process.argv[2])*9)
 for(const v of ['pos','col'])assert.deepEqual(m[v].slice(0,core[v].length),core[v])
 process.stdout.write(Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer))"""
 b=subprocess.check_output(['node','--input-type=module','-e',js,k,str(keys[k][0])])
 assert len(b)==72*keys[k][1],(k,len(b)//72)
 return b
def mesh(b):return np.frombuffer(b,'<f4').reshape(2,-1,3,3).astype(float)
def validate():
 assert digest(before/east)==digest(live/east)=='c61e2a70dfc8d7c32f5c367a6b7d6e4d648395a3dabbc78ce2c9ee7010c1a691'
 a,b=files(before),files(live)
 assert a==b,a^b
 credits=Path('StreamingAssets/Credits.txt')
 assert digest(before/credits)=='131aed54ecaaac3a62a96898bfe4f40035ac725d5a50517a782f0c1e14ceaa4c'
 assert digest(live/credits)=='976d0b79c0bed0304902d13337709ec438d77f02bbcd88ae7f90a6479021186d'
 for f in sorted(a-{world,index,credits}):assert digest(before/f)==digest(live/f),f
 i,j=[json.loads((r/index).read_bytes())for r in (before,live)]
 assert list(i)==list(j)
 old=[];new={}
 with (before/world).open('rb')as f,(live/world).open('rb')as g:
  for k,(offset,n,size)in i.items():
   off,m,length=j[k]
   assert (f.tell(),g.tell())==(offset,off),k
   u,v=f.read(n),g.read(m)
   assert len(u)==n and len(v)==m
   if k not in keys:
    assert (n,size,u)==(m,length,v),k
    continue
   h,t,p=unpack(u,size)
   H,T,P=unpack(v,length)
   assert h==H,(k,'metadata')
   assert T==mask(k,t),(k,'ground')
   x,y=len(p)//2,len(P)//2
   assert p==P[:x]+P[y:y+x],(k,'prefix')
   append=P[x:y]+P[y+x:]
   assert append==expected(k),(k,'extension')
   old.append(mesh(p));new[k]=mesh(append)
   print(k,'frozen faces',len(p)//72,'added',len(append)//72,'changed texels',sum(np.frombuffer(T,'<u4')!=np.frombuffer(t,'<u4')))
  assert not f.read(1) and not g.read(1) and new.keys()==keys.keys()
 print(len(i)-2,'unchanged world cells,',len(a)-3,'other files byte exact, EastRoof unchanged, credits pinned')
 return np.concatenate(old,axis=1),new
old,new=validate()
def read(name):return json.loads((src/(name+'.json')).read_bytes())
def poly(t):return sh.polygons(t[:,:,:2])
def merged(t):return sh.union_all(poly(t))
def height(t,xy):
 q=poly(t)
 keep=sh.area(q)>1e-10
 t=t[keep]
 i,j=sh.STRtree(q[keep]).query(sh.points(xy),predicate='dwithin',distance=.00002)
 assert len(np.unique(i))==len(xy),('lost contact',len(np.unique(i)),len(xy))
 a,b,c=np.moveaxis(t[j],1,0)
 n=np.cross(b-a,c-a)
 y=a[:,2]-((xy[i]-a[:,:2])*n[:,:2]).sum(axis=1)/n[:,2]
 out=np.full(len(xy),-np.inf)
 np.maximum.at(out,i,y)
 return out
def points(t):
 return np.concatenate([t.reshape(-1,3),t.mean(axis=1),*((t[:,i]+t[:,(i+1)%3])*.5 for i in range(3))])
def check():
 T=Heights(live)
 T.x0,T.z0=135,-450
 T.cache=np.array([[T.vertex((10800+T.x0)//3+i,(9300+T.z0)//3+j)for i in range(22)]for j in range(24)])
 p,c=old;p=p[:,:,[0,2,1]]
 nearby=(p[:,:,0].min(1)<195)&(p[:,:,0].max(1)>145)&(p[:,:,1].min(1)<-396)&(p[:,:,1].max(1)>-446)
 p,c=p[nearby],c[nearby]
 existing=poly(p)
 footprint=sh.union_all(existing[sh.area(existing)>1e-7])
 asphalt=p[c[:,0,0]==-32]
 white=((np.array([194,190,177])/255+.055)/1.055)**2.4
 stripes=p[(abs(c-white)<1e-6).all((1,2))]
 fills=read('supplements')
 lines=read('south-paint')
 hatch=lines['hatch']
 assert len(hatch)==4 and len(lines['slashes'])==5 and len(lines['west'])==8 and len(lines['east'])==6 and not lines['accessible']
 southlines=lines['west']+lines['east']+lines['slashes']+list(zip(hatch,hatch[1:]+hatch[:1]))
 added=[];paint=[];core={};patches={}
 for k,(n,total,ref)in keys.items():
  p,c=new[k]
  assert np.isfinite(new[k]).all()and np.all(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,1]>0)
  p=p[:,:,[0,2,1]]
  tags=c[:,0,0]
  assert (tags[:n]==-32).all()
  core[k]=p[:n]
  spec=read(ref)
  g=merged(p[:n])
  assert g.geom_type=='Polygon'and not g.interiors
  err=g.symmetric_difference(sh.Polygon(spec['exterior'])).area
  gap=g.distance(sh.LineString(spec['nodes']))-spec['halfWidth']
  assert err<.002 and gap>0
  print(k,'core %.6f m2, survey error %.7f m2, clearance %.5f mm'%(g.area,err,gap*1000))
  for code,part in [(-32,'west'),(-19,'east')]:
   q=p[n:][tags[n:]==code]
   if len(q):patches[k,part]=q
   side='north' if k=='1,-4'else 'south'
   data=[m for m in fills[part]['splitAtMinus432125']if m['side']==side]
   survey=sh.union_all([sh.Polygon(m['exterior'],m['holes'])for m in data])
   delta=merged(q).symmetric_difference(survey).area
   assert delta<.002,(part,k,delta)
   print(k,part,'%.6f m2, survey error %.7f m2'%(merged(q).area,delta))
   x,z,_=np.moveaxis(p[tags==code],2,0)
   uv=np.stack([(.8*x+.6*z)/4.75,(.8*z-.6*x)/4.75]if code==-32 else [x/2.5,z/2.5],axis=2)
   # At z/2.5 ~= -170 the separate Float32 z and uv roundings can total 13.74 microunits.
   bound=1e-5 if code==-32 else 1.38e-5
   assert np.all(c[tags==code,:,0]==code)and np.all(abs(c[tags==code,:,1:]-uv)<bound)
  floor=p[tags<0]
  added.append(floor)
  samples=points(floor)
  lift=(samples[:,2]-T.height(*samples[:,:2].T))*1000
  assert 2.98<lift.min()<=lift.max()<14.02,(k,lift.min(),lift.max())
  assert np.all(np.isin(tags[tags<0],[-32,-19]))
  assert np.all(abs(c[tags>=0]-white)<1e-6)
  marks=p[tags>=0]
  paint.append(marks)
  expectedLines=southlines if k=='1,-3'else [read('west-gap')['actual']]
  target=sh.union_all([sh.LineString(l).buffer(.05,cap_style='flat') for l in expectedLines])
  painted=merged(marks)
  miss=painted.symmetric_difference(target).area
  support=np.concatenate([asphalt,p[tags==-32]])
  sample=points(marks)
  rise=sample[:,2]-height(support,sample[:,:2])
  print(k,'paint',len(marks),'faces, %.6f m2, error %.8f m2, rise %.5f..%.5f mm'%(painted.area,miss,rise.min()*1000,rise.max()*1000))
  assert miss<.002 and np.all(abs(rise-.007)<.00002)
  assert painted.difference(merged(support)).area<.00001
 floor=np.concatenate(added)
 ink=np.concatenate(paint)
 for t,legacy,kind in [(floor,footprint,'paving'),(ink,merged(stripes),'stripes')]:
  u=merged(t)
  selfover=sh.area(poly(t)).sum()-u.area
  overlap=u.intersection(legacy).area
  print(kind,'self overlap %.10f m2, old overlap %.10f m2'%(selfover,overlap))
  assert selfover<.00001 and overlap<.0001,(kind,selfover,overlap)
 south,east=core['1,-3'],core['1,-4']
 # The southern fills should meet their neighbours in 3D, including the
 # split at z = -432.125. Even one Float32 unit off can leave a tiny slit.
 union=merged(np.concatenate([asphalt,floor]))
 assert union.geom_type=='Polygon' and not union.interiors,'Disconnected pavement or crack at the split'
 northwest=patches['1,-4','west']
 southwest=patches['1,-3','west']
 southeast=patches['1,-3','east']
 joins=[(asphalt,northwest,17.47),(southwest,northwest,2.48),(south,southwest,2.57),(south,southeast,1.41)]
 count,worst=0,0
 for left,right,minimum in joins:
  join=merged(left).boundary.intersection(merged(right).boundary)
  assert join.length>=minimum,('missing supplement edge',join.length,minimum)
  coords=np.concatenate([sh.get_coordinates(sh.line_interpolate_point(line,np.linspace(0,1,int(np.ceil(line.length/.01))+1),normalized=True))for line in sh.get_parts(join)if line.length>.00001])
  count+=len(coords)
  worst=max(worst,max(abs(height(left,coords)-height(right,coords))))
 assert worst<.00002,('step at supplement join in mm',worst*1000)
 print('Supplement joins',count,'samples, worst height delta %.6f mm'%(worst*1000))
 cut=merged(south).intersection(sh.LineString([(145,-432.125),(190,-432.125)]))
 coords=np.concatenate([sh.get_coordinates(sh.line_interpolate_point(line,np.linspace(0,1,int(np.ceil(line.length/.01))+1),normalized=True))for line in sh.get_parts(cut)if line.length>.001])
 assert len(coords)>2900
 a,b=height(asphalt,coords),height(south,coords)
 assert max(abs(a-b))<.00002 and max(abs(a-T.height(*coords.T)-.003))<.00002
 print('North merge',len(coords),'samples, worst height delta %.6f mm'%(max(abs(a-b))*1000))
 edge=sh.LineString([[184.18191,-437.31043],[185.0589,-432.125],[185.35171,-430.39366]])
 xy=sh.get_coordinates(sh.line_interpolate_point(edge,np.linspace(0,1,704),normalized=True))
 a,b=height(np.concatenate([asphalt,south]),xy),height(east,xy)
 assert max(abs(a-b))<.00002
 print('East merge',len(xy),'samples, worst height delta %.6f mm'%(max(abs(a-b))*1000))
check()
