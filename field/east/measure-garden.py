"""Optional field source replay. Run from the repo root with alignment Python -IB."""
from pathlib import Path
import numpy as np,json,math
r=json.loads(Path('scripts/field/east/record.json').read_bytes())['record']
assert r['townStructure']==4571
path='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
q=np.load(Path('.cache/roof-scan')/path/'orchard.npy',mmap_mode='r')
o=np.array([r['x'],r['z']])
c,s=math.cos(r['yaw']),math.sin(r['yaw'])
loc=np.array([[c,-s],[s,c]])
a=q[(abs(q[:,0]-o[0])<27)&(abs(q[:,1]-o[1]+9)<24)].astype(float)
a[:,:2]=(a[:,:2]-o)@loc
ground=a[a[:,3]==2,:3]
for u,v in [(-10.11,4.68),(1.48,4.317)]:
 within=np.hypot(a[:,0]-u,a[:,1]-v)<.55
 accepted=[]
 for U,V,Y,cls,last in a[within]:
  if cls!=1 or last!=1:continue
  dx=ground[:,:2]-[U,V]
  i=np.argpartition((dx**2).sum(axis=1),36)[:36]
  h=Y-np.linalg.lstsq(np.c_[dx[i],np.ones(len(i))],ground[i,2],rcond=None)[0][2]
  if .24<h<3.25:accepted.append([U,V,h])
 assert len(accepted)==3
 x,z=np.array([u,v])@loc.T+o
 I=(x/82350-72.515+180)/360*524288
 J=(1-math.asinh(math.tan((42.39-z/111090)*math.pi/180))/math.pi)*262144
 tile=Path('.cache/road-survey')/f'{int(I)}-{int(J)}.jpg'
 assert tile.is_file()
 print('u v',u,v,'xz',round(x,5),round(z,5),'2015 local uv and height',np.array(accepted).round(4).tolist())
 print('2025',tile,'pixel at UV reference',np.round([256*(I%1)-.5,256*(J%1)-.5],2).tolist())
