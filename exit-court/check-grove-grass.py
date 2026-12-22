"""Replay 35 Roadside grass patches over Grove against packed walk and deck panels.
Run at repository root. Read-only. A visible contact is estimated from plant bounds
at full height, before the renderer shortens blades at 18–29 metres.
"""
import json,math,runpy,struct,sys,zlib
from collections import Counter
from pathlib import Path
import numpy as np
sys.path.insert(0,'scripts/park')
from grade import Heights
stand=runpy.run_path(str(Path('scripts/next-court/check-3528-stand.py')))
seeded,F=stand['seeded'],np.float32
root=Path('Unity/Assets')
base=Path('.source-versions/court-drive-release-01/Unity/Assets')

def masks(root,cx):
 # WalkFields uses one texel of overlap for jitter beyond a 144 m seam.
 with (root/'StreamingAssets/Amherst/walks.bin').open('rb')as f:
  assert f.read(4)==b'WKS1'
  for _ in range(struct.unpack('<i',f.read(4))[0]):
   i,j,at,n=struct.unpack('<hh2I',f.read(12))
   if (i,j)==(cx,-3):
    f.seek(at)
    page=np.frombuffer(zlib.decompress(f.read(n),-15),'u1').reshape(290,290,4)
    break
  else:return lambda x,z:False
 def protected(x,z):
  _,g,b,a=page[1+math.floor(2*(z+432)),1+math.floor(2*(x-144*cx))]
  return (g&1)!=0 or b>=65 or a>=65
 return protected

def distances(cx):
 src=Path('Unity/Assets')
 d=src/'StreamingAssets/Amherst'
 i,n,s=json.loads((d/'index.bin').read_text())[f'{cx},-3']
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
   if min(x,X)>235 or max(x,X)<90 or min(z,Z)>-320 or max(z,Z)<-480:continue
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
 def at(x,z):return cover[max(0,min(287,int(2*(z+432)))),max(0,min(287,int(2*(x-cx*144))))]
 for i in range(21 if cx==0 else 24,24 if cx==0 else 26):
  for j in range(-71,-64):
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
     if not clear(xx,zz):yield float(xx),float(zz),typ,int(a),scale,scale*(1.12 if border else .78),rot+q*73,i,j

def read(root,cx):
 path=root/'StreamingAssets/Amherst'
 at,n,size=json.loads((path/'index.bin').read_bytes())[f'{cx},-3']
 with (path/'world.bin').open('rb')as fp:
  fp.seek(at);raw=zlib.decompress(fp.read(n))
 end=4+int.from_bytes(raw[:4],'little')+288*288*4
 return np.frombuffer(raw,dtype='f',offset=end).reshape(2,-1,3,3),np.frombuffer(raw,dtype='u1',count=288*288*4,offset=end-288*288*4).reshape(288,288,4)
def panels(q):
 return q[0,np.isin(q[1,:,0,0],[-6,-17,-18,-19,-28,-30,-32])]

added=[];prior=[];plants=[]
for cx in (0,1):
 old,_=read(base,cx)
 q,cover=read(root,cx)
 n=old.shape[1]
 assert q.shape[1]>n and np.array_equal(q[:,:n],old)
 added.append(panels(q[:,n:]))
 prior.append(panels(old))
 candidates=list(grass(cx,cover,masks(root,cx)))
 assert candidates==list(grass(cx,cover,masks(base,cx))), 'changed jitter or walk mask'
 plants.extend(candidates)
new=np.concatenate(added)
prior=np.concatenate(prior)
t=Heights(root)
t.x0,t.z0=123,-429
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
tops=[]
for label in ('Tuft','WildGrass','Bracken'):
 raw=(root/'Resources'/(label+'.bytes')).read_bytes()
 parts,_,n,_=struct.unpack_from('<4i',raw)
 assert parts==1
 tops.append(float(np.ptp(np.frombuffer(raw,'f',8*n,16).reshape(-1,8)[:,1])))

def skip(row):
 x,z=row[:2]
 i,j=row[-2:]
 grove=(i==22 and -68<=j<=-67)or(i==23 and j==-66)or(i==24 and -67<=j<=-66)
 if not grove:return None
 pad=138<x<140 and -392<z< -389
 link=147<x<150 and -401.24<z< -391.6
 step=135.8<x<136.4 and -400.2<z< -399.5
 if pad or link or step:
  own=probe(row,added[i//24])
  assert probe(row,prior)<.001 and abs(own-probe(row,new))<.00001
  if own>.001:return 'pad' if pad else 'link' if link else 'step'
 if 132<x<132.42 and -404.2<z< -403.5:
  q=F(x)+F(.24),F(z)-F(.04)
  if probe(q,added[0])>.001:
   assert probe(row,new)<=.001 and .13<probe(q,new)<.18
   return 'toe'
 return None
lost=Counter();kept=Counter();tested=[]
for p in plants:
 tag=skip(p)
 tip=tops[p[2]]*p[5]-.012
 h=probe(p,new)
 if tag:
  if tag!='toe':assert .001<h<tip,(tag,p,h,tip)
  lost[tag]+=1
  tested.append((p[0],p[1],tag))
 elif h>.001:
  assert h>tip,('unprotected plant',p,h,tip)
  kept['high']+=1
 else:kept['off']+=1
assert len(plants)==1217 and lost==dict(pad=1,link=15,step=1,toe=5)and kept['high']==21,(lost,kept,len(plants))
assert len({(p[0],p[1])for p in plants})==len(plants)
road=Path(sys.argv[1])if len(sys.argv)>1 else root/'Amherst/Roadside.cs'
code=road.read_text()
start=code.index('if(grove){')
stop=code.index('patch.Add(type,')
assert code.index('var position=p+new Vector2(R()')<start<stop
assert 'R()'not in code[start:stop]and 'WalkLift(position+new Vector2(.24f,-.04f))'in code[start:stop]
assert 'if((pad||link||step)&&WalkLift(position)>.001f)continue;'in code[start:stop]
print(json.dumps(dict(candidates=len(plants),retained=sum(kept.values()),highUnderDeck=kept['high'],suppressed=lost)))
