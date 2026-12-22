"""Verify the main roof fitted over the approved garage directly from serialized corners."""
from pathlib import Path
import argparse, json, hashlib, math
from collections import Counter
import numpy as np

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--after',type=Path,default=Path('Unity/Assets/Resources'))
parser.add_argument('--report',type=Path)
parser.add_argument('--details',type=Path)
args=parser.parse_args()
def sha(rows):return hashlib.sha256(rows).hexdigest()
def read(root):
 buf=(root/'Cherry.bytes').read_bytes()
 head=4+8*int.from_bytes(buf[:4],'little')
 xyz=np.frombuffer(buf,offset=head,dtype='<f4').reshape(2,-1,3,3)
 faces=xyz.transpose(1,2,0,3).copy().reshape(-1,3,6)
 local=faces[:,:,:3].astype(float)
 x=local[:,:,0]-662;z=local[:,:,2]+1016
 c=math.cos(-2.851);s=math.sin(-2.851)
 local[:,:,0]=x*c+z*s;local[:,:,1]+=12.367;local[:,:,2]=z*c-x*s
 return buf[:head],faces,local
saved=Path('.source-versions/homeward-garage-01')
base=saved/'Unity/Assets/Resources'
heads,before,p=read(base)
hdr,after,q=read(args.after)
assert heads==hdr
for f in ('LoopPlants.json','YardSurface.bytes'):
 assert (base/f).read_bytes()==(args.after/f).read_bytes(),f
assert np.isfinite(after).all()
def packets(path,mesh):
 idx=np.frombuffer((path/'LoopPackets.bytes').read_bytes(),dtype='<u4')
 assert idx[:3].tolist()==[0x3148434c,len(mesh),10],idx[:3]
 groups=np.full(len(mesh),-1,dtype=int);ptr=3
 for i in range(10):
  n=int(idx[ptr]);ptr+=1
  for a,count in idx[ptr:ptr+n*2].reshape(-1,2):
   end=int(a+count);assert end<=len(mesh) and count>0 and np.all(groups[a:end]<0)
   groups[a:end]=i
  ptr+=n*2
 assert ptr==len(idx)and np.all(groups>=0)
 return groups
def keys(mesh):return list(map(bytes,mesh.reshape(-1,18).view('V72').ravel()))
def diff(a,b):
 mult=Counter(b)
 for i,v in enumerate(a):
  if mult[v]:mult[v]-=1
  else:yield i
def signature(mesh):
 verts=[];faces=[]
 for tri in keys(mesh):
  faces.append(min(tri,tri[24:]+tri[:24],tri[48:]+tri[:48]))
  verts.extend([tri[:24],tri[24:48],tri[48:]])
 return dict(faces=len(faces),corners=len(verts),triangles=sha(b''.join(sorted(faces))),vertices=sha(b''.join(sorted(verts))))
groups,targets=packets(base,before),packets(args.after,after)
assert len(before)==264870
assert len(after)==264196
for i in set(range(10))-{2}:
 assert np.array_equal(before[groups==i].view('<u4'),after[targets==i].view('<u4')),f'changed packet {i}'
first,last=keys(before),keys(after)
removed,added=list(diff(first,last)),list(diff(last,first))
assert len(removed)==1998 and len(added)==1324
assert (groups[removed]==2).all()and(targets[added]==2).all()
main=[(27067,27079),(28663,28951),(28951,28999)]
oldslats=[(29171,29363),(29381,29573),(29761,29989),(30007,30235)]
oldwings=[(31671,31839),(31857,32025),(32177,32417),(32435,32675)]
newslats=[(29411,29867)];newwings=[(31503,31983)]
oldgable=[29169,29379];newgable=[29169,29187]
oldroof=[28999,29589,31535,32041];newroof=[28999,29205,31163,31333]
def group(i,changed):
 for (a,b),name in zip(main,('shell','upperCourses','posts')):
  if a<=i<b:return name
 for lo,hi in (newslats if changed else oldslats):
  if lo<=i<hi:return 'mainSlats'
 for lo,hi in (newwings if changed else oldwings):
  if lo<=i<hi:return 'wingSlats'
 for start in (newgable if changed else oldgable):
  if start<=i<start+2:return 'gableFill'
 for start in (newroof if changed else oldroof):
  if start<=i<start+2:return 'shingleUV'
 if changed and 29879<=i<29891:return 'rearFrieze'
 if changed and 43373<=i<43443 and (i-43373)%4>=2:return 'porchLip'
 return 'outside'
def detail(i,changed):
 data,local=(after,q) if changed else(before,p)
 return dict(side='added'if changed else'removed',face=i,group=group(i,changed),
   corners=data[i].tolist(),local=local[i].tolist(),bytes=data[i].tobytes().hex())
results=[detail(i,False)for i in removed]+[detail(i,True)for i in added]
outside=[q for q in results if q['group']=='outside']
if args.details:args.details.write_text(json.dumps(results)+'\n')
assert not outside,outside[:1]
# The original shell, six top courses and corner trim change vertically
# only. Gable closure faces retain their old offsets, colors and plan.
for lo,hi,start in [(l,r,l)for l,r in main]+[(lo,lo+2,start)for lo,start in zip(oldgable,newgable)]:
 x,y=before[lo:hi],after[start:start+(hi-lo)]
 assert np.array_equal(x[:,:,[0,2,3,4,5]],y[:,:,[0,2,3,4,5]])
 assert np.all(y[:,:,1]<=x[:,:,1])
 assert np.all(np.where(np.abs(x[:,:,1]-y[:,:,1])>1e-6,x[:,:,1]+12.367>5.17,True))
# Identical XYZs and shingle material. Verify 5.68 and 6.88 m texture scales,
# no vertical wrap and no penetration by underlying wall and slat corners.
uv=[]
for old,new in zip(oldroof,newroof):
 x,y=before[old:old+2],after[new:new+2]
 assert np.array_equal(x[:,:,:4],y[:,:,:4])and(y[:,:,3]==-10).all()
 assert np.allclose(y[:,:,4],x[:,:,4]*3.02/5.68,atol=1e-6)
 assert np.allclose(y[:,:,5],.03+x[:,:,5]*3.02/6.88,atol=1e-6)
 uv.extend(y[:,:,5].flatten().tolist())
assert min(uv)>0 and max(uv)<.91
def projection(coords,ranges,peak=8.76,mid=-.11):
 v=np.concatenate([coords[a:b]for a,b in ranges])
 d=v[:,:,1]-peak+.6*np.abs(v[:,:,2]-mid)
 return dict(max_mm=round(float(d.max())*1000,4),cornersAbove=int(np.sum(d>.0001)))
def metrics(coords,slats,wings,shift):
 return dict(siding=projection(coords,[(27067,28999)]),mainSlats=projection(coords,slats),
  garageSlats=projection(coords,wings,5.67,-3.51),
  garageSiding=projection(coords,[(30275+shift,31535+shift)],5.67,-3.51))
old=metrics(p,oldslats,oldwings,0);new=metrics(q,newslats,newwings,-372)
assert all(v['max_mm']<-9.9 for v in new.values()),new
for slats,mid,side,rows in [(newslats,-.11,[-4.204,9.494],19),(newwings,-3.51,[-13.104,-3.586],20)]:
 l,r=slats[0]
 assert (r-l)==rows*24
 for i in range(l,r,12):
  v=q[i:i+12];mi=v.min((0,1));mx=v.max((0,1))
  assert mi[2]<mid<mx[2]
  assert abs((mx[0]+mi[0])/2-side[((i-l)//12)%2])<.0001
  assert abs(mx[0]-mi[0]-.029)<.00015 and abs(mx[1]-mi[1]-.024)<.00001
  assert np.array_equal(after[i:i+12,:,3:],before[29171:29183,:,3:])
# All 36 original porch shingles remain. Each 12 mm lip uses nothing but
# exposed vertices from the preceding and following original courses.
for j in range(18):
 k=43373+j*4;z=44081+j*2
 assert np.array_equal(after[k:k+2],before[z:z+2])
 if j==17:break
 lip=q[k+2:k+4]
 assert abs(np.ptp(lip[:,:,1])-.012)<.00001
 assert np.ptp(lip[:,:,2])<.0001
 assert abs(np.ptp(lip[:,:,0])-16.46)<.0001
 for v in after[k+2:k+4,:,:3].reshape(-1,3):
  assert any(np.array_equal(v,p) for p in before[z:z+4,:,:3].reshape(-1,3))
frieze=q[29879:29891]
assert np.allclose(frieze.min((0,1)),[-4.196,5.801,-4.293],atol=.0001)
assert np.allclose(frieze.max((0,1)),[9.486,5.906,-4.233],atol=.0001)
assert frieze[:,:,1].min()<q[27067:27079,:,1].max()<q[29013:29025,:,1].min()<frieze[:,:,1].max()
for data,idx in [(before,removed),(after,added)]:
 t=data[idx,:,:3]
 assert np.all(np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)>1e-7)
pin=json.loads((saved/'scripts/homeward/garage-signature.json').read_text())
assert pin['after']==signature(before[groups==2])
newpin={**pin,'after':signature(after[targets==2])}
summary=dict(before=old,after=new,shingleV=[min(uv),max(uv)],facesBefore=len(before),facesAfter=len(after),preserved=len(after)-len(added),homePreserved=int(sum(targets==2))-len(added),
 removed=dict(Counter(q['group']for q in results if q['side']=='removed')),added=dict(Counter(q['group']for q in results if q['side']=='added')),outside=outside,prior=pin['after'],fitted=newpin['after'])
assert newpin==json.loads((here/'garage-signature.json').read_text())
if args.report:args.report.write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps(summary,indent=2))

