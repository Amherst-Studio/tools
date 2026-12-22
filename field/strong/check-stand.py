"""Check 0,1 primary planting before draw filters. The Westgate snapshot
controls the original sequence. Compare the packed upgraded cell and confirm
the one pole exclusion without removing the draws which other trees inherit.
Adapted from scripts/court/check-stand.py. Not a native visibility test.
"""
import argparse,struct,json,zlib
from pathlib import Path
import numpy as np
import shapely as sh
F=np.float32

def tile(root):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())['0,1']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 assert len(raw)==size
 end=4+int.from_bytes(raw[:4],'little')
 inst,boxes,*_=json.loads(raw[4:end])
 cars=[[x,z,2*u,2*(2.53 if k==47 else 2.43)*v,a,[]]for k,x,y,z,a,u,_,v,*tail in inst if 44<=k<50]

 cover=np.frombuffer(raw,dtype='u1',count=288*288*4,offset=end).reshape(288,288,4)
 crowns=(root/Path('Resources/Crowns.bytes')).read_bytes()
 assert crowns[:4]==b'ELM1'
 peaks=next((crowns[i+4:i+1204]for i in range(8,len(crowns),1204)if struct.unpack_from('<hh',crowns,i)==(0,1)),bytes(1200))
 with (root/Path('Resources/LowReturns.bytes')).open('rb')as fp:x,z,w,h=struct.unpack('<4i',fp.read(16))
 assert z+4*h<=144,'check WoodlandEdge understory too'
 return boxes,cars,cover,peaks

def noise():
 # System.Random(new Vector2Int(0,1).y * 9541) using its seeded
 # subtractive generator, including initialization and discard cycles.
 m=2147483647;t=161803398-9541;a=[0]*55+[t];j=1
 for i in range(1,55):
  a[21*i%55]=j;t,j=j,(t-j)%m
 for _ in range(4):
  for k in range(1,56):a[k]=(a[k]-a[1+(k+30)%55])%m
 i,j=0,21
 while True:
  i=i%55+1;j=j%55+1
  a[i]=(a[i]-a[j])%m
  yield F(a[i]/m)

def candidates(boxes,cars,pixels,peaks,preserve=False):
 poses=[]
 for x,z,w,d,t,flat in [*boxes,*cars]:
  p=sh.Polygon(np.array(flat,dtype='f').reshape(-1,2))if flat else None
  poses.append((F(x),F(z),F(w*.5+3),F(d*.5+3),np.cos(F(t)),np.sin(F(t)),p))
 def occupied(x,z):
  for a,b,w,d,c,s,p in poses:
   u=x-a;v=z-b
   if abs(c*u+s*v)>w or abs(c*v-s*u)>d:continue
   if p is None or p.contains(sh.Point(x,z)):return True

  return False
 def at(x,z):
  return pixels[min(287,max(0,int(2*(z-144)))),min(287,max(0,int(2*x)))]
 R=noise().__next__
 def jitter(index):
  return (F(index+.06)+R()*F(.88))*F(7.2)
 primary={};events=[]
 for i in range(400):
  x,z=jitter(i%20),F(144)+jitter(i//20)
  a,b,h=peaks[3*i:3*i+3]
  if h:x,z=F(a+.5),F(b+.5+144)
  r,g,b,a=at(x,z)
  meadow=(r,g,b)==(146,155,67)
  if not meadow and (r,g,b)!=(141,156,69):continue
  woods=a in (9,10,13);scrub=a in (12,14)
  if not(woods or scrub or a==255 and meadow and R()<.47):continue
  skip=occupied(x,z)
  if skip and not(preserve and i==141 and x==11.5 and z==196.5):continue
  pine=R()<(.88 if a==10 else .23 if a==255 else .04)
  scale=R();spread=.36 if scrub else R();spin=R();variant=R()
  event=[i,x,z,pine,scale,spread,spin,variant]
  if woods and R()<.39:
   u=x+(R()-F(.5))*F(4.6);v=z+(R()-F(.5))*F(4.6)
   jittered=at(u,v);event.extend([u,v])
   if 0<=u<144 and 144<=v<288 and jittered[0]==146 and jittered[-1]==a:
    event.extend(R()for _ in range(4))
  events.append(tuple(event))
  if not skip:primary[i]=tuple(event)
 return primary,events


def check(before,after):
 b,c=tile(before),tile(after)
 assert b[1]==c[1] and b[3]==c[3], 'Changed car or crown input'
 assert b[0]==c[0][:len(b[0])] and len(c[0])==len(b[0])+3, 'Unexpected footprint edits'
 poles=c[0][len(b[0]):]
 assert poles[0]==[11.27,196.49,.28,.28,0,[]], 'Strong Street pole 11677'
 code=''.join((after/'Amherst/Woodland.cs').read_text().split())
 assert 'cell.x==0&&cell.y==1&&i==1&&j==7&&(point-newVector2(11.5f,196.5f)).sqrMagnitude<.0001f' in code
 assert 'if(!formerRoot)continue;' in code and 'boolclear=!occupied' in code
 old,seq=candidates(*b)
 trial,altered=candidates(*c)
 now,current=candidates(*c,preserve=True)
 assert len(old)==116 and old[141][1:3]==(11.5,196.5)
 assert old[141][1]-poles[0][0]<.28
 assert seq==current and now=={i:v for i,v in old.items()if i!=141}
 # Isolate the cause. Neither the raster edits nor the other poles should
 # change draws. Check that failing to consume 141 really would cause drift.
 only_poles=candidates(b[0]+poles[1:],b[1],c[2],b[3])
 assert only_poles==(old,seq) and altered!=seq
 changed=[k for k in old.keys()&trial.keys()if old[k]!=trial[k]]
 assert set(old)-set(trial)=={141,182} and len(changed)==45
 print(json.dumps(dict(tile='0,1',before=len(old),surviving=len(now),dropped=141,stableDraws=True,
    withoutFix=dict(variantOrPoseChanges=len(changed),lost=sorted(set(old)-set(trial))))))
if __name__=='__main__':
 if not __debug__:raise RuntimeError('Requires assertions')
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--before',type=Path,default=Path('.source-versions/westgate-release-01/Unity/Assets'))
 parser.add_argument('--after',type=Path,default=Path('Unity/Assets'))
 args=parser.parse_args()
 check(args.before,args.after)

