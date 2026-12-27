"""Ground-level road markings. One record is a terrain-clipped triangle."""
from islands import *
import csv
stream=np.memmap(m/'paint.bin','u1','r')
record=np.dtype([('kind','u1'),('p','<u2',(3,2))])
def offsets(path):
 b=path.read_bytes()
 magic,size,n=struct.unpack_from('<IqI',b)
 assert size==len(stream) and magic==0x31584650 and len(b)==16+n*4
 return set(struct.unpack_from('<%di'%n,b,16))
prior=offsets(m/'paintfix.bin')
edges=offsets(m/'edgefix.bin')
def packets():
 skip=np.array(sorted(prior|edges))
 for x,y,o,n in rules['index']:
  t=np.frombuffer(stream,record,n//13,o)
  ids=o+np.arange(len(t))*13
  sel=(t['kind']<2)&~np.isin(ids,skip)
  if sel.any():yield t['kind'][sel],t['p'][sel]*.0025-4+np.array([x,y])*144,ids[sel]
def lanes(j):
 i=R[j];one,n=rules['profile'][i][:2]
 if not carriageway(i):return
 for s in ([one] if one else [-1,1]):
  r=np.zeros(2)
  if one and n>1:r[:]=1.56
  if not one and n>=2 and roads[i][1]:r=np.minimum(1.77,H[j]*.44)
  x,y=np.array([A[j],B[j]]).T
  inv=lambda a,b,t:np.clip((t-a)/(b-a),0,1)
  if i==2191 or roads[i][0]=='Boltwood Avenue' and y.mean()<1690:r[:]=0
  if i==2807:r=.92*inv(-359,-368,x)
  if i==696:r=-.63*np.clip(np.minimum((975.5-y)/6,(-335.8-x)/6),0,1)
  if i==2798:r=1.77*inv(974.7,996,y)
  if i in (809,808):r=1.524*inv(325,308,y)
  if i==2799:r=1.74*inv(-335.8,-318.5,x)
  if roads[i][0]=='North Pleasant Street' and 1411<roads[i][2][1]<1438:r[:]=3.48
  if roads[i][0]=='Commonwealth Avenue' and n==4:r=np.minimum(H[j]-.49,6.96)*.25
  if i in (637,4878) and abs(U[j,0])>.65:
   z=np.array(rules['mainGuide'])[:,int(s*U[j,0]>0)]
   yield np.column_stack([x,np.interp(x+399,np.arange(len(z)),z)])
  else:yield np.array([A[j],B[j]])+(s*r[:,None])*N[j]
def line(p):
 b=struct.pack('<BII4d',1,2,2,*np.ravel(p));return Shape(load(b,len(b)))
