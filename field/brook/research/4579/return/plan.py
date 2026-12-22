"""Support diagram for the comparison. Draws registry coordinates, no textures."""
from pathlib import Path
import runpy, math
D=runpy.run_path(str(Path(__file__).with_name('roof-corner.py')))
globals().update({k:v for k,v in D.items() if not k.startswith('_')})
print('''<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="745" viewBox="0 0 1040 745">
<rect width="1040" height="745" fill="#fafaf6"/>
<style>text{fill:#1d2a31;font-family:Helvetica,sans-serif;font-size:17px}.title{font-size:25px;font-weight:bold}.sub{font-size:16px}.small{font-size:14px}</style>
<text x="34" y="40" class="title">Cherry Lane   /   4579   ·   Garage approach</text>
<text x="34" y="68" class="sub">Town coordinates in the house frame. Street at bottom. The circles show the last standing positions tested.</text>''')
def paint(k,g,c,outline='#6a6763',width=1,alpha=1,dash=''):
 def xy(p):
  return f'{34+k*500+125*(p[0]+4.6):.3f},{131+125*(p[1]-2.95):.3f}'
 def geom(p):
  if p.is_empty:return
  if hasattr(p,'geoms'):
   for sub in p.geoms:geom(sub)
  elif isinstance(p,(sh.Polygon,sh.LineString)):
   z='M'+' L'.join(map(xy,p.exterior.coords if isinstance(p,sh.Polygon) else p.coords))
   if isinstance(p,sh.Polygon):z+=' Z'
   print(f'<path d="{z}" fill="{c}" stroke="{outline}" stroke-width="{width}" opacity="{alpha}" stroke-dasharray="{dash}"/>')
 geom(g.intersection(sh.box(-4.6,2.95,-.85,6.88)))
for k,(x,Q,F) in enumerate([plan(),narrowed()]):
 a=34+k*500
 print(f'<text x="{a}" y="112" font-weight="bold">'+['Linden Pond signed geometry','Partial return trial, unbuilt'][k]+'</text>')
 paint(k,walk,'#d8ecdf','#729380')
 paint(k,drive,'#dbdfe2','#8d9198')
 paint(k,F,'#a8b5c7','#57687d')
 paint(k,town,'none','#2c577c',2,1,'8 4')
 paint(k,F.intersection(walk),'#ef7153','#d7614d')
 paint(k,hull(Q,2506,2530).convex_hull,'#394852')
 for i in [716,1888,2654]:paint(k,hull(Q,i,i+20).convex_hull,'#f3cd65','#725506')
 paint(k,cl,'none','#2a5641',2.4)
 paint(k,test.interpolate(-.0001).buffer(.24),'#fefefe','#2a5641',2,.75)
 print(f'<text x="{a+28}" y="165" class="small">Garage</text><text x="{a+339}" y="177" class="small">House</text><text x="{a+51}" y="485" class="small">1083</text>')
 print(f'<text x="{a+6}" y="650">'+['1.070 m² of 2437 inside the house.','0.053 m² still inside the projecting front corner.'][k]+'</text>')
print('''<text x="34" y="690" class="sub">Blue dashed outline = surveyed house   ·   Green = 2437 and 3999   ·   Red = overlap   ·   Gold = downspouts</text>
<text x="34" y="719" class="small">Partial trial retains old garage and front alignment. Body radius 240 mm. Station 320 mm short of the mapped path end.</text>
<path d="M872 32 v12 h125 v-12" fill="none" stroke="#353f42" stroke-width="2"/><text x="918" y="32" class="small">1 m</text></svg>''')
