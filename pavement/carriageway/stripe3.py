from roads3 import *
def rails():
 # Reconstruct the two rails from each surveyed marked crossing on a
 # one-way splitter. Use actual road widths and compare the surviving ink.
 seen=set()
 for ident,x,y,tags in survey['points']:
  if tags.get('highway')!='crossing' or tags.get('crossing:markings','') not in ('ladder','lines','ladder:skewed'):continue
  a=np.array([x,y])
  for j in nearby(a,a):
   if not rules['profile'][R[j]][0]:continue
   if min(math.dist(a,A[j]),math.dist(a,B[j]))>.02:continue
   if R[j] in seen:continue
   h=H[j,0 if math.dist(A[j],a)<.02 else 1]-.28
   seen.add(R[j])
   yield a,U[j],N[j],h,tags['crossing:markings'],R[j]
   break
def doubles():
 arms=list(rails())
 for i,(a,v,u,h,style,road) in enumerate(arms):
  for b,w,t,r,style2,other in arms[:i]:
   if math.dist(a,b)>h+r+3 or abs(v@w)<.5:continue
   if abs(u@t)>.9999:continue
   for s in [-1,1]:
    for f in [-1,1]:
     p=a+1.35*s*v;q=b+1.35*f*w
     det=cross(u,t);d=cross(q-p,t)/det;e=cross(q-p,u)/det
     if abs(d)<h+.1 and abs(e)<r+.1:
      yield (a,v,u,h,style,road),(b,w,t,r,style2,other),p+d*u
      break
    else:continue
    break
from build3 import median,cut3
anchor=np.array([-1444.5,586.75]);axis=np.array([.392,.92]);axis/=np.linalg.norm(axis);side=axis[::-1]*[1,-1]
def marking(a,b,w=.138,c=0):
 d=b-a;v=d[::-1]*[-1,1]*.5*w/np.linalg.norm(d)
 return c,np.array([a+v,b+v,b-v,a-v])
def approach():
 def at(s,n):return anchor+axis*s+side*n
 for sign in [-1,1]:
  for pts in [[(3.65,1.64),(7,1.64),(18,1.12),(23,.62)],[(3.65,8.55),(16,8.04),(23,6.55)]]:
   for (a,n),(b,o) in zip(pts,pts[1:]):
    color=int(pts[0][1]<3)
    _,quad=marking(at(a,n*sign),at(b,o*sign),.138,color)
    yield color,quad
   # Match the surveyed approach to the four quantized end caps on
   # road 4839. Share both vertices at each seam, even on the taper.
   left,right=quad[1:3]
   if color:
    mid=at(26,.14*sign)
    lo,hi=mid-side*.069,mid+side*.069
    yield color,np.array([left,lo,hi,right])
    left,right=lo,hi
    cap=([[-1430.0975,621.565],[-1429.9675,621.5225]] if sign<0
         else [[-1429.8325,621.4775],[-1429.7025,621.435]])
   else:
    cap=([[-1433.27,622.61],[-1433.14,622.565]] if sign<0
         else [[-1426.66,620.435],[-1426.53,620.39]])
   yield color,np.array([left,*cap,right])
  for s in [5,14]:
   yield marking(at(s,sign*(5.2-.029*s)),at(s+3,sign*(5.2-.029*(s+3))))
  def arrow(x,y):return at(10-y,(3.25 if sign<0 else 6.51)+x*sign)
  yield marking(arrow(0,-2),arrow(0,.11),.20)
  yield marking(arrow(0,.02),arrow(.8,.02),.207)
  yield 0,np.array([arrow(.51,.69),arrow(1.32,0),arrow(.51,-.64)])
def united(first,second):
 a,v,u,h,style,_=first;b,w,t,r,_,_=second
 # Connect the two outside landing centres directly. Keep the surveyed style.
 l=a+u*h*np.sign((a-b)@u);q=b+t*r*np.sign((b-a)@t)
 d=q-l;length=np.linalg.norm(d);n=d[::-1]*[-1,1]/length
 for s in [-1.35,1.35]:yield marking(l+n*s,q+n*s,.165)
 if style!='lines':
  num=int(length/1.19)
  for i in range(num):
   z=l+d*((i+.5)/num)
   yield marking(z-1.25*n,z+1.25*n,.47)
def stripe_hits(p,k,arm):
 a,v,u,h,style,_=arm
 s=abs((p-a)@v);t=abs((p-a)@u)
 hit=(abs(s-1.35)<.086).all(1)&(t<h+.01).all(1)&(k==0)
 if style!='lines':
  num=int(2*h/1.19)
  for i in range(num):
   hit|=(abs(t-abs(((i+.5)/num*2-1)*h))<.239).all(1)&(s<1.26).all(1)&(k==0)
 return hit
def focal(src):
 clashes=list(doubles())
 found=[[[],[]] for _ in clashes];rails0=[[[],[]]for _ in clashes];approachids=[];covered=[]
 for x,y,k,p,ids in active(src):
  if not len(ids):continue
  origin=np.array([x,y])*144
  if max(abs(origin+72-anchor))<115:
   s=(p.mean(1)-anchor)@axis;n=(p.mean(1)-anchor)@side
   # Reset both approaches in the same station frame, including obsolete arrows.
   approachids.extend(ids[(s>-.7)&(s<36)&(abs(n)<11)&((k<2)|(abs(n)<6.3))])
   for i in np.flatnonzero((s>-.8)&(s<20)&(abs(n)<2)):
    if (poly(p[i])&median).area>1.e-7:covered.append(ids[i])
  for j,(first,second,pos) in enumerate(clashes):
   if max(abs(origin+72-pos))>100:continue
   for u,arm in enumerate((first,second)):
    mask=stripe_hits(p,k,arm)
    found[j][u].extend(ids[mask])
    along=abs((p-arm[0])@arm[1])
    rails0[j][u].extend(poly(z) for z in p[mask&(abs(along-1.35)<.086).all(1)] if abs(np.linalg.det(z[1:]-z[0]))>1.e-8)
 if covered:
  yield 'island_ink',median.center,np.array(approachids),list(approach())
 for (a,b,pos),(left,right),(lrail,rrail) in zip(clashes,found,rails0):
  if lrail and rrail and (merge(lrail)&merge(rrail)).area>1.e-5:
   yield 'rail_cross',pos,np.unique(left+right),list(united(a,b))
def replace_paint(src,dst,events,custom):
 raw=bytearray((src/'paint.bin' if (src/'paint.bin').exists() else m/'paint.bin').read_bytes())
 off=offsets(src/'paintfix.bin')
 for kind,p,ids,c in events:off.update(map(int,ids))
 records=np.frombuffer(raw,record)
 for kind,p,ids,graphics in custom:
  off.update(map(int,ids))
  base=offsets0[np.searchsorted(offsets0[:,2],ids,side='right')-1,:2]*144
  free=np.ones(len(ids),bool)
  for c,polygon in graphics:
   if np.linalg.det(polygon[1:3]-polygon[0])<0:polygon=polygon[::-1]
   for tri in cut3(polygon):
    if np.linalg.det(tri[1:]-tri[0])<0:tri=tri[::-1]
    rel=tri-base[:,None,:]
    allowed=free&(rel.min((1,2))>=-3.95)&(rel.max((1,2))<147.95)
    if not allowed.any():raise ValueError((kind,p,free.sum(),len(ids),tri))
    rank=np.linalg.norm(rel.mean(1)-72,axis=1)
    i=np.where(allowed,rank,np.inf).argmin();free[i]=False
    at=int(ids[i]);assert at not in edges
    records[at//13]=(c,np.rint((rel[i]+4)*400).astype('u2'))
    off.remove(at)
  print('resurfaced',kind,p,len(ids),sum(~free))
 assert off.isdisjoint(edges)
 (dst/'paint.bin').write_bytes(raw)
 (dst/'paintfix.bin').write_bytes(struct.pack('<IqI',0x31584650,len(raw),len(off))+np.array(sorted(off),'<i4').tobytes())
