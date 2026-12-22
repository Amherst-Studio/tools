"""Recreate the two Whitney ladder cutouts from the 2009 Amherst returns and spring 2025 luminance stations."""
from pathlib import Path
import json, math, sys
import shapely as s
from shapely.geometry import Polygon
here=Path(__file__).parent
sys.path.insert(0,'scripts')
from amherst_2009 import read
box=(515,1599,554,1565)
d={i:g for i,_,g in read('PAVE_MARK',box)}
road=next(g.intersection(s.box(515,1565,554,1599)) for i,_,g in read('ROAD',box) if i==5)
inset=.1
pavement=road.buffer(-inset,join_style='mitre')
def crossing(ids,axis,bars,lean,extent,width=.380):
 x0,z0,m=axis
 rails=[sorted(d[i].intersection(s.box(515,1565,554,1599)).coords) for i in ids]
 pols=[]
 # Rung station u = x - lean * (z - z0 - m*(x - x0)). Convert normal width
 # to station offsets so rung width stays fixed despite each surveyed skew.
 half=width/2*math.hypot(lean,1-lean*m)
 cuts=[extent[0]]+[x+o for x in bars for o in (-half,half)]+[extent[1]]
 def edge(k,which,u):
  (x1,y1),(x2,y2)=rails[k]
  a=(y2-y1)/(x2-x1)
  b=y1-a*x1+which*width/2*math.hypot(1,a)
  x=(u+lean*(b-z0+m*x0))/(1-lean*(a-m))
  return (x,a*x+b)
 for j,(l,r) in enumerate(zip(cuts,cuts[1:])):
  # Divide both rails at identical rung stations. Clip convex bands to the
  # true road mouth, subdividing only a nonconvex remainder.
  q=[((0,-1),(0,1)),((1,-1),(1,1))]
  if j%2:q.append(((0,1),(1,-1)))
  for a,b in q:
   band=Polygon([edge(*a,l),edge(*a,r),edge(*b,r),edge(*b,l)]).intersection(pavement)
   for part in s.get_parts(band):
    if part.area<1e-8: continue
    for p in ([part] if abs(part.convex_hull.area-part.area)<1e-10 else s.get_parts(s.constrained_delaunay_triangles(part))):
     pols.append([[round(x,6),round(z,6)] for x,z in p.exterior.coords[:-1]])
 return dict(ids=ids,axis=axis,bars=bars,width=width,lean=lean,rails=[[[round(u,6) for u in p] for p in r] for r in rails],faces=pols)
packet=dict(inset=inset,
 # Move the first 530.76 m peak 10 mm to prevent a degenerate packed face.
 north=crossing([13035,13036],[537.48,1574.815,.05399325],[530.77,532.54,534.36,536.24,538.06,540.05,541.86,543.8],-.135,[528.72,546.28]),
 south=crossing([13037,13038],[532.25,1588.05,.034],[530.13,531.91,533.87,535.88],.045,[526.2,537.6]))
assert packet==json.loads((here/'crossings.json').read_text())
print('Town marks, angles and polygon cuts match both registered Whitney crossings.')
