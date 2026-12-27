"""Inspect the actual street panels. A constant atlas U is a transverse edge."""
from repair import *
def streets(src,selected=None):
 index=read(src/'index.bin')
 with open(src/'world.bin','rb') as f:
  for key,(o,n,size) in index.items():
   if selected is not None and key not in selected:continue
   if size<=288**2*4+4:continue
   f.seek(o)
   head,t=decode(f.read(n),size)
   ids=np.flatnonzero(np.isin(t[1,:,0,0],[-6,-7,-14,-28]))
   # Grate bases have a unique two-quad signature followed by 13 ribs.
   grates=[]
   for i in np.flatnonzero(np.abs(t[1,:,0,0]-.05448028)<1.e-7):
    if i+30>t.shape[1] or not np.allclose(t[1,i:i+2,:,:],[.05448028,.05286065,.05612849],atol=1.e-6):continue
    if not np.allclose(t[1,i+2:i+4,:,:],[.00856813,.01032982,.00972122],atol=1.e-6):continue
    block=t[0,i:i+30][:,:,[0,2]]
    if np.linalg.norm(block-block[:2].mean((0,1)),axis=2).max()<=.84:grates.extend(range(i,i+30))
   if grates:ids=np.r_[ids,grates]
   if ids.size:yield key,t[:,ids],ids
def components(p,step=.001):
 # weld corners in map coordinates
 pts=np.rint(p/step).astype('i8')
 code=pts[:,:,0]*100000000+pts[:,:,1]
 ids,inv=np.unique(code,return_inverse=True)
 edges=inv.reshape(-1,3)
 par=np.arange(len(ids))
 while True:
  a=par[edges]
  if (a==a[:,0,None]).all():break
  np.minimum.at(par,a,a.min(1)[:,None])
  while not np.array_equal(par,par[par]):par=par[par]
 return par[edges[:,0]],code
def batches(gr):
 seq=np.argsort(gr,kind='stable')
 for ii in np.split(seq,np.flatnonzero(np.diff(gr[seq]))+1):
  if len(ii):yield ii
def panels(src):
 chunks=[];keys=[];ix=[]
 for key,t,ids in streets(src):
  chunks.append(t);keys.extend([key]*len(ids));ix.append(ids)
 t=np.concatenate(chunks,axis=1);keys=np.array(keys);ix=np.concatenate(ix)
 mat=t[1,:,0,0];p=t[0][:,:,[0,2]].astype(float)
 return t,keys,ix,mat,p
