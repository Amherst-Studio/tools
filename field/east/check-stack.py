"""Compare the original generated stack on building 4571 against USGS returns.
Run at repository root. Optional argument is a packed Unity/Assets/Resources directory.
"""
import json,math,sys
import numpy as np
from pathlib import Path
root=Path('.source-versions/ridgewalk-release-01')
source=root/'src'
data=lambda p:json.loads(p.read_bytes())
h=data(source/'loop-roofs.json')['homes'][6]
p=data(Path(__file__).with_name('record.json'))
r=p['record']
assert h['record']==r['record']=='117144_905893'
origin=np.array([h['x'],h['z']])
def rot(a):return np.array([[math.cos(a),-math.sin(a)],[math.sin(a),math.cos(a)]])
old=rot(h['yaw']);new=rot(r['yaw'])
l,_,right,_,_,ridge,peak=h['parts'][0][:7]
# Ridgewalk hillside.mjs generated the same stack for all eligible main
# roofs, placing it as a fraction of span by the site ordinal.
house_id=80+6
assert house_id%4 and house_id%3
stack=[l+(right-l)*.215,ridge-.65]@old.T+origin
def readmesh(base):
 q=np.memmap(base/'Cherry.bytes',dtype='<f4',mode='r',offset=76).reshape(2,-1,3,3)[0]
 g=q[(abs(q[:,0,0]-stack[0])<16)&(abs(q[:,0,2]-stack[1])<10)].astype(float)
 g[:,:,[0,2]]=(g[:,:,[0,2]]-stack)@old
 g[:,:,1]-=h['base']
 return g
g=readmesh(root/'Unity/Assets/Resources')
stack_faces=g[(np.abs(g[:,:,0])<.4971).all(1)&(np.abs(g[:,:,2])<.5201).all(1)]
assert len(stack_faces)==60
assert abs(stack_faces[:,:,1].max()-10.336)<.00001
assert np.max(np.abs(stack_faces[:12,:,[0,2]]),axis=(0,1)).round(4).tolist()==[.3685,.395]
project=data(source/'neighborhood-roofs.json')['project']
points=np.load(Path('.cache/roof-scan')/project/'orchard.npy',mmap_mode='r')
q=points[(abs(points[:,0]-origin[0])<22)&(abs(points[:,1]-origin[1])<22)].astype(float)
u,v=((q[:,:2]-origin)@new).T; y=q[:,2]-95-r['base']
s,t=((q[:,:2]-stack)@old).T
main=(u>=-11.70)&(u<=2.29)&(v>=-5.45)&(v<=3.73)
residual=y-np.minimum(*[a*v+b for a,b in p['planes'][0]])
assert y[main].max()<8.72 and residual[main].max()<.12
print('Earlier procedural center', stack.round(6), 'top',round(stack_faces[:,:,1].max(),4))
print('Main footprint returns',main.sum(),'max',round(y[main].max(),3),'max above plane',round(residual[main].max(),4))
for name,w,d,count in [('shaft',.737,.79,3),('cap',.994,1.04,4),('cap + 0.5 m',1.994,2.04,17)]:
 a=(abs(s)<=w/2)&(abs(t)<=d/2)
 assert int(a.sum())==count and abs(residual[a]).max()<.12
 print(name,'samples',int(a.sum()),'min-max',np.array([y[a].min(),y[a].max()]).round(3),
       'excess',np.array([residual[a].min(),residual[a].max()]).round(3))
if len(sys.argv)>1:
 q=readmesh(Path(sys.argv[1]))
 from shapely import box,polygons,intersects,union_all
 region=box(-.497,-.520,.497,.520)
 proj=polygons(q[:,:,[0,2]])
 overlap=intersects(region,proj)
 assert union_all(proj[overlap]).contains(region)
 assert q[overlap,:,1].max()<8.72 and abs(q[overlap,:,1].max()-8.6969)<.001
 print('Candidate triangles fully span former cap and terminate at measured ridge.')
