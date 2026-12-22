"""Replay deterministic near-field Roadside grass over the 3528 property.
Run from the project root. Uses check-3528-stand.py beside this file.
Reports packed potential collisions, without claiming native visibility.
"""
import json,math,runpy,struct,sys,zlib
from collections import Counter
from pathlib import Path
import numpy as np
sys.path.insert(0,'scripts/park')
from grade import Heights
stand=runpy.run_path(str(Path(__file__).with_name('check-3528-stand.py')))
seeded,tile,F=stand['seeded'],stand['tile'],np.float32
root=Path('Unity/Assets')
base=Path('.source-versions/courtyard-release-01/Unity/Assets')

def masks(root,cx):
 # WalkFields uses one texel of overlap for jitter beyond a 144 m seam.
 with (root/'StreamingAssets/Amherst/walks.bin').open('rb')as f:
  assert f.read(4)==b'WKS1'
  for _ in range(struct.unpack('<i',f.read(4))[0]):
   i,j,at,n=struct.unpack('<hh2I',f.read(12))
   if (i,j)==(cx,-4):
    f.seek(at)
    page=np.frombuffer(zlib.decompress(f.read(n),-15),'u1').reshape(290,290,4)
    break
  else:raise ValueError('Missing walk page')
 def protected(x,z):
  _,g,b,a=page[1+math.floor(2*(z+576)),1+math.floor(2*(x-144*cx))]
  return (g&1)!=0 or b>=65 or a>=65
 return protected

def distances(cx):
 src=Path('Unity/Assets')
 d=src/'StreamingAssets/Amherst'
 i,n,s=json.loads((d/'index.bin').read_text())[f'{cx},-4']
 with (d/'world.bin').open('rb')as fp:fp.seek(i);raw=zlib.decompress(fp.read(n))
 ids=json.loads(raw[4:4+int.from_bytes(raw[:4],'little')])[3]
 profile=json.loads((src/'Resources/RoadRules.json').read_text())['profile']
 road=json.loads((d/'routes.bin').read_text())['roads']
 rows=[]
 for i in ids:
  _,typ,pts=road[i][:3]
  widths=profile[i][3] or [[5.7,8.6,10,11.8,14][typ]]*(len(pts)//2)
  for k in range(1,len(widths)):
   x,z,X,Z=pts[2*k-2:2*k+2]
   if min(x,X)>235 or max(x,X)<90 or min(z,Z)>-400 or max(z,Z)<-516:continue
   rows.append((x,z,X-x,Z-z,widths[k-1]*.5,(widths[k]-widths[k-1])*.5))
 a,b,u,v,w,h=np.array(rows,dtype='f').T
 mag=np.maximum(u*u+v*v,.001)
 def near(x,z):
  t=np.clip(((x-a)*u+(z-b)*v)/mag,0,1)
  d=np.hypot(a+t*u-x,b+t*v-z)
  i=np.argmin(d)
  return d[i]-(w[i]+t[i]*h[i])
 return near

def grass(cx,cover,clear):
 near=distances(cx)
 def at(x,z):return cover[max(0,min(287,int(2*(z+576)))),max(0,min(287,int(2*(x-cx*144))))]
 for i in range(22 if cx==0 else 24,24 if cx==0 else 32):
  for j in range(-81,-72):
   curb=near(i*6+3,j*6+3)<6.7
   R=seeded(i*4062187+j*875931).__next__
   for k in range(24):
    x=(i+R())*F(6);z=(j+R())*F(6)
    r,g,b,a=map(int,at(x,z))
    if a==2 or g<120 or g<=r or g<=b*1.7:continue
    r2,g2,_,_=at(x+2,z-2)
    border=a in(9,10,13)or g2<=r2
    typ=2 if k==0 and R()>.81 else 1 if k<4 or border and k%3==0 else 0
    size=float(R())
    scale=(1+1.7*size if typ==2 else 2.2+size*1.6 if typ==0 else .54+size*.48)*(.44 if a==5 else 1)
    rot=360*float(R())
    for q in range(1 if typ else 5):
     xx=x+(R()-F(.5))*F(.34)
     zz=z+(R()-F(.5))*F(.34)
     if curb and near(x,z)<=(1.22 if typ==2 else .76):continue
     if not clear(xx,zz):yield float(xx),float(zz),typ,int(a),scale,scale*(1.12 if border else .78),rot+q*73

def mesh(root,cx):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())[f'{cx},-4']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 end=4+int.from_bytes(raw[:4],'little')+288*288*4
 return np.frombuffer(raw,dtype='f',offset=end).reshape(2,-1,3,3)
def panels(q):
 return q[0,np.isin(q[1,:,0,0],[-6,-17,-18,-19,-28,-30,-32])]
oldN=mesh(base,1).shape[1]
q=mesh(root,1)
assert q.shape[1]>oldN and np.array_equal(q[:,:oldN],mesh(base,1))
new=panels(q[:,oldN:]); prior=np.concatenate([panels(mesh(base,i))for i in (0,1)],axis=0)
t=Heights(root)
t.x0,t.z0=129,-489
t.cache=np.array([[t.vertex((10800+t.x0)//3+i,(9300+t.z0)//3+j)for i in range(26)]for j in range(22)])
def probe(p,tri):
 x,z=p[:2]
 vs=tri[(np.abs(tri[:,0,0]-x)<=7)&(np.abs(tri[:,0,2]-z)<=7)]
 if not len(vs):return 0
 a=vs[:,0];b=vs[:,1]-a;c=vs[:,2]-a
 dx=x-a[:,0];dz=z-a[:,2]
 det=b[:,0]*c[:,2]-b[:,2]*c[:,0]
 with np.errstate(divide='ignore',invalid='ignore'):
  u=(dx*c[:,2]-dz*c[:,0])/det;v=(dz*b[:,0]-dx*b[:,2])/det
 valid=(np.abs(det)>1e-7)&(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001)
 if not valid.any():return 0
 return np.max((a[:,1]+u*b[:,1]+v*c[:,1])[valid])-t.height(x,z)
plants=[]
for cx in [0,1]:
 _,_,cover,_=tile(root,cx)
 plants.extend(grass(cx,cover,masks(root,cx)))
def region(x,z):
 if 140<x<141.3 and -466<z< -464 or 146<x<147 and -474<z< -473:return 'foot'
 if 153<x<155 and -435<z< -432 or 166<x<169 and -476<z< -471:return 'path'
 if 172<x<178 and -449<z< -439:return 'bay'
 return None
counts=Counter();n=0;lost=[]
for p in plants:
 x,z=p[:2]
 if not(138<x<186 and -480<z< -432):continue
 tag=region(x,z);h=probe(p,new)
 if tag:
  n+=1
  prev=probe(p,prior)
  assert not(prev>.001 and h<=.001),('neighbor',p,prev)
  if max(prev,h)>.001:
   counts[tag]+=1
   lost.append(p)
 elif h>.001:
  counts['retained high deck'if h>.4 else 'miss']+=1
  assert h>.4,('untreated',p,h)
print('Tested',n,'unchanged',len(plants)-len(lost),'of',len(plants),counts)
assert counts==dict(foot=5,path=21,bay=102,**{'retained high deck':21})
assert len(plants)==1571 and len(lost)==128
# Compare the near mesh bounds to the road, path or tread below. Geometry
# starts 12 mm below grade at full height before the 18–29 m distance fade.
tops=[]
for label in ('Tuft','WildGrass','Bracken'):
 raw=(root/'Resources'/(label+'.bytes')).read_bytes()
 parts,_,n,_=struct.unpack_from('<4i',raw)
 assert parts==1
 tops.append(float(np.ptp(np.frombuffer(raw,'f',8*n,16).reshape(-1,8)[:,1])))
for tag in ('foot','path','bay'):
 depth=[tops[p[2]]*p[5]-.012-probe(p,new)for p in lost if region(*p[:2])==tag]
 assert min(depth)>0
 print(tag,'pre-guard height range in mm',round(min(depth)*1000),round(max(depth)*1000))
source=(root/'Amherst/Roadside.cs').read_text()
assert source.index('var position=p+new Vector2(R()')<source.index('if((foot||path||bay)&&WalkLift(position)>.001f)continue;')<source.index('patch.Add(type,')
assert 'i==23&&j==-78&&!active.ContainsKey(new Vector2Int(1,-4))'in source
