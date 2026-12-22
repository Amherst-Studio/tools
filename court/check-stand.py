"""Check the primary 0,-4 Woodland.cs random sequence before draw filters.
Adapted from the isolated cast QA survey. Decode actual packed footprints and
single precision pixel coordinates. This does not assert native visibility.
"""
from pathlib import Path
import argparse,math,struct,json,zlib
import numpy as np
import shapely as sh
F=np.float32
def tile(root):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())['0,-4']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 assert len(raw)==size
 end=4+int.from_bytes(raw[:4],'little')
 inst,boxes,*_=json.loads(raw[4:end])
 cars=[[x,z,2*u,2*(2.53 if k==47 else 2.43)*v,a,[]]for k,x,y,z,a,u,_,v in inst if 44<=k<50]
 assert len(cars)==6
 cover=np.frombuffer(raw,dtype='u1',count=288*288*4,offset=end).reshape(288,288,4)
 crowns=(root/'Resources/Crowns.bytes').read_bytes()
 assert crowns[:4]==b'ELM1'
 peaks=next((crowns[i+4:i+1204]for i in range(8,len(crowns),1204)if struct.unpack_from('<hh',crowns,i)==(0,-4)),bytes(1200))
 with (root/'Resources/LowReturns.bytes').open('rb')as fp:x,z,w,h=struct.unpack('<4i',fp.read(16))
 assert z+4*h<=-576,'check WoodlandEdge understory too'
 return boxes,cars,cover,peaks

def noise():
 # System.Random(new Vector2Int(0,-4).y * 9541) using its seeded
 # subtractive generator, including initialization and discard cycles.
 m=2147483647;t=161803398-4*9541;a=[0]*55+[t];j=1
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
   if p is None or p.contains(sh.Point(x,z)):return True
   # The sole radiusAware polygon on this tile is the new 26-corner wall.
   if len(p.exterior.coords)==27 and a==F(124.9)and b==F(-474.8)and p.distance(sh.Point(x,z))<3:return True
  return False
 def at(x,z):
  return pixels[min(287,max(0,int(2*(z+576)))),min(287,max(0,int(2*x)))]
 R=noise().__next__
 def jitter(index):
  return (F(index+.06)+R()*F(.88))*F(7.2)
 primary={};events=[]
 for i in range(400):
  x,z=jitter(i%20),F(-576)+jitter(i//20)
  a,b,h=peaks[3*i:3*i+3]
  if h:x,z=F(a+.5),F(b+.5-576)
  r,g,b,a=at(x,z)
  meadow=(r,g,b)==(146,155,67)
  if not meadow and (r,g,b)!=(141,156,69):continue
  woods=a in (9,10,13);scrub=a in (12,14)
  if not(woods or scrub or a==255 and meadow and R()<.47):continue
  skip=occupied(x,z)
  if skip and not(x-F(117.146))**2+(z+F(472.087))**2<.01:continue
  pine=R()<(.88 if a==10 else .23 if a==255 else .04)
  scale=R();spread=.36 if scrub else R();spin=R();variant=R()
  event=[i,x,z,pine,scale,spread,spin,variant]
  if woods and R()<.39:
   u=x+(R()-F(.5))*F(4.6);v=z+(R()-F(.5))*F(4.6)
   jittered=at(u,v);event.extend([u,v])
   if 0<=u<144 and -576<=v< -432 and jittered[0]==146 and jittered[-1]==a:
    event.extend(R()for _ in range(4))
  events.append(tuple(event))
  if not skip:primary[i]=tuple(event)
 return primary,events

def check(original,active,stage=False):
 left,cars,cover,peaks=tile(original)
 rows,car2,cover2,peaks2=tile(active)
 assert cars==car2 and peaks==peaks2 and np.array_equal(cover,cover2)
 text=(active/'Amherst/Woodland.cs').read_text()
 assert '117.146f,-472.087f' in text and 'bool clear=!occupied' in text
 if stage:
  assert len(rows)==31
  rows+=[[130.4934,-484.5373,.254,.254,0,[]],[128.6452,-461.0235,.254,.254,0,[]],[133.81185,-472.5952,13.6272061,.292,-1.215733,[]]]
 assert len(left)==7 and len(rows)==34
 old,seeds=candidates(left,cars,cover,peaks)
 first,before=candidates(rows[:31],cars,cover,peaks)
 after,latest=candidates(rows,cars,cover,peaks)
 print(dict(provisional=stage,frozen=len(old),beforeGarden=len(first),afterGarden=len(after),
  stableDrawSequence=seeds==before==latest,lost=sorted(set(old)-set(after)),
  changedByGarden=[i for i in range(400)if first.get(i)!=after.get(i)]))
 assert len(old)==221 and seeds==before==latest
 assert first==after=={i:q for i,q in old.items()if i!=296}

if __name__=='__main__':
 p=argparse.ArgumentParser()
 p.add_argument('--before',type=Path,default=Path('.source-versions/village-park-release-01/Unity/Assets'))
 p.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 p.add_argument('--provisional',action='store_true')
 a=p.parse_args();check(a.before,a.after,a.provisional)
