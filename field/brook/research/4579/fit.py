import runpy,contextlib,io
from pathlib import Path
with contextlib.redirect_stdout(io.StringIO()):
 D=runpy.run_path(str(Path(__file__).with_name('probe.py')))
globals().update({k:v for k,v in D.items()if not k.startswith('_')})
a,b=4858,5086
pots=[sh.union_all(sh.polygons(ps[j:j+114]))for j in [a,a+114]]
beds=np.arange(len(ps))
broad=(ps[:,:,0].max(1)>-2.0)&(ps[:,:,0].min(1)<.60)&(ps[:,:,1].max(1)>5.5)&(ps[:,:,1].min(1)<8.55)&((beds<a)|(beds>=b))
ids2=np.where(broad)[0]
pieces=sh.convex_hull(sh.multipoints(ps[ids2]))
obstacles=sh.union_all(pieces)
shapes=dict(walk=visible,surveyWalk=walk,adjacent=data('SWALK',2436),stairs=data('STRUCTURES',7731),surveyWall=data('WALL',1991,sh.LineString),drive=drive,asphalt=asphalt,walls=solid,building=town,actual=obstacles,route=r)
def check(du,dv):
 delta=[du,dv]@turn(parcel['previousBearing']).T@rot
 s=sh.convex_hull(sh.multipoints(ps[a:b].reshape(-1,2)+delta))
 return delta,s,{name:round(s.distance(q),5) for name,q in shapes.items()}
if __name__=='__main__':
 for u in [1.03,1.10,1.17]:
  for v in [-1.38,-1.30]:
   d,s,z=check(u,v)
   close=ids2[sh.distance(pieces,s)<.025]
   print(u,v,z,'overlap',len(close),close[:3])
 print('adjacent',data('SWALK',2436).simplify(.02))
