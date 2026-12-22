"""Independent check of packed PRC1 drive, walk, UVs and far grade.
Run at the project root. Optional arguments are the pack root (contains Unity)
and an override path to the PRC1 binary. Terrain inputs fall back to the live
grade when a partial pack contains just Resources.
"""
import sys, json, hashlib, struct
from pathlib import Path
import numpy as np
import shapely as sh

root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
res=root/'Unity/Assets/Resources'
grades=Path('Unity/Assets/StreamingAssets/Amherst')
if (root/grades/'grading.bin').is_file(): grades=root/grades
side=Path(sys.argv[2]) if len(sys.argv)>2 else res/'PorchDistance.bytes'
pr=side.read_bytes()
assert struct.unpack_from('<4s5i',pr)==(b'PRC1',24336,33798,36544,44996,47641)
idx=np.fromfile(res/'LoopPackets.bytes',dtype='<u4')
assert idx[0]==0x3148434c and idx[2]==10
i=3
for k in range(2): i+=1+2*int(idx[i])
assert idx[i]==111 and idx[i+2]==47641 and idx[i+2:i+223:2].sum()==56404
start=int(idx[i+1])
ch=np.memmap(res/'Cherry.bytes',dtype='<f4',mode='r',offset=76).reshape(2,-1,3,3)
assert ch.shape[1]==idx[1]
survey=np.memmap(grades/'survey.bin',dtype='<i2',mode='r').reshape(3900,5500)
patches=np.memmap(grades/'grading.bin',dtype=[('k','<u4'),('y','<i2',2304)],mode='r')
repairs={int(q['k']):q['y'] for q in patches}
over=json.loads((grades/'overpasses.bin').read_bytes())['vertices']
ramps=dict(zip(over[::2],over[1::2]))

# Every far grid node is an exact survey sample. Replay the streamed
# millimetre corrections, then the horizon's two independent plane slopes.
def node(x,z):
 u,v=(x+10800)//3,(z+9300)//3
 assert u%2==0 and v%2==0
 key=(u//48)+256*(v//48)
 grade=repairs.get(key)
 if u+11000*v in ramps: return round(ramps[u+11000*v])/1000
 return survey[v//2,u//2]*.05-95+(int(grade[(u%48)+48*(v%48)])*.001 if grade is not None else 0)

def distance(p,dx,dz):
 x,y,z=p.T
 a,b=np.floor_divide(x,dx).astype(int)*dx,np.floor_divide(z,dz).astype(int)*dz
 u,v=(x-a)/dx,(z-b)/dz
 A,B,C,D=[np.array([node(i+sx,j+sz) for i,j in zip(a,b)]) for sx,sz in ((0,0),(dx,0),(0,dz),(dx,dz))]
 return y+.54-np.where(u+v<=1,A+(B-A)*u+(C-A)*v,D+(B-D)*(1-v)+(C-D)*(1-u))

def homogeneous(p):
 return np.stack((p[:,:,0],p[:,:,2],np.ones_like(p[:,:,0])),axis=-1)
def validate(src,out,dx,dz,lift):
 old,uv=src.astype(float)
 new,tags=out.astype(float)
 X,Y=homogeneous(old),homogeneous(new)
 assert np.all(-np.linalg.det(Y)>2e-6)
 geom=sh.polygons(Y[:,:,:2]); g=sh.union_all(geom)
 ref=sh.union_all(sh.polygons(X[:,:,:2]))
 # Cherry drive 1077 already has 0.0001121 m² of submillimetre edge
 # overlap at float-packed joints. Compare change, not absolute area.
 overlap=abs((sh.area(geom).sum()-g.area)-(sh.area(sh.polygons(X[:,:,:2])).sum()-ref.area))
 assert len({tuple(sorted(map(tuple,face))) for face in Y})==len(Y)
 diff=ref.symmetric_difference(g).area
 # Source triangle ownership is inferred by barycentric containment. Every
 # child, including those along the seam, must interpolate its own parent.
 inv=np.linalg.inv(X)
 weights=np.einsum('ij,kjl->ikl',Y.mean(1),inv)
 own=weights.min(-1).argmax(1)
 assert len(set(own))==len(old)
 assert np.all(own[1:]>=own[:-1])
 err=np.abs(Y@inv[own]@uv[own]-tags).max()
 assert set(map(tuple,X[:,:,:2].reshape(-1,2)))<=set(map(tuple,Y[:,:,:2].reshape(-1,2)))
 probes=np.concatenate([new,new.mean(axis=1,keepdims=True),(new+np.roll(new,1,axis=1))/2],axis=1)
 residual=np.abs(distance(probes.reshape(-1,3),dx,dz)-lift).max()
 assert diff<.00015 and overlap<.000005 and err<.00003 and residual<.00001,(dx,dz,diff,overlap,err,residual)
 return [diff,overlap,err,residual]

i=24
def section():
 global i
 n=struct.unpack_from('<I',pr,i)[0]
 assert n and n%72==0
 out=np.frombuffer(pr,offset=i+4,count=n//4,dtype='<f4').reshape(2,-1,3,3)
 assert np.all(np.isfinite(out))
 i+=n+4
 return out

metrics=[]
for dz in [6,12,36]:
 for dx in [6,12,36]:
  faces=section()
  assert set(np.unique(faces[1,:,:,0]))=={-17,-2}
  for slot,lo,hi,lift,area in [(-17,24336,24391,.036,20.304569),(-2,44996,45168,.026,116.858854)]:
   src=ch[:,start+lo:start+hi]
   out=faces[:,faces[1,:,0,0]==slot]
   assert np.all(out[1,:,:,0]==slot) and np.all(src[1,:,:,0]==slot)
   assert abs(np.linalg.det(homogeneous(src[0].astype(float))).sum()/2+area)<1e-6
   if dx==dz:
    assert np.array_equal(src[1],out[1]) and np.array_equal(src[0,:,:,::2],out[0,:,:,::2])
   metrics.append(validate(src,out,dx,dz,lift))
   assigned=faces[1,:len(out[0]),:,0] if slot==-17 else faces[1,-len(out[0]):,:,0]
   assert np.all(assigned==slot)
supports=section()
assert i==len(pr)
print('Porch 175 | 18 drapes verified | packet start',start,'| support faces',len(supports[0]))
print('Max footprint Δ m², overlap Δ m², UV error, lift error m',np.max(metrics,axis=0))
print('PRC1 sha256',hashlib.sha256(pr).hexdigest())
