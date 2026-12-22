"""Check native movement against the actual triangle stream. Run from the repository root."""
from pathlib import Path
import sys,csv,math
import numpy as np
if not __debug__: raise RuntimeError("Enable assertions")
if len(sys.argv)!=2: raise SystemExit("Supply the trace folder")
a=-2.851
O=np.array([662.,-1016.])
R=np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])
base=Path('Unity/Assets')
d=(base/'Resources/Cherry.bytes').read_bytes()
A,C=np.frombuffer(d,'<f',offset=4+int.from_bytes(d[:4],'little')*8).reshape(2,-1,3,3)
def with_details(A,C):
 e=(base/'Resources/Hearth.bytes').read_bytes()
 assert e[:4]==b'HRT1'
 offset=4
 for k in range(4):
  n=int.from_bytes(e[offset:offset+4],'little');offset+=4
  if k in [1,2]:
   ap,cp=np.frombuffer(e[offset:offset+n],'<f').reshape(2,-1,3,3)
   A=np.concatenate((A,ap))
   C=np.concatenate((C,cp))
  offset+=n
 assert offset==len(e)
 return A,C
A,C=with_details(A,C)
x,y,z=A.transpose(2,0,1)
take=(abs(x.mean(1)-669)<13)&(abs(z.mean(1)+1026)<15)&(y.min(1)<-8.4)
A,C=A[take].astype(float),C[take,0,0]

with (Path(sys.argv[1])/'hearth-walk.csv').open() as trace:
 rows=list(csv.DictReader(trace))
assert len(rows)==1084
def get(*keys):return np.array([[float(r[k]) for k in keys] for r in rows])
xz=get('east','south')
top=get('floor')[:,0]
eye=get('eyeEast','eyeY','eyeSouth')
grade=get('grade')[:,0]
uv=(xz-O)@R
def surf(walk):
 p=A[walk]
 a=p[:,0]
 b=p[:,1]-a
 c=p[:,2]-a
 det=b[:,0]*c[:,2]-b[:,2]*c[:,0]
 ok=abs(det)>1e-8
 out=[]
 for row in np.array_split(xz,20):
  x=row[:,0:1]-a[:,0];z=row[:,1:2]-a[:,2]
  b1=(x*c[:,2]-z*c[:,0])/np.where(ok,det,1)
  c1=(z*b[:,0]-x*b[:,2])/np.where(ok,det,1)
  out.extend(np.max(np.where(ok&(b1>=-1.e-5)&(c1>=-1.e-5)&(b1+c1<=1.00001),a[:,1]+b1*b[:,1]+c1*c[:,1],-1e9),axis=1))
 return np.array(out)

apron=surf(C==-2)
private=surf(C==-17)
where=uv[:,1]>8.40
walk=(uv[:,0]<1.22)|where
for name,z,kind in [('1077',apron,walk&(uv[:,0]<-7.2)),('2428',private,walk&(uv[:,0]>-6.9))]:
 miss=np.flatnonzero((z<grade)&kind);d=z[(z>grade)&kind]-grade[(z>grade)&kind]
 assert not len(miss) and len(d)==(504 if name=='1077' else 423)
 print(name,'covered',len(d),'n',kind.sum(),'rise',d.min(),d.max(),'miss',miss[:10])
print('uncovered moving path',np.flatnonzero((np.maximum(apron,private)<grade)&walk)[:12])
onsteps=(uv[:,0]>1.24)&(uv[:,1]<8.391)&(uv[:,1]>7.05)
caps=surf((abs(A[:,:,1].min(1)+12.28)<.28)&(np.ptp(A[:,:,1],axis=1)<.00001))
print('step top heights',np.unique(np.round(caps[onsteps],4)))

assert not np.any((np.maximum(apron,private)<grade)&walk)
assert np.max(np.abs((top-caps)[onsteps]))<.081
for i in range(4):
 center=onsteps&(abs(uv[:,1]-(7.251+i*.315))<.045)
 assert center.sum()>=2 and max(abs((top-caps)[center]))<.003
print('on caps dy min/max',min((top-caps)[onsteps]),max((top-caps)[onsteps]))
print('walk dy min/max',min((top-np.maximum(apron,private))[walk]),max((top-np.maximum(apron,private))[walk]))
# A ray from the eye to the standing torso should avoid the trim.
aim=np.column_stack([xz[:,0],top+1.4,xz[:,1]])
lo,hi=A.min(1),A.max(1)
hits=[]
for j,(start,end) in enumerate(zip(eye,aim)):
 vec=end-start;dst=np.linalg.norm(vec)
 if dst<.77:continue
 vr=vec/dst
 select=np.all((lo<np.maximum(start,end))&(hi>np.minimum(start,end)),axis=1)
 t=A[select];a=t[:,0];b=t[:,1]-a;c=t[:,2]-a
 pn=np.cross(vr,c);det=np.einsum('ij,ij->i',b,pn)
 inv=np.where(abs(det)<1e-8,1,det)
 e=start-a
 u=np.einsum('ij,ij->i',e,pn)/inv
 jv=np.cross(e,b)
 v=jv@vr/inv
 k=np.einsum('ij,ij->i',jv,c)/inv
 mask=(abs(det)>1e-8)&(u>=0)&(v>=0)&(u+v<=1)&(k>.04)&(k<dst-.04)
 if mask.any():hits.append((j,round(k[mask].min(),2)))
print('camera occlusion n',len(hits),hits[:10])

assert not hits,'Camera occlusion on approach'
