"""Historical canopy evidence for the two Woodland candidates behind TOA building 4623.
Read only. Counts use USGS LAS points, independent of the selected tree models.
"""
from pathlib import Path
import json,sys,numpy as np
sys.path.insert(0,'scripts')
from amherst_2009 import read
src=json.loads(Path('src/neighborhood-roofs.json').read_bytes())
assert src['homes'][63]['record']=='116928_906223'
cloud=np.load(Path('.cache/roof-scan')/src['project']/'orchard.npy',mmap_mode='r')
keep=(abs(cloud[:,0]-502)<6)&(abs(cloud[:,1]+1337)<10)
X,Z,Y,cls,_=cloud[keep].astype(float).T
marks=[(i,*t.coords[0]) for i,k,t in read('TREE',(492,-1326,511,-1357))]
for j,x,z in [(13,501.84595,-1341.10083),(14,502.5,-1333.5)]:
 dist=np.hypot(X-x,Z-z)
 gs=(dist<3.5)&(cls==2)
 M=np.c_[X-x,Z-z,np.ones(len(X))]
 fit=np.linalg.lstsq(M[gs],Y[gs],rcond=None)[0]
 H=Y-M@fit
 near=[i for i,a,b in marks if np.hypot(x-a,z-b)<3.5]
 assert not near
 print('j',j,'x,z',x,z,'local ground points',gs.sum(),'TOA09 stamps',near)
 for r in [.5,1,2,3.5]:
  q=H[(cls==1)&(dist<r)&(H>.4)]
  print('radius',r,'count',len(q),'median,p94,max',np.percentile(q,[50,94,100]).round(3)if q.size else '-')
  if j==13 and r==2:assert not q.size
  if j==14 and r==2:assert len(q)==108 and np.percentile(q,94)>10
