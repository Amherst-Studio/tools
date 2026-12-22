"""Compare terrain models on held-out USGS class-2 ground points at Wildwood."""
import numpy as np,json
from pathlib import Path
D=Path(__file__).parent
a=np.load(Path('.cache/ramp-run')/'evidence-ground.npy')
x,z,h,c,i,r,s,t=a[a[:,3]==2].T
target=json.load(open(D.parent/'target.json'))
U,V=target["centerXZ"]
cos,sin=target["tangent"]
u,v=(x-U)*cos+(z-V)*sin,(z-V)*cos-(x-U)*sin
M=np.column_stack((np.ones(len(h)),u,v,u*u,u*v,v*v,s==227,s==229))
def fit(B,y,n=6):
 b=np.linalg.lstsq(B,y,rcond=None)[0]
 for k in range(n):
  w=np.sqrt(np.minimum(1,.036/np.maximum(1e-6,np.abs(y-B@b))))
  b=np.linalg.lstsq(B*w[:,None],y*w,rcond=None)[0]
 return b
def scalar(y):return np.round(y,5).tolist()
def stats(y):return [int(y.size),*scalar(np.percentile(y,[10,25,50,75,90]))] if len(y) else [0]
def table(q):return np.clip((3.3528-np.abs(q))/1.8288,0,1)
def runs(L=9,W=3.6):
 core=(abs(u)<W)&(abs(v)<L)
 result=[]
 for variant,cols in [('plane',[0,1,2]),('crowned',[0,1,2,3,4]),('curved',[0,1,2,3,4,5]),('curved+strip',[0,1,2,3,4,5,6,7])]:
  A=M[core][:,cols]; y=h[core]; k=v[core]
  def score(off):
   d=table(k-off)
   B=np.column_stack((A,d))
   b=fit(B,y)
   err=B@b-y
   return [float(np.minimum(abs(err),.06).mean()),off,b[-1],float(np.median(np.abs(err))),b[2]]
  val=min([score(off) for off in np.arange(-.2,1.71,.025)])
  val=scalar(np.array(val))
  err0=fit(A,y)
  e0=abs(A@err0-y)
  result.append(dict(model=variant,span=L,halfWidth=W,n=len(y),centerOffset=val[1],rise=val[2],medianAbsError=val[3],centerSlope=val[4],noTableMedianAbsError=scalar(np.median(e0))))
 return result
def separateEstimate(off=0,W=3.75):
 q=np.abs(v-off); w=abs(u)<W
 base=w&(q>4)&(q<9); top=w&(q<1.5)
 b=np.linalg.lstsq(M[base,:3],h[base],rcond=None)[0]
 d=h-M[:,:3]@b
 bins=[]
 for j in range(-8,8):
  ii=w&(v>=j*.5)&(v<(j+1)*.5)
  bins.append([.5*j+.25,int(ii.sum()),scalar(np.median(d[ii])),int(np.median(i[ii]))])
 return dict(frameOffset=off,baselineCount=int(base.sum()),baselineElevation=scalar(b[0]),longSlope=scalar(b[2]),centerStats=stats(d[top]),profiles=bins,bySource={str(n):stats(d[top&(s==n)]) for n in [227,228,229]})
result=dict(frame=[U,V,cos,sin],measurements="u eastwards along bars, v south (inbound). All heights m. stats are n, p10, p25, p50, p75, p90. Profiles are s, n, residual, median intensity.",simple=separateEstimate(),shifted=separateEstimate(.8),sensitivity=runs()+runs(7)+runs(12)+runs(9,3.0))
print(json.dumps(result,indent=1))
