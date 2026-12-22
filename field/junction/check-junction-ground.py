"""Read-only test for the public Main and Whitney pavement. Use --source
with --roads to verify a staged marks build before installing the pack.
"""
import argparse, hashlib, json, runpy, struct, subprocess, sys, zlib
from pathlib import Path
import numpy as np
import shapely as sh
if not __debug__: raise RuntimeError('Keep assertions enabled')
sys.path.insert(0,'scripts/park')
from packed import sha,readjson,material
inspector=runpy.run_path('scripts/field/strong/check-strong-paint.py')
pageTools=runpy.run_path('scripts/field/crossing/check-ramp-atlas.py')
folder=Path(__file__).resolve().parent
prior=Path('.source-versions/whitney-release-01/Unity/Assets')
world=Path('StreamingAssets/Amherst')
keys=[(3,10),(3,11)]
data=readjson(folder/'ground.json')
assert sha((folder/'ground.json').read_bytes())=='aead010313583c2ad753dcf6f68eae41714aa3958f33b9409306d20b28e1999e'
road=sh.Polygon(data['road'])
walks=[sh.Polygon(p) for p in data['walks'].values()]
axes={473:'north',963:'south',2851:'main'}
widths={473:6.4008,963:6.4008,2851:10.3632}
lines={rid:sh.LineString(data[name]) for rid,name in axes.items()}
def node(name,js,raw=b''):
 code="""import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const m=await import(pathToFileURL(process.argv[2])), b=readFileSync(0)
"""+js
 return subprocess.check_output(['node','--input-type=module','-e',code,"probe",str(folder/name)],input=raw)

def signed(points,polygon):
 return np.where(sh.contains(polygon,points),1.,-1.)*sh.distance(points,polygon.boundary)
def easing(t):
 t=np.clip(t,0,1)
 return t*t*(3-2*t)
def upper(x,z):
 g=np.zeros(x.shape,'u1')
 s=(x>494)&(x<570.5)&(z>1536.5)&(z<1613)
 u,v=x[s],z[s]
 pts=sh.points(u,v)
 tie=np.minimum.reduce([u-np.where(v<1581,494,498),np.where(v<1581,570.5,566)-u,v-1536.5,1613-v])
 walk=np.maximum.reduce([signed(pts,w)for w in walks])
 strength=easing(tie/2.25)*easing((walk+3.4)/1.3)*easing((.75-signed(pts,road))/.75)
 g[s]=2*np.floor(127*strength+.5).astype('u1')
 return g
def returns(f):
 assert f[:4]==b'YRD1'
 pos=4
 d={}
 while pos<len(f):
  i,j,n=struct.unpack_from('<hhI',f,pos)
  assert (i,j)not in d
  d[i,j]=f[pos+8:pos+8+n]
  pos+=8+n
 assert pos==len(f)
 return d
def check_return(site):
 raw=(prior/world/'aprons.bin').read_bytes()
 assert sha(raw)=='5f0fca59b79217008d1ceb9a77c928b576435962cc67ec6c5c33ca7f14e54426'
 new=node('return.mjs','process.stdout.write(m.refreshReturn(b))',raw)
 assert sha(new)=='6c4e97015a78536f83350e809e77a7aa259c6faa6c674b0c7fb7c6ad15cf2c34'
 if site:assert new==(site/world/'aprons.bin').read_bytes()
 before,after=returns(raw),returns(new)
 assert list(before)==list(after) and {k for k in before if before[k]!=after[k]}==set(keys)
 pages=[]
 for k in keys:
  a,b=[np.frombuffer(zlib.decompress(v[k],-15),'u1').reshape(290,290,4)for v in (before,after)]
  assert np.array_equal(a[:,:,1:],b[:,:,1:])
  z,x=np.mgrid[:290,:290]*.5-.25;z+=k[1]*144;x+=432
  q=(x>511)&(x<562)&(z>1557)&(z<1614)
  u,v=x[q],z[q];pts=sh.points(u,v)
  t=easing(np.minimum.reduce([(u-511)/11,(562-u)/12,(v-1557)/10,(1614-v)/14]))
  inset=np.maximum.reduce([widths[r]/2-sh.distance(lines[r],pts) for r in axes])
  dist=t*signed(pts,road)+(1-t)*(inset-1.25)
  red=a[:,:,0].copy()
  assert not red[q].any()
  red[q]=np.floor(np.clip(80+64*dist,0,160)+.5)
  assert np.array_equal(b[:,:,0],red),'Unexpected signed return'
  pages.append(red)
 assert np.array_equal(pages[0][-2:],pages[1][:2])
 return np.concatenate([p[1:-1,1:-1]for p in pages]).astype(float)

def footprint(a):
 r,g,b,cc=a.transpose(2,0,1).astype('f4')
 return np.stack([cc,(cc!=2)&((r>1.46*b)|(g>1.35*b)),(cc!=2)&(g>=120)&(g>r)&(g>b*1.7),g>r,r==146,(r==141)&(g==156)&(b==69)])
def fields(site):
 a=np.concatenate([inspector['region'](prior,k)[3]for k in keys])
 raw=node('apron.mjs',"""
for(const [i,k]of ['3,10','3,11'].entries())m.junctionApron(k,b.subarray(i*331776,(i+1)*331776))
process.stdout.write(b)""",a.tobytes())
 n=np.frombuffer(raw,'u1').reshape(a.shape)
 if site:assert np.array_equal(n,np.concatenate([inspector['region'](site,k)[3]for k in keys]))
 assert [sha(p.tobytes())for p in np.split(n,2)]==['73407940e8d4b9049b429460c2111df344732d237e9b65dd34964af69339f33a','f32492b899d46f30ce3107e1554c9e3e9215f72d3b6433f9fa7a885ad3350816']
 changed=(a!=n).any(2)
 assert [v.sum()for v in np.split(changed,2)]==[1200,731]
 assert np.all(a[changed,:3]>[146,146,67])
 assert np.array_equal(footprint(a),footprint(n)),'Alpha, traction, tree or grass candidate changed'
 return n

def verify_verge(site):
 z,x=np.mgrid[:578,:290]*.5-.25;x+=432;z+=1440
 high=upper(x,z)
 assert [np.count_nonzero(v)for v in np.split(high[1:-1,1:-1],2)]==[2531,2283]
 raw=node('apron.mjs',"""
const q=Buffer.alloc(578*290)
m.junctionVerge((i,k,r,g,occupied)=>{
 if(r||occupied||g%2||i<863||i>=1153||k<2879||k>=3457)throw Error('Outside shading')
 q[(k-2879)*290+i-863]=g
})
process.stdout.write(q)""")
 assert raw==high.tobytes()
 if not site:return
 pieces=[]
 for k in keys:
  p,c,_,_=inspector['region'](site,k)
  floor=p[np.isin(c,[-6,-17,-18,-28])]
  pieces.append(sh.polygons(floor))
 merged=sh.union_all(np.concatenate(pieces))
 assert merged.bounds[0]>433 and merged.bounds[2]<575
 inside=np.zeros_like(high)
 window=(x>486)&(x<575)&(z>=1530)&(z<1638)
 assert sh.box(487,1531,574,1637).contains(merged)
 inside[window]=sh.distance(sh.points(x[window],z[window]),merged)<.74
 g=high|inside
 for walks,rel in [(False,Path('Resources/CurbMargins.bytes')),(True,world/'walks.bin')]:
  a,b=[pageTools['pages'](root/rel,walks) for root in (prior,site)]
  assert {k:v for k,v in a.items()if k not in keys}=={k:v for k,v in b.items()if k not in keys}
  for j,k in enumerate(keys):
   expected=pageTools['plane'](a[k],walks).copy() if k in a else np.zeros((290,290,4 if walks else 2),'u1')
   base=expected[:,:,1]
   # Northern neighboring rooftops and drives already clear 2,743
   # grass texels. None overlap the new walk or its maintained verge.
   assert np.count_nonzero(base)==(2743 if j==0 else 0)
   assert not (base&254).any() and not expected[:,:,0].any()
   edit=g[288*j:288*j+290]
   assert not (edit[base>0]).any()
   expected[:,:,1]=np.maximum(base&254,edit&254)|((base|edit)&1)
   actual=pageTools['plane'](b[k],walks)
   assert np.array_equal(actual,expected),(rel,k,np.count_nonzero(actual!=expected))
 return int(inside.sum())
def support(ink,rgba,r):
 # Overlay every non-asphalt nearest-neighbor square expanded to match
 # the fragment shader jitter. Split intersections at all SDF cell edges.
 # Bilinear minima occur on the boundaries. Along each clipped edge
 # inspect both endpoints and any stationary point of the quadratic.
 j,i=np.nonzero(~material(rgba))
 x,z=432.25+i*.5,1440.25+j*.5
 extent=.25+.00093*.5*144
 samples=sh.box(x-extent,z-extent,x+extent,z+extent)
 lookup=sh.intersects(samples,ink)
 minimum=255.
 location=None
 for a,b,patch in zip(i[lookup],j[lookup],samples[lookup]):
  limit=patch.intersection(ink)
  for y in [b-1,b]:
   for u in [a-1,a]:
    x0,z0=432.25+u*.5,1440.25+y*.5
    shape=sh.intersection(limit,sh.box(x0,z0,x0+.5,z0+.5))
    for part in sh.get_parts(shape):
     for ring in sh.get_rings(part) if part.geom_type=='Polygon' else [part]:
      vertices=sh.get_coordinates(ring)
      if not len(vertices):continue
      def value(p):
       s,t=2*(p-[x0,z0])
       return (1-t)*((1-s)*r[y,u]+s*r[y,u+1])+t*((1-s)*r[y+1,u]+s*r[y+1,u+1])
      for c,d in zip(vertices,np.roll(vertices,1,axis=0)):
       f0,f1,fm=value(c),value(d),value((c+d)*.5)
       q=2*(f0+f1-2*fm)
       if f0<minimum:minimum,location=f0,c
       if q>0:
        t=(f0+q-f1)/(2*q)
        if 0<t<1:
         v=c+t*(d-c)
         if value(v)<minimum:minimum,location=value(v),v
 assert minimum>80+64*(.095+.058)*.5,(minimum,location)
 return dict(mixedCells=int(lookup.sum()),minReturn=round(float(minimum),5))
def lanes(site,rgba):
 routes=readjson((site or prior)/world/'routes.bin')['roads']
 profiles=readjson((site or prior)/'Resources/RoadRules.json')['profile']
 z,x=np.mgrid[:576,:288]*.5+.25;z+=1440;x+=432
 window=(x>492)&(x<572)&(z>1534)&(z<1615)
 pts=sh.points(x[window],z[window])
 solid=np.abs(rgba[window,:3].astype(int)-[89,86,101]).sum(1)<39
 loose=footprint(rgba)[1].astype(bool)
 boxes=sh.box(x[loose]-.25,z[loose]-.25,x[loose]+.25,z[loose]+.25)
 output={}
 for rid,line in lines.items():
  name,kind,t=routes[rid]
  coords=np.array(t).reshape(-1,2)
  start=np.flatnonzero((coords==line.coords[0]).all(1)).item()
  end=start+len(line.coords)
  assert np.array_equal(coords[start:end],line.coords)
  assert all(w==widths[rid]for w in profiles[rid][3][start:end])
  inset=widths[rid]*.5-sh.distance(pts,line)
  inside=inset>=np.sqrt(2)*.25
  assert solid[inside].all(),(name,np.count_nonzero(~solid[inside]))
  # Contact is checked against the complete square, not a sampled centre.
  axis=line.intersection(sh.box(492,1534,572,1615))
  gap=sh.distance(boxes,axis).min()-(min(1.77,widths[rid]*.22)+.975)
  assert gap>=(2.534 if rid==2851 else .709),(name,gap)
  output[name]=dict(swept=int(inside.sum()),tireClearance=round(float(gap),5))
 return output
def check(site,roads):
 n=fields(site)
 rr=check_return(site)
 gg=verify_verge(site)
 report=dict(changedRGB=[1200,731],changedUpperG=[2531,2283],occupancy=gg,lanes=lanes(site,n))
 scope=sh.box(514,1560,555,1601)
 for key in keys:
  k,t=inspector['marks'](roads,key)
  p=sh.polygons(t)
  ink=sh.union_all(p[(k<2)&sh.intersects(p,scope)])
  expected=86.05797 if key==(3,10) else 86.35527
  cover=support(ink,n,rr)
  assert abs(cover['minReturn']-expected)<.0001
  d=inspector['inspect'](prior,key,scope,site or prior,roads)
  for name,result in d.items():
   if name in ['3x3','6x12','12x6','12x12']:
    assert result[0]==0 and result[1]>10 and not result[2],(name,result)
   if name.startswith('slot'):assert not result[0] and not result[2],(name,result)
  report[str(key)]=dict(support=cover,vertical=d)
 return report
if __name__=='__main__':
 cli=argparse.ArgumentParser(description=__doc__)
 cli.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
 cli.add_argument('--source',action='store_true')
 cli.add_argument('--roads',type=Path)
 args=cli.parse_args()
 print(json.dumps(check(None if args.source else args.assets,args.roads or args.assets),indent=2))
