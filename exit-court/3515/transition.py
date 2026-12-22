"""Compare surveyed step and lidar-led roof extension at 3515. Keep raw wall stations unchanged."""
from pathlib import Path
import numpy as np, json, shapely as sh, math
q=Path(__file__).parent
p=json.loads((q/'packet.json').read_bytes())
xyz=np.load(q/'returns.npy')
x,z,h=xyz.T;h=h-p['groundMetres']
inside=sh.contains_xy(sh.Polygon(p['worldRing']),x,z)
a,b,c,d=p['sections']
select=inside&(h>4)&(h<9)
angle=p['yaw'];s,t=math.sin(angle),math.cos(angle)
u,v=((xyz[select,:2]-np.array(p['anchor'])[::2])@np.array([[t,-s],[s,t]])).T
h=h[select]
def predict(row):
 return np.min([plane['slope']*u+plane['intercept']for plane in row['planes']],axis=0)
A,B,C,D=map(predict,[a,b,c,d])
native=np.max([np.where((v>=r['along'][0])&(v<=r['along'][1]),predict(r),-np.inf)for r in [a,b,c,d]],axis=0)
assert np.isfinite(native).all() and len(native)==1014
ce,ds=c['planes'][1],d['planes'][0]
limit=(ds['intercept']-ce['intercept'])/(ce['slope']-ds['slope'])
edge=d['across'][0]
strip=(u>=edge)&(u<=limit)
stations=np.flatnonzero(strip&(v>9.80)&(v<10.91))
stations=stations[np.argsort(v[stations])]
rows=[]
for i in stations:
 rows.append(dict(uvh=np.round([u[i],v[i],h[i]],5).tolist(),
    C=round(float(C[i]),5),D=round(float(D[i]),5),errorC=round(float(abs(C[i]-h[i])),5),errorD=round(float(abs(D[i]-h[i])),5)))
clear=(abs(D-C)>.45)&(np.minimum(abs(C-h),abs(D-h))<.14)
lower=float(v[stations[clear[stations]&(abs(C[stations]-h[stations])<.14)]].max())
upper=float(v[stations[clear[stations]&(abs(D[stations]-h[stations])<.14)]].min())
assert lower<upper
k=round((lower+upper)/2,2)
candidate=np.where(strip&(v>=k)&(v<d['along'][0]),D,native)
def assess(y):
 err=abs(y-h)
 return dict(n=len(y),medianM=round(float(np.median(err)),6),p90M=round(float(np.percentile(err,90)),6),
        rmsM=round(float(np.sqrt((err**2).mean())),6),over25cm=int(np.sum(err>.25)),over1m=int(np.sum(err>1)))
data=dict(scope='3515 comparison only. Keep the measured exterior stations and contact polygon unchanged.',
 observed='North side of the C to D break. Use returns with plane separation greater than 0.45 m and minimum absolute residual less than 0.14 m. Return counts here are sparse. The check measures agreement with the same 2015 points used to locate the break.',
 unchangedWallStationV=d['along'][0],lastConsistentC=round(lower,5),firstConsistentD=round(upper,5),
 suggestedInternalStationV=k,suggestedU=[edge,round(limit,7)],
 nominalProjectionM=round(float(d['along'][0]-k),5),baseline=assess(native),extended=assess(candidate),samples=rows)
(q/'transition.json').write_text(json.dumps(data,indent=1)+'\n')
print(json.dumps({k:v for k,v in data.items()if k not in ['samples','observed','scope']}))
