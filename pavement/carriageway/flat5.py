"""Check flat paint against the rendered asphalt mask at junctions."""
from stripe3 import *
from functools import lru_cache

@lru_cache(None)
def atlas():
 data=(m/'groundedge.bin').read_bytes()
 magic,n=struct.unpack_from('<II',data)
 assert magic==0x314b5747
 return data,{(x,y):(o,s) for x,y,o,s in struct.iter_unpack('<hhii',data[8:8+n*12])}

@lru_cache(32)
def asphalt(x,y):
 data,index=atlas()
 if (x,y) not in index:return None
 o,s=index[x,y]
 return np.frombuffer(zlib.decompress(data[o:o+s],-15),'u1').reshape(290,290,4)

def interior(x,y,q):
 # Require pavement all around the witness, including the outside
 # of the putative curb. A grass return breaks this ring.
 angle=np.arange(12)*np.pi/6
 pts=q[:,None,:]+np.vstack([[0,0],np.stack([np.cos(angle),np.sin(angle)],1)*.92])
 pix=np.floor(pts*2).astype(int)
 good=np.zeros(pix.shape[:2],bool)
 for dx in range(x-1,x+2):
  for dy in range(y-1,y+2):
   i,j=(pix-[288*dx,288*dy]).transpose(2,0,1)
   sel=(i>=0)&(i<288)&(j>=0)&(j<288)
   if not sel.any():continue
   page=asphalt(dx,dy)
   if page is None:continue
   r,g,b,a=page[j[sel]+1,i[sel]+1].T
   good[sel]=(a>=128)&(r>=130)
 return good.all(1)

def mouths():
 graph=roadgraph()
 # Include genuine service entrances but exclude parallel forks.
 for j,i in enumerate(R):
  if i in omit or carriageway(i):continue
  for a,d in [(A[j],U[j]),(B[j],-U[j])]:
   legs=graph.get(tuple(a),[])
   if len(legs)==2 and min(abs(d@v) for _,_,v in legs)<.82:
    yield a,max(h for _,h,_ in legs)+3
 yield from junctions(graph)

def flat(src,cells=None):
 sites=bins(mouths())
 for x,y,k,p,ids in active(src,set(sites) if cells is None else cells):
  if not len(p) or not sites[x,y]:continue
  near=endhits(p,sites[x,y])
  if not near.any():continue
  q=p.mean(1)
  hit=np.zeros(len(p),bool)
  sel=near&(k>=2)
  if sel.any():hit[sel]=interior(x,y,q[sel])
  # Clear the short, undivided University throat between the circle
  # and the next junction. The outer stubs end before the grass nose.
  throat=(q[:,1]>1754)&(q[:,1]<1772)&(q[:,0]>-1476)&(q[:,0]<-1455)
  hit|=throat&(k>=2)
  gp=chunks(k,p)
  # Include paired strip fragments across neighbouring terrain facets.
  for ii in batches(gp):
   if k[ii[0]]>=2:
    if not hit[ii].any():continue
    take=limited(ii,hit,p)
   else:
    if not (near[ii]|throat[ii]).any():continue
    width,length,ab=stroke(p[ii])
    if not (.122<=width<.154 and length>.18):continue
    take=limited(ii,near|throat,p)
   yield 'flat',q[take].mean(0),ids[take],int(k[ii[0]])

def west(src):
 # The two surveyed ladders share pavement with no intermediate refuge.
 a=np.array([-1412.2,1020.7])
 arms=[arm for arm in rails() if arm[-1] in (4056,4057)]
 assert len(arms)==2
 ids=[]
 for x,y,k,p,o in active(src,set(bins([(a,12)]))):
  for arm in arms:ids.extend(o[stripe_hits(p,k,arm)])
 if len(set(ids))<12:return []
 l=np.array([-1412.1,1018.15]);r=np.array([-1412.9,1027.55])
 n=(r-l)[::-1]*[1,-1]/math.dist(l,r)
 graphics=[marking(l+s*n,r+s*n,.165) for s in (-1.35,1.35)]
 for j in range(8):
  c=l+(r-l)*((j+.5)/8)
  graphics.append(marking(c-1.25*n,c+1.25*n,.47))
 return [('west_ladder',a,np.unique(ids),graphics)]

def seal(dst):
 # Mirror PaintClean.Apply on disk. Keep every byte offset stable.
 raw=np.memmap(dst/'paint.bin',record,'r+')
 idx=np.array(sorted(offsets(dst/'paintfix.bin')|edges),int)//13
 raw['p'][idx,1:]=raw['p'][idx,:1]
 raw.flush()
def refine(events,raw):
 # Service aprons interrupt only the near edge. Never cut the
 # through centre or lane divider because a driveway is present.
 forks=bins((np.array(a),24) for a,legs in roadgraph().items() if transition(a,legs))
 for kind,q,ids,k in events:
  if k>=2:
   yield kind,q,ids,k
   continue
  base=offsets0[np.searchsorted(offsets0[:,2],ids,side='right')-1,:2]*144
  p=raw[ids//13]['p']*.0025-4+base[:,None,:]
  w0,l,ab=stroke(p)
  if ab is None:continue
  d=(ab[1]-ab[0])/l
  pts=p.mean(1)
  take=np.zeros(len(p),bool)
  if k==0 and not any(math.dist(q,(a,b))<r for a,b,r in forks[tuple(np.floor(q/144).astype(int))]):
   local=nearby(pts.min(0),pts.max(0),3)
   edge=np.zeros(len(p),bool)
   for j in local:
    if carriageway(R[j]) and abs(d@U[j])>.97:
     delta=pts-A[j];s=delta@U[j]
     h=H[j,0]+np.clip(s/L[j],0,1)*(H[j,1]-H[j,0])
     t=abs(delta@N[j])
     edge|=(s>-.1)&(s<L[j]+.1)&(t>h-2.1)&(t<h+.15)
   for j in local:
    if R[j] in omit or carriageway(R[j]) or abs(d@U[j])>.80:continue
    delta=pts-A[j];s=delta@U[j]
    take|=edge&(s>.2)&(s<L[j]-.1)&(abs(delta@N[j])<H[j,0]-.3)
  if take.any():
   x,y=base[0]//144
   take&=interior(x,y,pts)
  take|=(pts[:,1]>1754)&(pts[:,1]<1772)&(pts[:,0]>-1476)&(pts[:,0]<-1455)
  if take.any():
   ii=limited(np.arange(len(p)),take,p)
   yield 'edge_line',pts[ii].mean(0),ids[ii],k

def conflicts(src):
 return refine(flat(src),np.memmap(src/'paint.bin' if (src/'paint.bin').exists() else m/'paint.bin',record,'r'))

def returns(src):
 # Short stubs between the four crosswalks and the actual curb returns.
 a=np.array([-6100,5300])
 for x,y,k,p,o in active(src,set(bins([(a,23)]))):
  u,v=p.mean(1).T
  inside=(u>-6111.9)&(u<-6086.45)&(v>5288.25)&(v<5311.8)
  for ii in batches(chunks(k,p)):
   if not inside[ii].any():continue
   c=int(k[ii[0]])
   width,length,ab=stroke(p[ii])
   if c==0 and width>.16:continue
   if length>5:continue
   yield 'return',p[ii].mean((0,1)),o[ii],c

def stopbar(src):
 # Westbound stop bar must precede the east crosswalk.
 a=np.array([-6093.37,5296.58])
 for x,y,k,p,o in active(src,set(bins([(a,6)]))):
  ii=(k==0)&(abs(p[:,:,0]-a[0])<.39).all(1)&(abs(p[:,:,1]-a[1])<3.12).all(1)
  if ii.any():
   yield 'stopbar',a,o[ii],[marking(np.array([-6082.7,5293.11]),np.array([-6082.48,5299.25]),.455)]
def audit_flat(src):
 return list(conflicts(src))+list(returns(src)),west(src)+list(stopbar(src))

def finish_flat(dst):
 replace_paint(dst,dst,list(conflicts(dst)),west(dst))
 # Test returns after trimming, when remaining fragments can be measured.
 replace_paint(dst,dst,list(returns(dst)),list(stopbar(dst)))
 seal(dst)

if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('stage',type=Path)
 parser.add_argument('--repair',action='store_true',help='update staged paint pair in place')
 opts=parser.parse_args()
 if opts.repair:
  if opts.stage.resolve()==m.resolve():raise SystemExit('Use a separate staging directory')
  finish_flat(opts.stage)
 bad,graphics=audit_flat(opts.stage)
 print('Flat conflicts',len(bad),'crossing or stop bar conflicts',len(graphics))
 if bad or graphics:raise SystemExit(1)
