"""Read current packed Cherry mesh, existing USGS samples and TOA 2009 geometry. No writes."""
from pathlib import Path
import json,struct,zlib,sys
import numpy as np
sys.path.insert(0,'scripts')
from amherst_2009 import read,s
def show(name,values):print(name,np.round(values,3))
root=Path('Unity/Assets/StreamingAssets/Amherst')
off,n,_=json.loads((root/'index.bin').read_bytes())['4,-8']
with (root/'world.bin').open('rb') as f:
    f.seek(off)
    meta=zlib.decompress(f.read(n))
key,=[row for row in json.loads(meta[4:4+struct.unpack('<I',meta[:4])[0]])[0] if row[0]==39 and row[1]==662]
_,X,Y,Z,yaw=key[:5]
print('model frame',X,Y,Z,yaw)
c,d=np.cos(yaw),np.sin(yaw)
R=np.array([[c,-d],[d,c]])
def local(xz):return (xz-[X,Z])@R
def record(layer,id):
    g,=[g for k,t,g in read(layer,(649,-1001,676,-1028)) if k==id]
    return local(s.get_coordinates(g))
bldg=record('STRUCTURES',4572)
drive=record('DRIVEWAY',1077)
walk=record('SWALK',2428)
side=bldg[bldg[:,0]<-12]
# The left endpoint has a 17 mm turnover on the adjoining side. Use the long cross edge.
a=drive[:-1]
b=drive[1:]
edge,=np.flatnonzero((a[:,1]<.6)&(b[:,1]<.6)&(np.abs(b[:,0]-a[:,0])>5.))
sill=np.array([a[edge],b[edge]])
show('Town outer outline',side)
show('Town driveway end',sill)
show('Drive end midpoint',sill.mean(0))
show('Drive end span',np.ptp(sill[:,0]))
show('Walk end',walk[(walk[:,0]>1.6)&(walk[:,1]<7.1)])
buf=Path('Unity/Assets/Resources/Cherry.bytes').read_bytes()
start=4+int.from_bytes(buf[:4],'little')*8
mesh,mat=np.frombuffer(buf,dtype='<f4',offset=start).reshape(2,-1,3,3)
mesh=(mesh-[X,Y,Z])@np.array([[c,0,-d],[0,1,0],[d,0,c]])
roof=mesh[(mat[:,0,0]==-10)&(np.max(abs(mesh[:,:,0]),axis=1)<15)&(mesh[:,:,0].mean(axis=1)<-5)]
show('Packed garage roof u,height,v, min & max',[roof.min((0,1)),roof.max((0,1))])
# Two triangles on the street-facing slope. Fit the shingle plane independently of source constants.
p=roof[roof[:,:,2].mean(1)>roof.reshape(-1,3)[roof[:,:,1].argmax(),2]].reshape(-1,3)
A,B=np.polyfit(p[:,2],p[:,1],1)
edge=-12.17 # Outer shingle edge in the Pavement snapshot
f=mesh[np.all((mesh[:,:,0]<-3.1)&(mesh[:,:,0]>-14)&(mesh[:,:,2]>-1)&(mesh[:,:,2]<2),axis=1)]
width,height,depth=np.ptp(f,axis=1).T
wall=f[(height>3.5)&(width>7.5)&(depth<.01)]
door=f[(height>2.75)&(height<3.)&(width>5.17)&(width<5.3)]
show('Packed front wall, min & max',[wall.min((0,1)),wall.max((0,1))])
show('Opening trim centre u',door[:,:,0].mean())
head=wall[:,:,1].max()
show('Height of front wall above shingles',head-(B+A*wall[:,:,2].mean()))
h=json.loads(Path('src/loop-roofs.json').read_bytes())
home,=[r for r in h['homes'] if r['record']=='117100_905895']
assert (home['x'],home['z'])==(X,Z)
src=np.load(Path('.cache/roof-scan')/h['project']/'orchard.npy',mmap_mode='r')
x,z,alt,cl,last=src.T
pts=src[(abs(x-X)<18)&(abs(z-Z)<18)&(cl==1)&(last==1),:3].astype('f8')
u,v=local(pts[:,:2]).T
y=pts[:,2]-95-Y
side=(u<-11.9)&(u>-14)&(v>-7.2)&(v<.35)&(y>.2)&(y<2.85)
show('USGS side band n / u p05, median, p95',[side.sum(),*np.percentile(u[side],[5,50,95])])
show('Side band v and height ranges',[*np.percentile(v[side],[0,100]),*np.percentile(y[side],[0,100])])
q=(u<-7.1)&(u>-15)&(y>3)&(y<6)&(v>-8)&(v<2)
# Evaluate actual forward AND rear mesh planes beyond their present outer edge.
rear=roof[roof[:,:,2].mean(1)<roof.reshape(-1,3)[roof[:,:,1].argmax(),2]].reshape(-1,3)
D,E=np.polyfit(rear[:,2],rear[:,1],1)
matches=q&(u<edge)&(np.abs(y-np.minimum(A*v+B,D*v+E))<.25)
show('Outside roof matches, all candidates, outermost u',[matches.sum(),(q&(u<edge)).sum(),u[matches].min()])
# Estimate where the independently fitted front plane reaches present wall height.
ok=(u<-7.1)&(u>-13.9)&(y>2.7)&(y<6.4)&(v>-3.18)&(v<.92)
for _ in range(4):
    a,b,k=np.linalg.lstsq(np.c_[u[ok],v[ok],np.ones(ok.sum())],y[ok],rcond=None)[0]
    ok&=np.abs(y-(a*u+b*v+k))<.21
show('Front plane n, u slope, v slope, constant, v at u=-10 and height=wall',[ok.sum(),a,b,k,(head-k+10*a)/b])
