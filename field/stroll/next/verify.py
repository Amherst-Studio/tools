"""Regenerate the source packet and test three actual dormer tips against the dated roof evidence."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
here=Path(__file__).parent
packet=json.loads((here/'plan.json').read_bytes())
assert packet==json.loads(subprocess.check_output([sys.executable,'-IB',str(here/'study.py')]))
base=Path(packet['source'])
h=json.loads((base/'src/loop-roofs.json').read_bytes())['homes'][7]
assert h['record']=='117164_906002'
g=packet['sites']['4591']
t=g['physical'];a=g['roof']
assert len(g['survey']['STRUCTURES']['4591']['uv'])==23
assert t['drive']['observationsInConflict']['ground']==35
assert abs(t['drive']['missingInsideWall']-9.41852)<.001
assert abs(g['sill']['delta']-2.29567)<.001
for k in ('garageCross','mainCross','frontLow','backCross','backLow'):
 q=a['test'][k]
 assert q['count']>=25 and q['medianCurrent']>1.15 and q['medianFiveFold']<.08
l,_,r,b,_,mid,peak,pitch,*_=h['parts'][0]
depth=min(3.4,(b-mid)*.74)
top=min(peak-.25,peak-pitch*depth+1.895)+.63
def rot(a):return np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
origin=np.array(g['anchor'])
mesh=np.memmap(base/'Unity/Assets/Resources/Cherry.bytes',mode='r',offset=76,dtype='<f4').reshape(2,-1,3)[0]
projected=(mesh[:,0]>709)&(mesh[:,0]<739)&(mesh[:,2]>-1144)&(mesh[:,2]<-1110)
body=mesh[projected].astype(float)
las=np.load(Path('.cache/roof-scan')/packet['project']/'orchard.npy',mmap_mode='r')
q=las[(abs(las[:,0]-h['x'])<20)&(abs(las[:,1]-h['z'])<20)].astype(float)
height=q[:,2]-95-h['base']
for index in range(3):
 uv=np.array([l+(r-l)*(index+.72)/3.44,mid+depth+.19])
 x,z=origin+uv@rot(h['yaw']).T
 assert np.linalg.norm(body-[x,top+h['base'],z],axis=1).min()<.00015
 v=(np.hypot(q[:,0]-x,q[:,1]-z)<.83)&(q[:,4]==1)&(q[:,3]==1)&(height>3)
 print('Packed dormer',index+1,'frame UV',np.round((np.array([x,z])-origin)@rot(g['bearing']),3),
  'top',round(top,3),'returns',v.sum(),'median',round(float(np.median(height[v])),3),'max',round(float(height[v].max()),3))
s=packet['sites']['4579']
assert .94<s['physical']['paths']['3999']['inExistingWall']<.96
assert .82<s['supplement']['step7731']['coveredByPackedWalk']<.83
print('Source and packed checks passed')
