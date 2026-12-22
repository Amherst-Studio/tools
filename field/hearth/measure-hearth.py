"""Read the pinned Amherst landbase and footprint already used for the apron."""
from pathlib import Path
import json,sys
sys.path.insert(0,'scripts')
from amherst_2009 import read
import shapely as s
from shapely.geometry import Polygon
import numpy as np
c,d=np.cos(-2.851),np.sin(-2.851)
R=np.array([[c,-d],[d,c]])
def project(p):return (p-[662,-1016])@R
records={}
for layer,ids in [('SWALK',[2428]),('SWALK_CL',[6408]),('WALL',[1405,1406])]:
 for fid,kind,g in read(layer,(645,-1007,678,-1035)):
  if fid in ids:
   records[fid]=dict(layer=layer,kind=kind,uv=project(s.get_coordinates(g)).round(6).tolist())
apron=json.loads(Path('src/loopfront.json').read_bytes())['662']
assert apron['id']==1077 and len(records)==4
plan=Polygon(records[2428]['uv'])
drive=Polygon(project(np.array(apron['ring'])))
# Preserve the measured path. Carry its first four vertices 24 mm into
# the adjoining asphalt, where public 2 mm grid checks require a joint.
ring=np.array(records[2428]['uv'][:-1])
ring[:4,0]-=.024
foot=plan.union(Polygon(ring))
assert foot.geom_type=='Polygon' and not foot.interiors
assert .030<foot.intersection(drive).area<.04
# Keep triangles near their terrain grid windows. The game cutter adds
# the remaining terrain diagonals and drapes the finished height field.
surface=s.transform(foot,lambda p:p@R.T+[662,-1016])
triangles=[]
for x in range(651,675,3):
 for z in range(-1032,-1014,3):
  box=s.box(x,z,x+3,z+3)
  cut=surface.intersection(box)
  for tri in s.get_parts(s.constrained_delaunay_triangles(cut)):
   if tri.area>1e-8:triangles.append(s.get_coordinates(tri)[:-1].round(7).tolist())
assert abs(sum(Polygon(p).area for p in triangles)-surface.area)<.000001
pkt={'survey':records,'walkXZ':triangles,'datum':[662,-1016,-2.851]}
raw=json.dumps(pkt,separators=(',',':')).replace(']],[[',']],\n[[').replace(',"walkXZ"',',\n"walkXZ"')+'\n'
if '--emit' in sys.argv: print(raw,end='')
else: assert json.loads(raw)==json.loads(Path(__file__).with_name('approach.json').read_bytes())
