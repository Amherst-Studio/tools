"""Read LindenPond packet 7 plus cell 5,-8 only. No bakes. Emit meters, hashed diagnostics and a candidate walking probe."""
import runpy
from pathlib import Path
D=runpy.run_path(str(Path(__file__).with_name('site.py')))
globals().update({k:v for k,v in D.items()if not k.startswith('_')})
# Conservative union of projected surfaces whose height intersects a
# standing adult from above toes to head. Keep vertical lines and points.
body=(alt[:2738].max(1)>.79)&(alt[:2738].min(1)<2.56)
pieces=sh.convex_hull(sh.multipoints(ps[:2738][body]))
obstruction=sh.union_all([solid,*pieces])
for field,q in [('walk',visible),('survey',walk),('drive',asphalt),('wall',solid),('structure',town),('envelope',obstruction)]:
 print(field,round(q.area,5),'center intersection',round(q.intersection(cl).length,5),'buffer .24',round(sh.buffer(q,.24).intersection(cl).length,5))
print('leg',lines(cl))
def route(center=-3.142,start=4.33,end=2.,terminal=.52):
 def place(d):
  a=cl.interpolate(max(0,cl.length-d))
  t=np.clip((start-d)/(start-end),0,1)
  return [a.x+(center-a.x)*t*t*(3-2*t),a.y]
 q=sh.LineString([place(d) for d in np.linspace(cl.length-.32,terminal,85)])
 return q
r=route()
print('witness')
for field,q in [('walk',visible),('survey',walk),('drive',asphalt),('wall',solid),('structure',town),('envelope',obstruction)]:
 print(field,round(sh.distance(q.boundary if field in ('walk','survey') else q,r),5),r.difference(q).length)
for p in r.coords[::8]:
 a=sh.Point(p);print(np.round(p,3),np.round([a.distance(q) for q in (visible.boundary,walk.boundary,solid,obstruction)],4))
