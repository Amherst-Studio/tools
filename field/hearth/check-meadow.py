"""Audit Hearth's additive yard sample runs. No graphics API or file writes."""
import argparse,struct,json,hashlib
from pathlib import Path
from math import sin,cos
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Keep assertions enabled')
p=argparse.ArgumentParser()
p.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
args=p.parse_args()
r=args.assets/'Resources'
data=(r/'Hearth.bytes').read_bytes()
assert data[:4]==b'HRT1'
offset=4
def grab(fmt):
 global offset
 q=struct.unpack_from(fmt,data,offset)
 offset+=struct.calcsize(fmt)
 return q
for part in ('wall','wood','plant'):
 size,=grab('<I')
 assert size>0 and offset+size<len(data)
 if part=='plant':shrub=np.frombuffer(data,dtype='<f4',count=size//4,offset=offset).reshape(2,-1,3,3).astype(float)
 offset+=size
size,=grab('<I')
assert offset+size==len(data)
before=np.fromfile(r/'YardSurface.bytes',dtype=np.uint8).reshape(768,864,4)
after=before.copy()
samples=after.reshape(-1,4)
runs,=grab('<I')
end=0
cells=[]
for _ in range(runs):
 start,n=grab('<IH')
 assert 0<n<=864 and end<=start<len(samples) and start%864+n<=864
 end=start+n
 cells.extend(range(start,end))
 samples[start:end]=np.frombuffer(data,dtype='u1',offset=offset,count=4*n).reshape(n,4)
 offset+=4*n
assert offset==len(data)
assert (runs,len(cells),size)==(395,10019,42450)
cells=np.array(cells)
x,z=552+(cells%864+.5)*.25,-1176+(cells//864+.5)*.25
c,s=cos(-2.851),sin(-2.851)
u=(x-662)*c+(z+1016)*s
v=(z+1016)*c-(x-662)*s
assert np.all((u> -16)&(u<15)&(v> -9)&(v<20))
assert np.all(before.reshape(-1,4)[cells,0]<=213)
assert np.array_equal(before[:,:,2],after[:,:,2])
# Protect every directly painted pixel plus the 250 mm bilinear support
# around its center, even when the pedestrian mesh is under one texel wide.
buf=(r/'Cherry.bytes').read_bytes()
count,=struct.unpack_from('<I',buf)
pos,col=np.frombuffer(buf,dtype='<f4',offset=4+8*count).reshape(2,-1,3,3)
row=pos[np.isin(col[:,0,0],[-1,-2,-14,-17,-27])][:,:,[0,2]].astype(float)
g=sh.polygons(row)
tree=sh.STRtree(g)
pairs=tree.query(sh.box(x-.25,z-.25,x+.25,z+.25),predicate='intersects')
assert len(pairs[0])==0,'Turf changed under a landing, driveway, roof return or measured walk'
# Require shade and duff under the shrub. Alpha controls local mowing variation.
idx=(int((-1024.56+1176)*4),int((670.94-552)*4))
assert after[idx][0]>100 and after[idx][1]>145
d=(after.astype(int)-before.astype(int)).reshape(-1,4)[cells]
changed=(d!=0).any(axis=1)
assert changed.sum()>9000
assert (d[:,0]>=0).all() and (d[:,1]>=0).all()
assert d[:,3].min()>=-70 and d[:,3].max()<=44
# Independently reproduce all four channels from shipped roots and full-strength
# warmth, shadow and dry turf fields. Check signed alpha changes at every texel.
plants=json.loads((r/'LoopPlants.json').read_bytes())
roots=[(670.94,-1024.56,.81)]
for row in plants['plantings']:
    px,pz,radius=row[1],row[3],row[5]
    if 645<px<681 and -1037<pz<-1000:roots.append((px,pz,min(1.18,3.7*radius)))
for px,pz,height,*_ in plants['orchard']:
    if 640<px<683 and -1044<pz<-1000:roots.append((px,pz,1.12+.052*height))
fade=np.clip(np.min(np.array([u+16,15-u,v+9,20-v]),axis=0)/2.6,0,1)
mottling=.41*np.cos(.48*u+.63*v+.51*np.sin(.83*v))+.33*np.sin(.28*u-.61*v)+.26*np.sin(.92*u+.16*v)
grain=np.sin(3.2*x+1.1*z)*np.cos(2.73*z-1.12*x)
dry=np.clip((mottling+.15*grain-.05)*1.6,0,1)
near=np.min(np.stack([np.hypot(x-px,z-pz)/width for px,pz,width in roots]),axis=0)+.095*grain
earth=np.clip((1.46-near)*1.38,0,1)
shade=np.clip(1-.76*near,0,1)**2
R,G,B,A=before.reshape(-1,4)[cells].astype(float).T
expect=np.stack([R+fade*((218-R)*shade+9*dry),G+fade*np.maximum(0,192*earth+28*dry-G),B,A+fade*(30*mottling-27*dry+12*grain-23*earth)],axis=1)
assert np.array_equal(np.floor(np.clip(expect,0,255)+.5).astype(np.uint8),samples[cells]),'Packed RGBA differs from independent canopy/dry turf reproduction'
assert hashlib.sha256(after).hexdigest()=='66653fe0c0a932c97e617ddd28cf25ff02a86ac7cb274ff1af712203bf1ea853'
# Coordinate in actual world frame. Use all packed plant faces. 60
# directions with equal projected solid angle sample the upper hemisphere.
import sys
sys.path.insert(0,'scripts/park')
from grade import Heights
grade=Heights(args.assets)
grade.x0,grade.z0=666,-1029
grade.cache=np.array([[grade.vertex((10800+666)//3+i,(9300-1029)//3+j)for i in range(5)]for j in range(5)])
ix,iz=np.meshgrid(np.arange(470,482),np.arange(599,612))
ax,az=552+(ix.ravel()+.5)*.25,-1176+(iz.ravel()+.5)*.25
depth=grade.height(ax,az)+.012
rho=np.hypot(ax-670.94,az+1024.56)
shelter=np.zeros(len(ax))
pts=shrub[0]
for j in range(5):
 t=(j+.5)/5
 for k in range(12):
  theta=(k+j*.382)*np.pi/6
  dx,dz=np.sqrt(t/(1-t))*np.array([cos(theta),sin(theta)])
  xx,yy,zz=pts.transpose(2,0,1)
  shade=sh.polygons(np.stack((xx-dx*yy,zz-dz*yy),axis=2))
  targets=sh.points(ax-dx*depth,az-dz*depth)
  ray,face=sh.STRtree(shade).query(targets,predicate='intersects')
  # Only count blockers above each grass sample. Do not let the
  # buried end of a root shade the ground from underneath.
  A,B,C=pts[face].transpose(1,0,2)
  normal=np.cross(B-A,C-A)
  source=np.stack((ax[ray],depth[ray],az[ray]),axis=1)
  ahead=np.sum((A-source)*normal,axis=1)*np.sum(normal*[dx,1,dz],axis=1)>0
  shelter[np.unique(ray[ahead])]+=1/60
D=after.astype(float)[iz.ravel(),ix.ravel()]-before.astype(float)[iz.ravel(),ix.ravel()]

# Physical acceptance independent of the texture formula. The inner crown,
# canopy edge, near turf and outer turf should lose occlusion, shade and litter
# with increasing radius. A shade mask explaining less than half of the
# geometric obstruction variance would be a poor fit to this individual shrub.
bands=[rho<=.40,(rho>.40)&(rho<=.70), (rho>.70)&(rho<=1.10),(rho>1.10)&(rho<=1.50)]
def profile(a):return np.array([a[k].mean() for k in bands])
sky=profile(shelter)
dark=profile(D[:,0])
soil=profile(D[:,1])
assert np.all(np.diff(sky)<0) and np.all(np.diff(dark)<0) and np.all(np.diff(soil)<0)
corr=np.corrcoef(shelter,D[:,0])[0,1]
assert corr>0 and corr**2>.5,'Shade must explain a majority of sampled sky coverage variance'

print(json.dumps(dict(runs=runs,overlayBytes=size,texels=len(cells),changed=int(changed.sum()),
 contactBefore=before[idx].tolist(),contactAfter=after[idx].tolist(),changedAlphaRange=[int(d[:,3].min()),int(d[:,3].max())],
 positiveAlphaSamples=int((d[:,3]>0).sum()),positiveOver5=int((d[:,3]>5).sum()),
 skySamples=len(rho)*60,skyRadiiMetres=[.4,.7,1.1,1.5],skyOcclusion=sky.tolist(),shadowGain=dark.tolist(),
 soilGain=soil.tolist(),shadeCorrelation=corr,explainedOcclusion=corr**2,
 protectedContacts=len(pairs[0]),uploadSHA256=hashlib.sha256(after).hexdigest()),indent=2))
