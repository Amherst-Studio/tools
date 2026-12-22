"""Source observations on the south shoulder, read only. Project-root invocation."""
from pathlib import Path
import hashlib,sys,json,subprocess,numpy as np,shapely as sh
from shapely.affinity import translate
sys.path.insert(0,'scripts')
from amherst_2009 import read
d=Path(__file__).parent
surv=next(g for ii,t,g in read("ROAD",(20,350,63,308))if ii==5)
# This shift is an estimate from matching the surveyed ladder, not a
# town-wide transformation. Report both measured and registered shapes.
road=translate(surv,.261,-.833)
def west(shape,z):
 return round(float(sh.get_coordinates(shape.intersection(sh.LineString([[29,z],[56,z]])))[:,0].min()),3)
q=Path('.cache/ramp-run/bend-ground.npy')
laser=np.load(q)
x,z,H,c,I,R,S,T=laser[laser[:,3]==2].T
x+=.261;z-=.833
survey=json.loads(subprocess.check_output(['node',d/'bend-colors.mjs']))
X,Z,red,green,blue=np.array(survey['lines']).T
trace=[]
rows=json.loads((d.parent/'edges.json').read_text())['rows']
for s in [314,328,330,332,333,335]:
 side=1 if s>320 else -1
 edge=next(r[1 if side==1 else 2]for r in rows if r[0]==s)
 item={'south':s,'bank':'west'if side==1 else 'east','game_edge':edge}
 if side==1:item.update(town2009=west(surv,s),fitted_town2009=west(road,s))
 for label,sign in [('inside',1),('outside',-1)]:
  l=(np.abs(z-s)<=.68)&(sign*side*(x-edge)>.20)&(sign*side*(x-edge)<1.24)
  a=(np.abs(Z-s)<=.68)&(sign*side*(X-edge)>.20)&(sign*side*(X-edge)<1.24)
  item[label]=dict(returns2015=int(l.sum()),median_intensity2015=round(float(np.median(I[l])),1),median_G_minus_B_2025=round(float(np.median((green-blue)[a])),2))
 trace.append(item)
print(json.dumps(dict(observations=trace,laser_subset_sha256=hashlib.sha256(q.read_bytes()).hexdigest(),tiles_sha256=survey['hash'],
 caution='Registered ROAD 5 predates the redesign at the table. Only compare the southern bend for 2009. The +0.261 east / −0.833 south adjustment comes from the local laser alignment with the 2025 crossing. Intensity and spring color support a transition, not survey-grade coordinates. Neither distinguishes a curb profile.'),indent=2))
