"""Run after roof-points.py garage. Report returns, never fill missing measurements."""
import json, numpy as np
from pathlib import Path
src=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018')
x,z,y,cls,_=np.load(src/'garage.npy').astype('f8').T
y-=95
venues=json.load(open('src/map.json'))
garage=next(b for b in venues['buildings'] if b[6]=='Campus Center Parking Garage')
A=-.3
u=(x-garage[0])*np.cos(A)+(z-garage[1])*np.sin(A)
v=(z-garage[1])*np.cos(A)-(x-garage[0])*np.sin(A)
def sample(values):
    return dict(count=len(values),p10=round(float(np.percentile(values,10)),3),
                p50=round(float(np.median(values)),3),p90=round(float(np.percentile(values,90)),3))
deck=sample(y[(np.abs(u)<34)&(np.abs(v)<26)])
assert -19<deck['p50']<-17
roads=[r for r in venues['roads'] if r[1]>=0]
data=dict(source=src.name,datum=95,anchor=garage[:2],angle=A,deck=deck,lanes={})
for i in (888,765,919,2671,2672,2673,2674,2675,2676,5060):
    name,kind,p=roads[i]
    nodes=[]
    for X,Z in zip(p[::2],p[1::2]):
        if np.hypot(X+1194,Z+123)>106:continue
        returns=y[((x-X)**2+(z-Z)**2<=2.3**2)&(cls==2)]
        if len(returns)>=10:nodes.append([X,Z,sample(returns)])
    data['lanes'][i]=dict(name=name,stations=nodes)
print(deck)
print('Median ground at last measured points',[(i,q['stations'][-1][2]['p50']) for i,q in data['lanes'].items() if q['stations']])
Path('src/garage-survey.json').write_text(json.dumps(data,indent=1)+'\n')
