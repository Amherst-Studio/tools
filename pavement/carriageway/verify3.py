from build3 import *
import islands
def protect():
 # This runs only after the island's top, closed curb and swept lane
 # clearance have been measured. It is not a blanket road exemption.
 if '3.273' not in protected:
  protected['3.273']=median.buffer(.00025)
  islands.bounds=np.array([q.bounds for q in protected.values()])
  pavement.cache_clear()
def verify_stage(src,dst):
 a=read(src/'index.bin');b=read(dst/'index.bin')
 assert a.keys()==b.keys()
 old=open(src/'world.bin','rb');new=open(dst/'world.bin','rb')
 changed=[];hits=[]
 protect()
 for key,(o,n,s) in a.items():
  x,l,z=b[key]
  assert old.tell()==o and new.tell()==x
  v=old.read(n);u=new.read(l)
  if v==u:
   assert s==z
   continue
  changed.append(key)
  header,t=decode(u,z)
  assert header==decode(v,s)[0]
  ids=np.flatnonzero(np.isin(t[1,:,0,0],walkmats))
  hits.extend(checkmesh(key,t[:,ids],ids))
 assert not new.read(1)
 print(len(changed),'changed tiles',len(a)-len(changed),'identical compressed, all headers unchanged')
 print('raised hits',len(hits),[(h.key,h.mat,h.shape.center.round(3)) for h in hits[:12]])
 assert not hits
