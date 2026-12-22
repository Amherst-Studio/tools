"""Check the 0,-4 and 1,-4 Woodland.cs random sequence before draw filters.
Adapted from the isolated cast QA survey. Decode actual packed footprints and
single precision pixel coordinates. This does not assert native visibility.
"""
from pathlib import Path
import argparse,math,struct,json,zlib
import numpy as np
import shapely as sh
F=np.float32
def tile(root,cx):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())[f'{cx},-4']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 assert len(raw)==size
 end=4+int.from_bytes(raw[:4],'little')
 inst,boxes,*_=json.loads(raw[4:end])
 cars=[[x,z,2*u,2*(2.53 if k==47 else 2.43)*v,a,[]]for k,x,y,z,a,u,_,v,*extra in inst if 44<=k<50]
 cover=np.frombuffer(raw,dtype='u1',count=288*288*4,offset=end).reshape(288,288,4)
 crowns=(root/'Resources/Crowns.bytes').read_bytes()
 assert crowns[:4]==b'ELM1'
 peaks=next((crowns[i+4:i+1204]for i in range(8,len(crowns),1204)if struct.unpack_from('<hh',crowns,i)==(cx,-4)),bytes(1200))
 with (root/'Resources/LowReturns.bytes').open('rb')as fp:x,z,w,h=struct.unpack('<4i',fp.read(16))
 assert z+4*h<=-576,'check WoodlandEdge understory too'
 return boxes,cars,cover,peaks

def noise(cx):return seeded(cx*319489-4*9541)
def seeded(seed):
 # System.Random(cell.x*319489 + cell.y*9541) using its seeded
 # subtractive generator, including initialization and discard cycles.
 m=2147483647;t=161803398-abs(seed);a=[0]*55+[t];j=1
 for i in range(1,55):
  a[21*i%55]=j;t,j=j,(t-j)%m
 for _ in range(4):
  for k in range(1,56):a[k]=(a[k]-a[1+(k+30)%55])%m
 i,j=0,21
 while True:
  i=i%55+1;j=j%55+1
  a[i]=(a[i]-a[j])%m
  yield F(a[i]/m)

def candidates(boxes,cars,pixels,peaks,cx,aware=False,preserve=False):
 poses=[]
 for x,z,w,d,t,flat in [*boxes,*cars]:
  p=sh.Polygon(np.array(flat,dtype='f').reshape(-1,2))if flat else None
  poses.append((F(x),F(z),F(w*.5+3),F(d*.5+3),np.cos(F(t)),np.sin(F(t)),p))
 def occupied(x,z):
  for a,b,w,d,c,s,p in poses:
   u=x-a;v=z-b
   if abs(c*u+s*v)>w or abs(c*v-s*u)>d:continue
   if p is None or p.contains(sh.Point(x,z)):return True
   # The two surveyed court walls use radius-aware queries.
   if len(p.exterior.coords)==27 and ((a==F(124.9)and b==F(-474.8))or (aware and a==F(152.4) and b==F(-461.4)))and p.distance(sh.Point(x,z))<3:return True
  return False
 def at(x,z):
  return pixels[min(287,max(0,int(2*(z+576)))),min(287,max(0,int(2*(x-144*cx))))]
 R=noise(cx).__next__
 def jitter(index):
  return (F(index+.06)+R()*F(.88))*F(7.2)
 primary={};events=[]
 for i in range(400):
  x,z=F(144*cx)+jitter(i%20),F(-576)+jitter(i//20)
  a,b,h=peaks[3*i:3*i+3]
  if h:x,z=F(144*cx+a+.5),F(b+.5-576)
  r,g,b,a=at(x,z)
  meadow=(r,g,b)==(146,155,67)
  if not meadow and (r,g,b)!=(141,156,69):continue
  woods=a in (9,10,13);scrub=a in (12,14)
  if not(woods or scrub or a==255 and meadow and R()<.47):continue
  skip=occupied(x,z)
  west=cx==0 and (x-F(117.146))**2+(z+F(472.087))**2<.01
  east=cx==1 and i==300 and (x-F(144.618))**2+(z+F(463.344))**2<.01
  if skip and not(west or preserve and east):continue
  pine=R()<(.88 if a==10 else .23 if a==255 else .04)
  scale=R();spread=.36 if scrub else R();spin=R();variant=R()
  event=[i,x,z,pine,scale,spread,spin,variant]
  if woods and R()<.39:
   u=x+(R()-F(.5))*F(4.6);v=z+(R()-F(.5))*F(4.6)
   jittered=at(u,v);event.extend([u,v])
   if 144*cx<=u<144*(cx+1) and -576<=v< -432 and jittered[0]==146 and jittered[-1]==a:
    event.extend(R()for _ in range(4))
  events.append(tuple(event))
  if not skip:primary[i]=tuple(event)
 return primary,events

def check(original,active):
 code=(active/'Amherst/Woodland.cs').read_text()
 assert all(key in code for key in ('117.146f,-472.087f','144.618f,-463.344f','i==0&&j==15','bool clear=!occupied'))
 for cx in [0,1]:
  left,cars,cover,peaks=tile(original,cx)
  rows,car2,cover2,peaks2=tile(active,cx)
  assert peaks==peaks2 and np.array_equal(cover,cover2),'Land cover or canopy peak changes need a new audit'
  before,ref=candidates(left,cars,cover,peaks,cx)
  after,actual=candidates(rows,car2,cover2,peaks2,cx,True,True)
  changed=[i for i in range(400)if before.get(i)!=after.get(i)]
  print(dict(cell=f'{cx},-4',original=len(before),remaining=len(after),contacts=len(rows),events=len(actual),sameEvents=ref==actual,changed=changed))
  assert len(ref)==(179 if cx else 221) and ref==actual
  assert changed==([300]if cx else [])
  if cx:
   assert 300 not in after
   wall,=[sh.Polygon(np.reshape(b[5],(-1,2)))for b in rows if b[:2]==[152.4,-461.4] and len(b[5])==52]
   root=sh.Point(before[300][1:3])
   assert wall.contains(root)and wall.boundary.distance(root)>.30
   print('Former 3528 root',root,'inside wall by',round(wall.boundary.distance(root),3),'m')

if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('--before',type=Path,default=Path('.source-versions/courtyard-release-01/Unity/Assets'))
 p.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 a=p.parse_args();check(a.before,a.after)
