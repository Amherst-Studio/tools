"""Read-only replay check for the Whitney/Main pedestrian turnaround.
python3 -B scripts/field/junction/check-yield.py output/junction-verified-walk
Run scripts/field/junction/visible.mjs separately for source image contrast.
"""
from pathlib import Path
import math, json, sys, csv

root=Path(sys.argv[1])
rules=json.loads(Path('Unity/Assets/Resources/RoadRules.json').read_text())
controls={r[9]:r for r in rules['bars'] if r[9] in (6300399611,6300399612)}
zones={src:areas for src,*areas in rules['crossingHolds']}
assert set(controls)==set(zones)=={6300399611,6300399612}
assert [controls[i][8] for i in sorted(controls)]==[473,963]
assert all(c[5]==1 and c[11]==0 for c in controls.values())
north,south=zones[6300399611]
assert zones[6300399612]==[north,south]
def inside(zone,p):
 x,z,m,w,h=zone
 a,b=p[0]-x,p[1]-z
 d=math.hypot(1,m)
 return abs(a+m*b)<=d*w and abs(b-m*a)<=d*h
def table(name):
 with (root/f'junction-{name}.csv').open()as stream:return list(csv.DictReader(stream))
w,c=table('walk'),table('clearance')
order=[(p,str(i)) for p in ('east','west')for i in range(339)]
assert all([(row['pass'],row['frame'])for row in t]==order for t in (w,c))
q=[(float(r['east']),float(r['south']))for r in w]
assert q[:339]==q[339:][::-1]
held=[j for j,p in enumerate(q[:339]) if inside(north,p)]
assert held==list(range(held[0],held[-1]+1)) and not any(inside(south,p)for p in q)
assert all(j in held for j,row in enumerate(w[:339])if float(row['lift'])<.001)
absence=(2*(338-held[-1])+24)/30
assert absence<1.45 # Turnaround stays within existing stop dwell.
# Independent envelope projected from surveyed north stop. The south
# vehicle is too distant to identify individually in a nearest-only trace.
x,z,a,b,width=controls[6300399611][:5]
center=(x-3.05*a-.44*width*b,z-3.05*b+.44*width*a)
def box(p):
 u,v=p[0]-center[0],p[1]-center[1]
 return math.hypot(max(0,abs(a*u+b*v)-2.55),max(0,abs(a*v-b*u)-1.20))
def sight(r,p):
 u,v=float(r['eyeEast'])-p[0],float(r['eyeSouth'])-p[1]
 return min(box((p[0]+k*u/12,p[1]+k*v/12))for k in range(13))
foot=[float(r['footGap'])for r in c]
eye=[float(r['viewGap'])for r in c]
near=[int(r['nearby'])for r in c]
assert all(int(r['cars'])>=2 for r in c) and max(near)>=3
assert min(foot[:339])>10 and min(foot)>5 and min(eye)>5, (min(foot),min(eye))
errors=[abs(box(q[i])-foot[i]) for i in range(339,678)]+[abs(sight(w[i],q[i])-eye[i])for i in range(339,678)]
assert max(errors)<.005, max(errors)
assert 'Junction walk passed samples=678 shots=14' in (root/'run.txt').read_text()
assert sum(bool(r['shot'])and(root/(r['shot']+'.png')).is_file()for r in w)==14
print(json.dumps(dict(frames=len(w),eastMin=min(foot[:339]),westMin=min(foot[339:]),west93=foot[339+93],
                      bodyMin=round(min(foot)-.24,4),cameraMin=min(eye),holdFrames=[min(held),max(held)],
                      absenceSeconds=round(absence,3),worstStaticResidualMM=round(max(errors)*1000,3))))
