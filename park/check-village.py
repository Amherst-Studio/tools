"""Evaluate packed road and marking evidence in the registered East Pleasant frame."""
from packed import *
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
parser.add_argument('--survey',type=Path,default=Path('src/village-park.json'))
parser.add_argument('--report',type=Path)
parser.add_argument('--record',action='store_true',help='Record the unmet baseline targets, without treating them as a candidate pass.')
args=parser.parse_args()
pack=Pack(args.assets);ref=readjson(args.survey)
assert ref['roads']=={'main':943,'entrance':574}
assert ref['nodes']=={'main':12869910286,'entrance':12869910282}
assert pack.routes[943][:2]==['East Pleasant Street',3]
assert pack.routes[943][2][14:18]==[-54.9,-529.5,-53.7,-538.3]
assert pack.routes[574][2][:4]==[-54.9,-529.5,-46.5,-528.4]
def street(points):return np.array([local(x,z)for x,z in points])
def line(pair):return LineString(street(pair))
def target(q,key):return street(ref[q][key])
def interpolated(points,x,dim):
 out=[]
 for a,b in zip(points,points[1:]):
  if min(a[dim],b[dim])<=x<=max(a[dim],b[dim])and a[dim]!=b[dim]:
   out.append(a[1-dim]+(x-a[dim])/(b[dim]-a[dim])*(b[1-dim]-a[1-dim]))
 assert out,(x,points)
 return out
def intervals(start,stop,step,query):
 points=np.arange(start,stop,step);v=np.array([query(x)for x in points])
 bounds=np.flatnonzero(np.diff([0,*v,0])).reshape(-1,2)
 return [[round(float(start+step*(k-.5)),4)for k in row]for row in bounds]
def paved(u,t):return pack.raster(*world(u,t))
fail=[]
def require(ok,reason):
 if not ok:fail.append(reason)
report={'authority':str(args.survey),'assetRoot':str(args.assets),'recordOnly':args.record,'throughWidth_m':pack.rules['profile'][943][3][8]}
report['transects']={}
for edge,z,side in [('eastNorth',-549.75,1),('west',-504.75,0)]:
 actual=next(row[side]for row in pack.rows(z)if row[0]<world(0,z+538.3)[0]<row[1])
 expected=interpolated(ref['edges'][edge],z,1)[0]
 report['transects'][edge]=dict(z=z,asphaltEdge=float(actual),reference=round(expected,4),absoluteMiss=round(abs(expected-actual),4))
 require(abs(actual-expected)<=ref['uncertainty_m']['bayOuterEdge']+.25,edge+' boarding transect')
report['edgeProfiles']={}
for edge,stations in [('eastNorth',[-43,-39,-37,-35,-33,-30,-27,-23,-19,-15,-11,-7,-4,-2]),('eastSouth',[15,16,17,18,19,20,21,22,23]),('west',[-4,-2,0,2,4,6,8,10,14,18,22,26,29,32,34,36,38,40,42,44])]:
 side=int(edge!='west');entries=[]
 for t in stations:
  expected=interpolated(target('edges',edge),t,1)[0]
  actual=pack.localRoad(t)[side]
  miss=abs(expected-actual)
  entries.append([t,round(float(expected),3),round(float(actual),3),round(float(miss),3)])
  # The measured outer curb has a sharper position than shaded tapers.
  taper=edge=='eastSouth'or edge=='west'and not 9<=t<=32 or edge=='eastNorth'and t<-29
  tol=ref['uncertainty_m']['shadedTaper'if taper else'bayOuterEdge']+math.sqrt(.125)
  require(miss<=tol,edge+' edge at station '+str(t))
 report['edgeProfiles'][edge]={'columns':['station','reference_u','packed_u','absoluteMiss'],'peak':max(r[-1]for r in entries),'samples':entries}
report['entrance']=[]
for u in [9.5,10.5,11.5,13,14.8]:
 expected=[interpolated(target('edges',key),u,0)[-1]for key in ('eastNorth','eastSouth')]
 row=next((span for span in intervals(-5,22,.025,lambda t:paved(u,t))if span[0]<8<span[1]),None)
 error=max(abs(a-b)for a,b in zip(row,expected))if row else None
 report['entrance'].append(dict(u=u,expected=np.round(expected,3).tolist(),packed=row,absoluteMiss=None if error is None else round(float(error),3)))
 require(error is not None and error<=ref['uncertainty_m']['shadedTaper']+math.sqrt(.125),'497 mouth at u='+str(u))
# Compare the four long edges in the source to the actual painted union.
white=pack.union(0);yellow=pack.union(1)
rails={key:line(points)for key,points in ref['crossings'].items()}
report['rails']={}
for key,geom in rails.items():
 samples=sh.line_interpolate_point(geom,np.linspace(.01,.99,200),normalized=True)
 tol=ref['uncertainty_m']['mainPaint'if key.startswith('main')else'entrancePaint']
 d=sh.distance(samples,white)
 runs=slices(white,*geom.coords)
 # Inside a rail's uncertainty band, every metre must stay connected.
 mask=sh.dwithin(samples,white,tol)
 report['rails'][key]=dict(length=round(geom.length,3),onLine=round(sum(v-u for u,v in runs)/geom.length,4),
    withinSurveyTolerance=round(float(mask.mean()),4),peakGap_m=round(float(d.max()),4))
 require(mask.mean()>.98,key+' paint continuity')
report['crossings']={}
for name,a,b,count,expected in [
 ('main','mainNorthRail','mainSouthRail',9,[-4.78,-3.35,-1.85,-.225,1.28,2.79,4.275,5.85,7.375]),
 ('entrance','entranceWestRail','entranceEastRail',7,[3.23,4.8,6.4,7.95,9.33,10.91,12.48])]:
 mid=LineString((np.asarray(rails[a].coords)+np.asarray(rails[b].coords))/2)
 spans=slices(white,*mid.coords)
 bars=[(start,end)for start,end in spans if end-start>=.165]
 centers=[round(mid.interpolate((start+end)/2).coords[0][int(name=='entrance')],3)for start,end in bars]
 widths=[round(end-start,3)for start,end in bars]
 maxerr=max(abs(x-y)for x,y in zip(centers,expected))if len(centers)==count else None
 report['crossings'][name]=dict(bars=len(bars),expected=count,centers=centers,widths=widths,
    referenceCenters=expected,peakCenterOffset=None if maxerr is None else round(maxerr,3),
    span=round(bars[-1][1]-bars[0][0],3)if bars else 0)
 require(len(centers)==count,name+' bar count')
 require(maxerr is not None and maxerr<=ref['uncertainty_m'][name+'Paint']+.08,name+' bar stations')
 require(all(.17<=w<=.7 for w in widths),name+' anomalous white width')
# Distinct offset broken lines are visible lengthwise at both pull-offs.
# Sample thin corridors rather than copying the generator's stripe endpoints.
report['laneEdges']={}
for name,u,t0,t1,lo,hi in [
 ('eastThrough',3.53,-38.4,-1.49,10,12),
 ('eastOuter',5.06,-37.6,-1.47,9,11),
 ('westThrough',-3.68,1.31,41.1,10,12),
 ('westOuter',-5.24,1.06,40.7,10,12)]:
 ticks=np.arange(t0,t1,.025)
 mask=sh.intersects(white,sh.linestrings(np.stack([np.column_stack([np.full(len(ticks),u-.24),ticks]),np.column_stack([np.full(len(ticks),u+.24),ticks])],axis=1)))
 runs=np.flatnonzero(np.diff(np.r_[0,mask.astype(int),0])).reshape(-1,2)
 spans=[(round(t0+.025*i,3),round(t0+.025*j,3))for i,j in runs if j-i>9]
 report['laneEdges'][name]=dict(count=len(spans),spans=spans)
 require(lo<=len(spans)<=hi and all(.55<=v-u<=1.46 for u,v in spans),name+' dash spacing')
# Confirm the two wider ladders actually meet asphalt in the packed map.
# Keep this diagnostic separate from painted line coverage: a missing rail
# cannot pass solely because the surface underneath it happens to be paved.
report['paintOnPaving']={}
for name,(a,b)in {'main':('mainNorthRail','mainSouthRail'),'entrance':('entranceWestRail','entranceEastRail')}.items():
 poly=Polygon([*rails[a].coords,*reversed(rails[b].coords)]).buffer(.16)
 tri=pack.street[pack.marks==0]
 inside=sh.covers(poly,sh.points(tri.mean(1)))
 pts=tri[inside].reshape(-1,2)
 off=[(round(float(u),4),round(float(t),4))for u,t in pts if not paved(u,t)]
 report['paintOnPaving'][name]=dict(corners=len(pts),outside=len(off),examples=off[:4])
 require(len(pts)>0 and not off,name+' paint support')
report['busPosts']={}
for row in pack.transit:
 if not(-82<row['x']<-33 and -595<row['z']<-483):continue
 x,z=row['x'],row['z'];u,t=local(x,z);east=u>0
 edge='eastNorth'if east else'west'
 curb=LineString(ref['edges'][edge]);pad=Polygon(ref['pads']['northbound0054'if east else'southbound0053'])
 expected=interpolated(target('edges',edge),t,1)[0]
 offset=(u-expected)*(1 if east else -1)
 report['busPosts'][edge]=dict(index=row['id'],x=round(x,4),z=round(z,4),onPackedPavement=bool(pack.raster(x,z)),curbOffset_m=round(float(offset),4),distanceToPad_m=round(pad.distance(Point(x,z)),4))
 require(not pack.raster(x,z)and offset>.15,'boarding post clearance '+edge)
require(len(report['busPosts'])==2,'boarding post count')
report['problems']=fail
if args.report:args.report.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:report[k]for k in ('transects','entrance','rails','crossings','busPosts')},indent=1))
print(('Baseline deficiencies'if args.record else'Candidate deficiencies'),len(fail),fail)
if not args.record and fail:raise SystemExit(1)
