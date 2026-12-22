"""Read-only Cherry Lane leaf and inlet ownership diagnostics. Run from project root."""
from pathlib import Path
import numpy as np, shapely as sh,subprocess,hashlib,json,sys
r=Path(sys.argv[1] if len(sys.argv)>1 else 'Unity/Assets/Resources')
ch=(r/'Cherry.bytes').read_bytes()
assert hashlib.sha256(ch).hexdigest()=='e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796'
p,c=np.frombuffer(ch,dtype='<f4',offset=76).reshape(2,-1,3,3)
# Fingerprint the repeated vertices of the original eight-triangle folded blade.
f=p.reshape(-1,9)
start=np.flatnonzero((f[:-7,:3]==f[1:-6,:3]).all(1)&(f[:-7,:3]==f[7:,6:]).all(1)&
                    (f[:-7,3:6]==f[1:-6,6:]).all(1)&(f[:-7,6:]==f[4:-3,6:]).all(1)&
                    (f[3:-4,:3]==f[7:,:3]).all(1))
assert len(start)==7410 and np.diff(start).min()>=8
faces=start[:,None]+np.arange(8)
assert (c[faces]==c[start,0][:,None,None,:]).all()
print('leaves',len(start),'faces',faces.size,'range',start[0],start[-1]+8,'swatches',len(np.unique(c[start,0],axis=0)))
ids=np.zeros(len(p),int)-1
local=ids.copy()
assert hashlib.sha256((r/'LoopPackets.bytes').read_bytes()).hexdigest()=='f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76'
pack=np.fromfile(r/'LoopPackets.bytes','<i4')
k=3
for owner in range(pack[2]):
 n=pack[k];k+=1
 i=-({0:39923,2:47641}.get(owner,0))
 for l,size in pack[k:k+2*n].reshape(-1,2):
  ids[l:l+size]=owner
  local[l:l+size]=np.arange(i,i+size)
  i+=size
 k+=n*2
assert k==len(pack) and local[faces].min()>=0
print('packet faces after East and Porch',np.bincount(ids[faces].ravel(),minlength=10),'split leaves',int((np.ptp(ids[faces],axis=1)>0).sum()))
feet=p[start+3,0].astype(float);tip=p[start,2].astype(float)
centers=(feet*1.24+tip*.77)/2.01
xz=centers[:,[0,2]]
grates=[189922,204386,218866,233346,247826]
for j,i in enumerate(grates):
 box=sh.convex_hull(sh.multipoints(p[i:i+92].reshape(-1,3)[:,[0,2]]))
 center=sh.get_coordinates(box.centroid)[0]
 d=np.linalg.norm(xz-center,axis=1)
 a=d<2
 cut=sh.intersects(sh.polygons(p[faces[a]][:,:,:,[0,2]]),box).any(1)
 print(i,'XZ',center.round(3),'owner',ids[i],local[i],'within 2m',a.sum(),'within 1m',(d<1).sum(),'covering',start[a][cut].tolist())
# The distant 6/12 m grid switches under the inlet cameras because the
# owner cell is no longer resident. The source survey surface itself is fixed.
def height_checks():
 code="""
import {height} from './scripts/graded-height.mjs'
import {readFileSync} from 'node:fs'
function horizon(x,z,dx,dz){
 const a=dx*Math.floor(x/dx),b=dz*Math.floor(z/dz),s=(x-a)/dx,t=(z-b)/dz
 const A=height(a,b),B=height(a+dx,b),C=height(a,b+dz),D=height(a+dx,b+dz)
 return (s+t<=1?A*(1-s-t)+B*s+C*t:D*(s+t-1)+C*(1-s)+B*(1-t))-.54
}
const rows=JSON.parse(readFileSync(0,'utf8')).map(([x,z])=>[
 height(x,z),horizon(x,z,12,6),horizon(x,z,6,12),horizon(x,z,6,6),horizon(x,z,12,12)])
console.log(JSON.stringify(rows))
"""
 h=np.array(json.loads(subprocess.check_output(['node','--input-type=module','-e',code],input=json.dumps(xz.tolist()).encode())))
 error=feet[:,1,None]-h
 assert np.max(abs(error[:,0]-.044))<.0001
 q=p[faces].astype(float)
 N=np.cross(q[:,:,1]-q[:,:,0],q[:,:,2]-q[:,:,0])
 signed=(N[:,:,1]>0).sum(1)
 print('old RGB upward triangles per blade',np.unique(signed,return_counts=True),'anchor above nominal grade [mm]',(1000*np.percentile(error[:,0],[0,50,100])).round(2))
 # Native controls place the eye east of 218866, north of 204386.
 for k,i in enumerate(grates):
  box=sh.convex_hull(sh.multipoints(p[i:i+92].reshape(-1,3)[:,[0,2]]))
  center=sh.get_coordinates(box.centroid)[0]
  d=np.linalg.norm(xz-center,axis=1)
  a=d<2
  inside=sh.contains_xy(box,*xz.T)
  print('center on grate',i,int(inside.sum()),'owner packets',np.unique(ids[faces[a]]),
    'offset [m] median vs coarse 12x6 / 6x12 / 6x6 / 12x12',np.median(error[a,1:],0).round(3))
  if k in (1,2):
   grid=2 if k==1 else 1
   print('native out nominal offsets min/med/max [m]',np.percentile(error[a,grid],[0,50,100]).round(3))
 # Store counts only. Preserve source-face order in any future extraction.
 active=faces.ravel()
 runs=lambda seq:1+int(np.count_nonzero(np.diff(seq)!=1))
 print('retained leaves: source ranges',runs(active),'packet-local ranges',
    {i:runs(local[active[ids[active]==i]])for i in map(int,np.unique(ids[active]))})
 print('all blades by 144m root cell',np.unique(np.floor_divide(xz,144).astype(int),axis=0,return_counts=True))
height_checks()
# Other existing pieces stay unchanged. Relate the reconstructed base, not
# the raised rib, to actual overlaid surfaces. Check only nonvertical faces.
def support():
 stone=np.flatnonzero(c[:,0,0]==-14)
 g=np.concatenate([np.arange(i,i+92)for i in grates])
 allfaces=np.r_[stone,g]
 verts=p[allfaces].astype(float)
 ctr=verts[:,:,[0,2]].mean(1)
 verge=(r/'StrollVerge.bytes').read_bytes()
 assert verge[:4]==b'SVG1'
 count=int.from_bytes(verge[4:8],'little');cursor=8;parts=[]
 for i in range(count):
  size=int.from_bytes(verge[cursor+8:cursor+12],'little')
  cursor+=12
  parts.append(np.frombuffer(verge,dtype='<f4',offset=cursor,count=size//8).reshape(-1,3)[:,[0,2]])
  cursor+=size
 assert cursor==len(verge)
 margin=np.concatenate(parts)
 for i in grates:
  center=sh.get_coordinates(sh.convex_hull(sh.multipoints(p[i:i+92].reshape(-1,3)[:,[0,2]])).centroid)[0]
  near=np.linalg.norm(xz-center,axis=1)<2
  within=np.linalg.norm(ctr-center,axis=1)<4
  pts=verts[within]
  a=pts[:,0]
  b=pts[:,1]-a;c0=pts[:,2]-a
  det=b[:,0]*c0[:,2]-b[:,2]*c0[:,0]
  det[np.abs(det)<1e-9]=np.nan
  x,z=(xz[near,None,:]-a[None,:,[0,2]]).transpose(2,0,1)
  q=(x*c0[:,2]-z*c0[:,0])/det
  t=(b[:,0]*z-b[:,2]*x)/det
  yy=np.where((q>=0)&(t>=0)&(q+t<=1),a[:,1]+q*b[:,1]+t*c0[:,1],-np.inf)
  y=yy.max(1);hit=np.isfinite(y)
  clearance=feet[near,1]-y
  print('support',i,'bare',int((~hit).sum()),'gutter',int((hit&(np.flatnonzero(within)[yy.argmax(1)]<len(stone))).sum()),
        'surface gap mm',np.percentile(clearance[hit]*1000,[0,50,100]).round(1),'new verge nearest m',round(float(np.linalg.norm(margin-center,axis=1).min()),2))
support()
