"""Rebuild the registered west property record from the repository root."""
from pathlib import Path
import json,numpy as np,sys
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
D={}
for layer,numbers in [('STRUCTURES',[9465]),('SWALK',[5122]),('DRIVEWAY',[2481])]:
 for i,k,g in read(layer,(490,1628,530,1585)):
  if i in numbers:D[i]=dict(layer=layer,kind=k,xz=sh.get_coordinates(g))
xz=D[9465]['xz']
X,Z=xz[12]
a,b=xz[13]-xz[12]
theta=np.arctan2(b,a)
c,s=np.cos(theta),np.sin(theta)
for i,t in D.items():
 t['uv']=((t['xz']-[X,Z]) @ np.array([[c,-s],[s,c]])).round(5).tolist()
 t['xz']=t['xz'].round(4).tolist()
if len(sys.argv)>1:src=sys.argv[1]
else:
 import io,subprocess
 src=io.BytesIO(subprocess.check_output(['.cache/roof-scan/venv/bin/python','-IB',Path(__file__).with_name('returns9465.py')]))
x,z,h,cl,*_=np.load(src).T
u=(x-X)*c+(z-Z)*s
v=(z-Z)*c-(x-X)*s
ref=np.median(h[(cl==2)&(v<0)&(v>-2)&(u>4)&(u<7.1)])
h=h-ref
planes={}
def fit(name,box,expected):
 l,r,n,b=box
 xyz=np.stack((u,v,np.ones(len(u))),axis=1)
 scope=(l<u)&(u<r)&(n<v)&(v<b)&(cl!=18)
 co=expected
 for limit in [.35,.21,.145,.11,.11]:
  sel=scope&(abs(xyz@co-h)<limit)
  co=np.linalg.lstsq(xyz[sel],h[sel],rcond=None)[0]
 if sel.sum()<7:raise ValueError((name,co,sel.sum()))
 rms=np.sqrt(np.mean(np.square(xyz[sel]@co-h[sel])))
 planes[name]=dict(abc=co.round(6).tolist(),n=int(sel.sum()),rms=round(float(rms),4),window=box)
fit('mainW',[.45,3.46,2.43,11.57],[.65,0,6.36])
fit('mainE',[3.94,7.39,2.43,11.57],[-.64,0,11.02])
fit('wingN',[11.1,13.89,6.71,8.8],[0,.575,.87])
fit('wingS',[7.8,13.89,9.32,11.44],[0,-.56,11.075])
fit('dormerW',[8.2,9.72,6.55,7.8],[.65,0,-.42])
fit('dormerE',[9.86,10.99,6.55,7.7],[-.67,0,12.66])
fit('tailW',[-3.37,-1.21,11.71,21.6],[.61,0,4.156])
fit('tailE',[-.82,1.81,12.01,21.6],[-.555,0,2.99])
fit('porchN',[.95,7.11,.09,2.2],[0,.247,3.242])
fit('porchE',[7.89,9.48,2.67,6.27],[-.32,0,6.352])
fit('apronN',[9.95,13.35,4.99,6.32],[0,.223,2.149])
fit('bayS',[5.8,9.76,12.03,13.26],[0,-.145,5.01])
stacks=[]
for l,r,n,b,y in [(3,4.2,6.9,7.8,9.1),(11.6,12.45,8.5,9.6,7.21)]:
 flue=(u>l)&(u<r)&(v>n)&(v<b)&(h>y)&(h<10.2)
 stacks.append(np.array([u[flue],v[flue],h[flue]]).T.round(4).tolist())
if __name__=='__main__':
 print(json.dumps(dict(origin=[X,Z],angle=float(theta),walk=[5.604,-.85],lasDatum=round(float(ref),3),features=D,planes=planes,stacks=stacks),separators=(',',':')))
