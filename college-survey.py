"""Run after roof-points.py college. UMass Amherst local survey, units metres.
North is -z. These are top returns, not legal heights or construction plans.
"""
import json
from pathlib import Path
import numpy as np
src=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018')
points=np.load(src/'college.npy',mmap_mode='r')
a=.30
def local(x,z,r):
    X,Z,Y,C,_=points[(abs(points[:,0]-x)<r)&(abs(points[:,1]-z)<r)].astype('f8').T
    return (X-x)*np.cos(a)-(Z-z)*np.sin(a),(X-x)*np.sin(a)+(Z-z)*np.cos(a),Y-95,C
def stats(p):
    return dict(count=len(p),p10=np.percentile(p,10).round(3),median=np.median(p).round(3),p90=np.percentile(p,90).round(3))
u,v,y,c=local(-1081.8,37.4,72)
roof=(y>62)&(y<69)&(abs(u)<26)&(abs(v)<45)
sides=np.round(np.percentile([u[roof],v[roof]],[.5,99.5],axis=1).T,2)
result=dict(source=src.name,datum=95,angle=-a,plazaCenter=[-1081.8,37.4],
  plaza=stats(y[(u>18)&(u<25)&(abs(v)<35)&(c==2)]),
  court=stats(y[(u>-15)&(u<10)&(v>9)&(v<33)&(y<-25)]),
  mainRoof=stats(y[roof&(u>-17)&(u<12)&(v>-25)&(v<-6)]),
  serviceRoof=stats(y[roof&(u>-17)&(u<12)&(v>-34)&(v<-31)]),
  roof=stats(y[roof]),bounds=sides.tolist(),tower=np.mean(sides,axis=1).round(3).tolist())
u,v,y,c=local(-1066.9,113,23)
tip=(y>0)&(abs(u)<13)&(abs(v)<13)
result.update(chapelCenter=[-1066.9,113],belfry=[np.median(u[tip]).round(2),np.median(v[tip]).round(2)],
    finial=y[tip].max().round(3),ridge=stats(y[(abs(u+.9)<.6)&(abs(v)<10)&(y>-9)]),
    porch=stats(y[(abs(u)<9)&(v>13)&(v<16)&(c==2)]))
x,z,y,c,_=points.T
result['pond']=stats(y[(x>-968)&(x<-932)&(z>5)&(z<70)&(c==9)].astype('f8')-95)
Path('src/college-survey.json').write_text(json.dumps(result,indent=2)+'\n')
print(result)
