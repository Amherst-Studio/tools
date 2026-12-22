"""Local registration, approach edge bands and independent grade estimates. No game writes."""
from pathlib import Path
import json,numpy as np
D=Path(__file__).resolve().parent
a=np.load(Path('.cache/ramp-run')/'evidence-ground.npy')
x,z,h,c,i,r,s,t=a[a[:,3]==2].T
target=json.load(open(D.parent/'target.json'))
X,Z=target["centerXZ"]
C,S=target["tangent"]
u,v=(x-X)*C+(z-Z)*S,(z-Z)*C-(x-X)*S
# Maximize observed return-class agreement only in the central part of the seven painted rungs, clear of rail edge glare.
bar=np.abs(v-.85)<.68
region=(np.abs(u)<4.5)&bar
def matches(d):
 near=np.abs((u-d+.6096)%1.2192-.6096)<.3048
 return int((region&(near==(i>16000))).sum())
scores=[[round(float(d),3),matches(d)] for d in np.arange(-.5,.505,.025)]
offsets=[q[0] for q in scores if q[1]==max(b[1] for b in scores)]
shiftU=-.2;shiftV=.85
dx=-C*shiftU+S*shiftV;dz=-S*shiftU-C*shiftV
Xobs=x+dx; Zobs=z+dz
def clean(v):return np.round(v,4).tolist()
def row(f,k,side,left,right):
 # Lateral intensity transition between a low-reflectivity roadway and a brighter soil/curb strip.
 # The window excludes any nearby second path. Return midrange of tied boundaries for each of five small image sections.
 result=[]
 for w,thr in [(1.2,9800),(.8,10800),(.95,10500),(1.15,11600),(1.45,12300)]:
  sel=(abs(Zobs-k)<w)&(Xobs>=left)&(Xobs<=right)
  P=Xobs[sel];I=i[sel];far=(I>=thr)&(I<23500)
  if len(I)<6: continue
  order=np.argsort(P)
  P,far=P[order],far[order]
  if side=='W':far=~far
  val=[]
  for j in range(2,len(P)-1):
   # Lower x is the asphalt side of an east edge. The opposite is true at the west edge.
   wrong=int(far[:j].sum())+int((~far[j:]).sum())
   val.append((wrong,(P[j-1]+P[j])/2))
  if not val: continue
  err=min(n for n,t in val)
  cuts=[t for n,t in val if n==err]
  mid=(max(cuts)+min(cuts))/2
  if mid-left<.35 or right-mid<.35:continue
  result.append((mid,len(I),err))
 if len(result)<2:return None
 med=np.median(np.array(result),axis=0)
 if med[2]/med[1]>.25:return None
 return [float(np.round(med[0],2)),int(med[1]),int(med[2])]
rows=[]
for k in [282,284,285.6,288,290,292.4,294,296,298,300,302,303,304,305,306,307.61,309,310,311,312,313,314,315,316,317,318,319,320,321,322.9,324,325,326]:
 W0=36.8-(k-307.61)*.094+max(0,k-321.6)**2*.09
 W=row(x,k,'W',W0-1.65,W0+2)
 # Search wide east flare only where sightlines avoid the old path and the east wing.
 if k<=293:E=row(x,k,'E',47,58)
 elif k<=302:E=None
 elif k<307:E=row(x,k,'E',43.6,56)
 elif k<=322.9:E=row(x,k,'E',41.5,48.8)
 else:E=row(x,k,'E',42.6,49.5)
 rows.append([k,W,E])
fitted=[]
for source in [227,228,229]:
 g=(abs(u)<3.6)&(abs(v)<9)
 train=g&(s!=source);test=g&(s==source)
 road=np.column_stack((1+0*u,u,v,u*u,u*v))
 factor=np.clip((3.3528-abs(v-.85))/1.8288,0,1)
 def err(height):
  y=h-factor*height
  b=np.linalg.lstsq(road[train],y[train],rcond=None)[0]
  residual=np.abs(y[test]-road[test]@b)
  return clean(np.median(residual))
 fitted.append([source,int(test.sum()),err(0),err(.0762),err(.09)])
print(json.dumps(dict(classes=[int(region.sum()),max(q[1] for q in scores),offsets],laserToMapShift=clean([dx,dz]),flightlineValidation=fitted,edgeRows=rows),indent=1))
