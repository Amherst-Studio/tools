"""Rebuild the Strong Street mask edits from the actual -6/-28 floors and
the pre/post curb runs. Check the half-metre asphalt support of the ladder.
All assets and manifests are read-only.
"""
from pathlib import Path
import argparse, json, runpy, sys
import numpy as np
import shapely as sh
if not __debug__:raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,str(Path(__file__).resolve().parent))
from strong_atlas import prior, current, world, packet, digest, sha, scope
from packed import readjson, readchunk, triples
packed=runpy.run_path('scripts/field/crossing/check-ramp-atlas.py')
pages,plane=packed['pages'],packed['plane']
# Match the physical distance formula independently, in metric space.
def margin(rows):
 r=np.zeros((290,290,2),dtype='u1')
 I=np.arange(290)
 for p,q,side,a,b,h0,h1 in rows:
  x0,z0=p; x1,z1=q
  ux,uz=x1-x0,z1-z0
  length=np.hypot(ux,uz)
  if length<.08:continue
  ux/=length;uz/=length
  width=max(e['edge']+e['width']for e in (a,b))+2.1
  x=I*.5-.25;z=x+144
  k=np.flatnonzero((x>=min(x0,x1)-width)&(x<=max(x0,x1)+width))
  j=np.flatnonzero((z>=min(z0,z1)-width)&(z<=max(z0,z1)+width))
  X,Z=np.meshgrid(x[k]-x0,z[j]-z0)
  d=side*(ux*Z-uz*X)
  raw=ux*X+uz*Z
  t=np.clip(raw/length,0,1)
  end=np.abs(raw-length*t)
  fade=np.exp(-4.4*end**2)*np.clip(((h0+t*(h1-h0))-.028)/.11,0,1)
  fade[(end>1.14)|(d< -1.6)|(d>width)|(fade<.002)]=0
  def mix(key):return a[key]+t*(b[key]-a[key])
  inner=mix('edge');outer=inner+mix('width')
  groove=np.exp(-6.15*(d+.119)**2)
  edges=.74*np.exp(-np.minimum(6*(d-.33)**2,8*np.minimum((d-inner)**2,(d-outer)**2)))
  red=255*fade*np.maximum(groove,edges)
  green=255*fade*np.clip((inner-.39)*2.33,0,1)*np.clip((d-.03)*2.03,0,1)*np.clip((outer+1.81-d)*.56,0,1)
  patch=np.floor(np.stack([red,green],axis=-1)+.5).astype('u1')
  patch[:,:,1]&=254
  r[np.ix_(j,k)]=np.maximum(r[np.ix_(j,k)],patch)
 return r

def masks(root):
 fields=[]
 for walks,rel,signature in [
  (False,Path('Resources/CurbMargins.bytes'),'9d3bf5159328b4b081c7ac66f1954402ca10dab3786b27ff6bc7b548b76a3f70'),
  (True,world/'walks.bin','ca5b73738d863dffdd18d20d1f915574147d7741dfdf917769012434d152399a')]:
  assert digest(prior/rel)==signature
  a,b=[pages(folder/rel,walks)for folder in (prior,root)]
  assert list(a)==list(b)
  assert [k for k in a if a[k]!=b[k]]==([] if root==prior else [(0,1)])
  fields.append([plane(p[0,1],walks)for p in (a,b)])
 for curb,walk in zip(*fields):
  assert np.array_equal(walk[:,:,:2],curb),'walk and verge mask fragments disagree'
 return fields[-1]

def occupancy(body,x,z):
 pts=sh.points(x,z)
 p,k,_=body
 # saveMargins uses the public walk and driveway triangles. None of
 # the separate school paths intersect this 0,1 junction.
 return sh.distance(pts,sh.union_all(sh.polygons(p[np.isin(k,[-6,-28])])) )<.74

def inspect(root,path):
 a,b=masks(root)
 z,x=np.mgrid[:290,:290]*.5-.25;z+=144
 window=(x>30)&(x<67)&(z>191)&(z<225)
 old,new=packet(prior),packet(root)
 for body,field in [(old,a),(new,b)]:
  wish=occupancy(body,x[window],z[window])
  error=wish!=(field[window][:,1]&1)
  assert not error.any(),('walk occupancy',error.sum(),np.c_[x[window],z[window]][error][:10])
 expected=a.copy()
 expected[:,:,1][window]&=254
 expected[:,:,1][window]|=occupancy(new,x[window],z[window])
 rows=readjson(path)
 retained=rows['retained']
 initial=margin(retained+rows['removed'])
 final=margin(retained+rows['added'])if root!=prior else initial
 recorded=a[:,:,:2].copy()
 recorded[:,:,1]&=254
 # The negative side of Strong Street and unrelated neighbours keep
 # their original R and G fields. Both positive-side endpoints retain
 # the next run to resolve the up-to-1.14 m feather.
 affected=(initial!=final).any(2)
 assert not affected[~window].any()
 failed=affected & (initial!=recorded).any(2)
 assert not failed.any(),('other verge crosses edited margin',failed.sum(),np.c_[x[failed],z[failed]][:4])
 check=(initial>0).any(2)&window
 assert np.array_equal(initial[check],recorded[check]),'verify retained margin arguments'
 expected[:,:,0][affected]=final[:,:,0][affected]
 expected[:,:,1][affected]=(expected[:,:,1][affected]&1)|final[:,:,1][affected]
 mismatch=(expected!=b).any(2)
 assert not mismatch.any(),('unexplained margin edit',int(mismatch.sum()),np.c_[x[mismatch],z[mismatch]][:12])
 changed=(a!=b).any(2)
 return dict(curbRuns=[len(rows[k])for k in ('removed','added')],changed=int(changed.sum()),
             red=int((a[:,:,0]!=b[:,:,0]).sum()),highG=int((((a[:,:,1]^b[:,:,1])&254)>0).sum()),
             lowG=int((((a[:,:,1]^b[:,:,1])&1)>0).sum()),mask=sha(b))

def coverage(root):
 # Cover all contracted paint, including the GroundMix diffuse jitter
 # of 0.5 * .00093 * 144 m on both axes.
 a,n=next((a,n)for i,j,a,n in readjson(root/'Resources/RoadRules.json')['index'] if(i,j)==(0,1))
 packet2=readchunk(root/world/'paint.bin',a,n)[13*845:13*1132]
 assert sha(packet2)=='273a448407ef47d17ff752dcedab0ac29975421f3cb54f32b13ab32a6308a3bc'
 k,t=triples(packet2,(0,1))
 ink=sh.union_all(sh.polygons(t))
 old,now=packet(prior)[2],packet(root)[2]
 assert sha(now)=='cea8de472511b2c959232eb68b0e9ed2a5332d628fbee28de6b32847e7ca08a2','Unexpected apron'
 assert np.array_equal(old[:,:,3],now[:,:,3]),'Land-cover class changed'
 changed=(old!=now).any(2)
 assert changed.sum()==157
 assert np.all((now[changed,:3]==[89,86,101]).all(1)|(now[changed,:3]==[111,139,67]).all(1))
 assert np.sum((now[changed,:3]==[89,86,101]).all(1))==15
 colors=now[96:167,64:134]
 asphalt=np.all(colors[:,:,1:3]==[86,101],2)&(colors[:,:,0]>=79)&(colors[:,:,0]<=89)
 z,x=np.mgrid[96:167,64:134]*.5;z+=144
 for jitter,count in [(0,254),(.067,291)]:
  f=sh.box(x-jitter,z-jitter,x+.5+jitter,z+.5+jitter)
  touched=sh.area(sh.intersection(f,ink))>1e-9
  assert touched.sum()==count
  missed=touched&~asphalt
  assert not missed.any(),('paint leaves asphalt',np.c_[x[missed]+.25,z[missed]+.25])
 return dict(rgbSamples=int(changed.sum()),inkArea=round(ink.area,6),paintSquares=254,jitterSupport=291)

if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--control',action='store_true')
 cli.add_argument('--rows',type=Path,default=Path(__file__).with_name('margins.json'))
 cli.add_argument('--root',type=Path,default=current)
 args=cli.parse_args()
 data=inspect(prior if args.control else args.root,args.rows)
 if not args.control:data.update(coverage(args.root))
 print(json.dumps(data,indent=2))
