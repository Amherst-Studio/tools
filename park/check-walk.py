"""Validate paths, curbs and entrance markings independently of road generators."""
import argparse
from packed import *
from grade import Heights
parser=argparse.ArgumentParser()
parser.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
parser.add_argument('--report',type=Path)
parser.add_argument('--record',action='store_true',help='Record deficiencies in a historical baseline only.')
args=parser.parse_args()
pack=Pack(args.assets)
heights=Heights(args.assets)
v=readjson(Path('src/village-park.json'));r=readjson(Path('src/entrance-574.json'))
report=dict(test=str(args.assets),recordOnly=args.record)
fail=[]
def require(ok,msg):
 if not ok:fail.append(msg)
def pointset(points,every=.08):
 l=LineString(points)
 return sh.line_interpolate_point(l,np.linspace(0,l.length,1+math.ceil(l.length/every)))
def distances(coords,surface):
 d=sh.distance(pointset(coords),surface)
 return dict(points=len(d),p95=round(float(np.quantile(d,.95)),4),max=round(float(d.max()),4),outside=int(np.count_nonzero(d>.001)))
def union(poly):
 return sh.union_all(poly[sh.area(poly)>1e-7],grid_size=.0001)
def share(a,b):
 return round(float(sh.intersection(a,b,grid_size=.0001).area/a.area),5)
raw=[np.frombuffer(pack.cell(k)[2],dtype='<f4').reshape(2,-1,3,3)for k in KEYS]
p,material=np.concatenate(raw,axis=1)
slots=material[:,0,0]
x,_,z=p.mean(1).T
site=(x>=-75)&(x<134)&(z>=-587)&(z< -484)
walk=site&np.isin(slots,[-6,-32])
planes=sh.polygons(p[:,:,[0,2]].astype('f8'))
foot=union(planes[walk])
concrete=union(planes[site&(slots==-6)])
curb=union(planes[site&(slots==-14)])
report['pads']={}
for name,ring in v['pads'].items():
 pad=Polygon(ring)
 result=report['pads'][name]=dict(walk=share(pad,foot),concrete=share(pad,concrete))
report['walkSamples']={k:distances(path,foot) for k,path in v['centerlines'].items()if k.startswith('walk')}
report['curbSamples']={k:distances(path,curb) for k,path in v['edges'].items()}
# The entrance path joins the surveyed west landing at x=-38.5.
# A short taper blends into the recorded ring east of that joint.
branch=sh.intersection(Polygon(r['southWalk']),sh.box(-38.5,-550,130,-480))
core=sh.intersection(branch,sh.box(-37,-550,130,-480))
gap=sh.difference(core,foot,grid_size=.0001)
report['branch']={'area':round(branch.area,5),'coverage':share(branch,foot),'core':share(core,foot),'coreUncovered_m2':round(gap.area,6)}
traces=report['branch']['spans']={}
for at in [-38.505,-38.495,-.005,.005,55.05,129.99]:
 u=-523+(at+38.5)*.11
 traces[str(at)]=slices(foot,(at,u-2),(at,u+6))
# At the 144m streaming boundary, check both pieces meet in XYZ.
def seam(path):
 out=set()
 for triangle in path:
  for x,y,z in triangle:
   if abs(x)<1e-5 and -519<z< -509:out.add((round(float(z),4),round(float(y),4)))
 return sorted(out)
both=[]
for k in ((-1,-4),(0,-4)):
 a,b=raw[KEYS.index(k)]
 both.append(seam(a[b[:,0,0]==-32]))
report['branch']['seam']=both
sel=walk&(slots==-32)&(x>-38.49)&(x<130)&(np.abs(z+522.104-.11*(x+38.5))<5)
q=p[sel].astype('f8')
if len(q):
 h=q[:,:,1]-heights.height(q[:,:,0],q[:,:,2])
 xx,yy,zz=q.mean(1).T
 splitErr=np.abs((yy-heights.height(xx,zz))-h.mean(1))
 report['branch']['surface']=dict(triangles=len(q),clearanceMM=[round(float(h.min()*1000),4),round(float(h.max()*1000),4)],
    maxInterpolationResidualMM=round(float(splitErr.max()*1000),4))
mask=(pack.triangles[:,:,0].min(1)>50)&(pack.triangles[:,:,0].max(1)<130)&(pack.triangles[:,:,1].max(1)< -500)&(pack.triangles[:,:,1].min(1)>-525)
white,yellow=[union(sh.polygons(pack.triangles[mask&(pack.marks==k)]))for k in (0,1)]
bars=np.asarray([row['estimated2025']for row in r['parkingLines']])
mid=bars.mean(1)
measures=[]
for index,line in enumerate(bars):
 pts=pointset(line*.8+mid[index]*.2)
 d=sh.distance(pts,white)
 measures.append([r['parkingLines'][index]['id'],round(float(d.max()),4) if np.isfinite(d).all()else None])
offset=(mid[-1]-mid[0])/np.linalg.norm(mid[-1]-mid[0])
spans=slices(white,mid[0]-offset,mid[-1]+offset*1.35)
report['stripes']={'records':measures,'strokeWidths':[round(b-a,4)for a,b in spans],'yellowShare':share(Polygon(r['yellowStrip']),yellow)}
cars=sorted([row for row in pack.meta[(0,-4)][0]if 44<=row[0]<=49 and 55<=row[1]<=130 and -515<=row[3]<=-500],key=lambda row:row[1])
report['parking']=[]
for row,observed in zip(cars,r['parkedCenters2025']):
 pt=Point(row[1],row[3])
 report['parking'].append(dict(model=row[0],observedDistance=round(pt.distance(Point(observed)),4),inside=Polygon(r['parkingStrip']).covers(pt),asphalt=bool(pack.raster(row[1],row[3]))))
for name,pad in report['pads'].items():
 require(pad['walk']>=.995 and pad['concrete']>=.90,'uncovered pad '+name)
for name,trace in report['walkSamples'].items():
 require(trace['max']<=v['uncertainty_m']['walkCentre']and trace['p95']<=.001,'off walk '+name)
for name,trace in report['curbSamples'].items():
 require(trace['p95']<=v['uncertainty_m']['bayOuterEdge']and trace['max']<=v['uncertainty_m']['shadedTaper'],'curb offset '+name)
# The east curb returns into the access where the narrower bare edge
# estimate is uncertain. Do not give clear straight segments that latitude.
trace=pointset(v['edges']['eastNorth']);d=sh.distance(trace,curb)
bad=trace[d>v['uncertainty_m']['bayOuterEdge']]
report['eastReturn']=dict(aboveBayTolerance=len(bad),location=sh.get_coordinates(trace[np.argmax(d)]).flatten().round(4).tolist())
require(np.all(sh.covers(sh.box(-46,-538,-43,-533),bad)),'east curb away from return')
require(report['branch']['coverage']>.995 and branch.difference(foot.buffer(r['uncertainty_m']['walk'])).area<.001,'access sidewalk coverage')
for at,span in traces.items():
 require(len(span)==1 and 2<=span[0][1]-span[0][0]<3,'access walk section '+at)
require(len(both[0])>=2 and both[0]==both[1],'unmatched surface seam')
require(len(q)>0 and h.min()>.004 and h.max()<.033 and splitErr.max()<.0001,'detached 497 walk')
require([i for i,d in measures]==list(range(4356,4369))and all(d is not None and d<.005 for i,d in measures),'missing white paint')
require(len(spans)==13 and all(.09<=b-a<=.115 for a,b in spans),'wrong parking count or line width')
require(report['stripes']['yellowShare']>.995,'missing yellow band')
require(len(cars)==6 and len(set(c[0]for c in cars))==6 and all(c['inside']and c['asphalt']and c['observedDistance']<=2.25 for c in report['parking']),'parked layout')
report['problems']=fail
if args.report:args.report.write_text(json.dumps(report,indent=2)+'\n')
print('Walk and pads',report['branch']['coverage'],'white lines',len(spans),'yellow',report['stripes']['yellowShare'],'cars',len(cars))
print(('Baseline deficiencies'if args.record else'Candidate deficiencies'),len(fail),fail)
if fail and not args.record:raise SystemExit(1)
