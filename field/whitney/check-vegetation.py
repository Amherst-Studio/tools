"""Replay 4,7 Woodland.cs random draws from Strong and North Whitney.
Execute from project root with .cache/alignment/tools/bin/python -IB.
Covers planted candidates and branch choices before renderer filters.
"""
from pathlib import Path
import argparse,math,struct,json,zlib
import numpy as np
import shapely as sh
F=np.float32
def tile(root,resources):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())['4,7']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 assert len(raw)==size
 end=4+int.from_bytes(raw[:4],'little')
 inst,boxes,*_=json.loads(raw[4:end])
 cars=[[x,z,2*u,2*(2.53 if k==47 else 2.43)*v,a,[]]for k,x,y,z,a,u,_,v,*rest in inst if 44<=k<50]
 assert len(cars)==0
 cover=np.frombuffer(raw,dtype='u1',count=288*288*4,offset=end).reshape(288,288,4)
 crowns=(resources/'Resources/Crowns.bytes').read_bytes()
 assert crowns[:4]==b'ELM1'
 peaks=next((crowns[i+4:i+1204]for i in range(8,len(crowns),1204)if struct.unpack_from('<hh',crowns,i)==(4,7)),bytes(1200))
 with (resources/'Resources/LowReturns.bytes').open('rb')as fp:x,z,w,h=struct.unpack('<4i',fp.read(16))
 assert z+4*h<=1008,'check WoodlandEdge understory too'
 return boxes,cars,cover,peaks,inst

def noise():
 # System.Random(4*319489 + 7*9541) using its seeded
 # subtractive generator, including initialization and discard cycles.
 m=2147483647;t=161803398-(4*319489+7*9541);a=[0]*55+[t];j=1
 for i in range(1,55):
  a[21*i%55]=j;t,j=j,(t-j)%m
 for _ in range(4):
  for k in range(1,56):a[k]=(a[k]-a[1+(k+30)%55])%m
 i,j=0,21
 while True:
  i=i%55+1;j=j%55+1
  a[i]=(a[i]-a[j])%m
  yield F(a[i]/m)

def candidates(boxes,cars,pixels,peaks):
 poses=[]
 for x,z,w,d,t,flat in [*boxes,*cars]:
  p=sh.Polygon(np.array(flat,dtype='f').reshape(-1,2))if flat else None
  poses.append((F(x),F(z),F(w*.5+3),F(d*.5+3),np.cos(F(t)),np.sin(F(t)),p))
 def occupied(x,z):
  for a,b,w,d,c,s,p in poses:
   u=x-a;v=z-b
   if abs(c*u+s*v)>w or abs(c*v-s*u)>d:continue
   # In this cell only 10114 and 10089 carry surveyed polygons.
   # WorldData.Footprint.Contains tests the 3 m margin on those edges.
   if p is None or p.distance(sh.Point(x,z))<3:return True
  return False
 def at(x,z):
  return pixels[min(287,max(0,int(2*(z-1008)))),min(287,max(0,int(2*(x-576))))]
 R=noise().__next__
 def jitter(index):
  return (F(index+.06)+R()*F(.88))*F(7.2)
 primary={};events=[]
 for i in range(400):
  x,z=F(576)+jitter(i%20),F(1008)+jitter(i//20)
  a,b,h=peaks[3*i:3*i+3]
  if h:x,z=F(a+.5+576),F(b+.5+1008)
  r,g,b,a=at(x,z)
  meadow=(r,g,b)==(146,155,67)
  if not meadow and (r,g,b)!=(141,156,69):continue
  woods=a in (9,10,13);scrub=a in (12,14)
  if not(woods or scrub or a==255 and meadow and R()<.47):continue
  skip=occupied(x,z)
  if skip:continue
  pine=R()<(.88 if a==10 else .23 if a==255 else .04)
  scale=R();spread=.36 if scrub else R();spin=R();variant=R()
  event=[i,x,z,pine,scale,spread,spin,variant]
  if woods and R()<.39:
   u=x+(R()-F(.5))*F(4.6);v=z+(R()-F(.5))*F(4.6)
   jittered=at(u,v);event.extend([u,v])
   if 576<=u<720 and 1008<=v<1152 and jittered[0]==146 and jittered[-1]==a:
    event.extend(R()for _ in range(4))
  events.append(tuple(event))
  if not skip:primary[i]=tuple(event)
 return primary,events

if __name__=='__main__':
 if not __debug__:raise RuntimeError('Keep assertions enabled')
 p=argparse.ArgumentParser()
 p.add_argument('--before',type=Path,default=Path('.source-versions/strong-release-01/Unity/Assets'))
 p.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 p.add_argument('--resources',type=Path,default=Path('Unity/Assets'))
 args=p.parse_args()
 a=tile(args.before,args.before)
 b=tile(args.after,args.resources)
 extra=[[x,z,.26,.26,0,[]]for x,z in ((606.313,1024.114),(602.207,1058.989),(598.872,1084.828),(642.945,1060.556))]
 # Only three prior generic houses are superseded by the fitted lots.
 replaced={8,9,11}
 assert [a[4][i][0] for i in sorted(replaced)]==[32,36,26]
 fixed=[v for i,v in enumerate(a[4]) if i not in replaced]
 assert fixed==b[4] and a[1]==b[1] and a[3]==b[3]
 packet=json.loads(Path('scripts/field/whitney/entry/footprints.json').read_text())
 oldboxes=[v for i,v in enumerate(a[0]) if i not in replaced]
 fitted=[v for v in b[0] if len(v[5])]
 assert len(fitted)==2 and len(b[0])==len(oldboxes)+len(extra)+2
 assert [v for v in b[0] if not v[5] and v not in extra]==oldboxes
 assert all(b[0].count(v)==1 for v in extra)
 for name,x,z,skip in [('10114',627,1037,set()),('10089',625.4,1069.3,{10,11})]:
  row,=[v for v in fitted if v[:2]==[x,z]]
  corners=packet['features'][name]['xz'][:-1]
  frame=packet['frames'][name]
  c,s=frame['u']
  if name=='10114':
   ax,bz=frame['origin']
   corners=corners[:15]+[[ax+c*u-s*v,bz+c*v+s*u] for u,v in [(9.555,-2.5154),(9.555,-1.639),(10.3316,-1.639)]]
  assert row[5]==[k for i,p in enumerate(corners) if i not in skip for k in p]
  assert abs(row[4]-math.atan2(s,c))<.000001
  assert sh.Polygon(np.array(row[5]).reshape(-1,2)).is_valid
 assert np.array_equal(a[2][:,:,3],b[2][:,:,3])
 old,first=candidates(*a[:4])
 new,second=candidates(*b[:4])
 changed=sorted(i for i in old.keys()|new.keys() if old.get(i)!=new.get(i))
 assert len(old)==111 and len(first)==111
 assert not changed and first==second,('Seeded draw stream changed',changed)
 print('4,7 retained',len(first),'seeded candidates including sapling decisions,',len(fixed),'unaffected fixed instances preserved, 3 generic bodies replaced by 2 lots')
