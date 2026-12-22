"""Read-only Wildwood driveway paint, landing and camera regression.
Run from the project root using .cache/alignment/tools/bin/python -IB.
Default requires the known pre-repair defect. --fitted requires the joint replacement.
"""
from pathlib import Path
import sys,argparse,subprocess,hashlib,json,numpy as np,shapely as sh
sys.path.insert(0,'scripts/park')
from grade import Heights
from packed import triples,readjson,readchunk,sha,unpack
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('assets',type=Path,nargs='?',default=Path('Unity/Assets'))
cli.add_argument('--fitted',action='store_true')
cli.add_argument('--survey',action='store_true',help='Refresh observations against the local PDF and MassGIS tiles')
cli.add_argument('--target',action='store_true',help='Emit only proposed positions and reference evidence')
opt=cli.parse_args()
if not __debug__:raise RuntimeError('Assertions required')
assets=opt.assets
def m(x):return round(float(x),6)
def points(pt):return np.round(pt,6).tolist()
def xz(q):return q[:,:,[0,2]]
def region(t):return sh.union_all(sh.polygons(xz(t)))

# Registered frame also used by scripts/field/signs.json and survey.mjs.
school=readjson(Path('scripts/wildwood/walk-west.json'))
signs=readjson(Path('scripts/field/signs.json'))
x,z,a=school['axes']['origin']
rot=np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])
def world(uv):return np.array(uv)@rot+[x,z]
west=next(c for c in school['context']if c['id']==7437)
westPath=sh.Polygon(world(west['ring']))
eastPath=sh.Polygon(world(school['ring']))
rails=sorted([world(q['line']) for q in school['crossingRails']],key=lambda r:r[0,1])
for l in rails:
 assert sh.Point(l[-1]).distance(westPath)<.001 and sh.Point(l[0]).distance(eastPath)<.001
# Design dimensions from MassDOT 606229 sheets 9, 12, 16 and 18.
ft=.3048
bar,rail,width,pitch,length=2*ft,ft,8*ft,4*ft,28*ft
C=1/np.hypot(1,.073)
T=np.array([C,.073*C])
N=np.array([-T[1],T[0]])
peaks=np.array([-4.03,-2.71,-1.60,-.31,1.04,2.13,3.33])
offset=float(np.median(peaks-pitch*np.arange(-3,4)))
center=np.array(signs['plan']['reference'])+offset*T
def pos(u,v=0):return center+u*T+v*N
def shape(start,end,low,high):
 return sh.Polygon([pos(start,low),pos(end,low),pos(end,high),pos(start,high)])
def bounds(g):
 r=sh.get_coordinates(g)-center
 return np.round([min(r@T),max(r@T),min(r@N),max(r@N)],5).tolist()
codes={'156536-193863':'66927aa37ace7b33dbfd31cca2785859daba0a2f6a5fc32a4e60a5545e66d9a4',
       '156537-193863':'e68a547a6e4dfe637352fe697d3d63084bf0225414814c23a85ddb226473c162'}
if opt.survey:
 assert sha(Path('.cache/farmroad/plans.pdf').read_bytes())==signs['plan']['sha256']
 for name,digest in codes.items():assert sha(Path('.cache/road-survey',name+'.jpg').read_bytes())==digest
 raw=subprocess.check_output(['node','scripts/field/survey.mjs','--probe']).decode()
 observed,end=json.JSONDecoder().raw_decode(raw)
 # Isolated rail pairs bracket the seven transverse maxima. Peaks on the
 # outer bright rectangles have no two matching rails, so are not paint.
 pairs=[]
 for row in raw[end:].strip().splitlines():
  h,s=row.split(' ',1)
  r=json.loads(s)
  if len(r)==2 and r[0][0]<0<r[1][0]:pairs.append([float(h),r[0][0],r[1][0]])
 data=np.array(pairs)
 assert len(pairs)==17 and abs(np.median(data[:,1:].mean(axis=1))-.07)<.001
 assert abs(np.median(data[:,2]-data[:,1])-1.98)<.001
 measured=[h for h,*_ in observed if data[:,0].min()<h<data[:,0].max()]
 assert measured==peaks.tolist()
assert abs(offset+.31)<.00001
residual=peaks-(offset+pitch*np.arange(-3,4))
assert np.max(np.abs(residual))<.132
half=width/2
outside=length/2
pieces=[shape(-outside,outside,-half,-half+rail),shape(-outside,outside,half-rail,half)]
pieces.extend(shape(j*pitch-bar/2,j*pitch+bar/2,-half+rail,half-rail)for j in range(-3,4))
target=sh.union_all(pieces)
assert target.geom_type=='Polygon' and len(target.interiors)==6
assert abs(sum(g.area for g in pieces)-target.area)<1e-9
tips=school['apron']['tipsXZ']
ends=[pos(-outside),pos(outside)]
def endplate(d):
 return np.array([pos(d,-half),pos(d,half)])
proposal=dict(frame='World metres east, south. Local axis along the crossing toward the school, transverse positive toward the south.',
 centerXZ=points(center),tangent=T.round(10).tolist(),normal=N.round(10).tolist(),
 widthM=m(width),lengthM=m(length),outerEdgesXZ=[points(endplate(t))for t in (-outside,outside)],
 railWidthM=rail,barWidthM=bar,pitchM=pitch,
 barCentersXZ=[points(pos(k*pitch))for k in range(-3,4)],
 paintAreaM2=m(target.area),railsThenBarsXZ=[points(sh.get_coordinates(g)[:-1])for g in pieces],
 joins=dict(westSidewalk=7437,eastSidewalk=7330,
      historicalRails=[dict(id=rec['id'],lineXZ=points(world(rec['line'])))for rec in school['crossingRails']],
      retainedEastTipXZ=tips,terminalToHistoricalWestM=m(sh.Point(ends[0]).distance(westPath)),
      terminalToHistoricalEastM=m(sh.Point(ends[1]).distance(eastPath)),
      note='The old rails meet 7437 and 7330 at their ends. Their span predates the crossing redesign. Retain the eastern service path, outside the unverified approach.'),
 measurement=dict(image='https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery',
      reference='scripts/field/survey.mjs --probe',tilesSHA256=codes,
      probeOriginXZ=[41.35,307.55],axisSlope=.073,sevenPeakOffsetsM=peaks.tolist(),
      transverseProbeCount=17,medianRailSeparationM=1.98,medianTransverseCenterM=.07,
      referenceCenterXZ=signs['plan']['reference'],peakResidualsM=points(residual),
      caution='The 2025 raster supports seven bars, a rail pair and two lighter end pads. End pads are distinct from the seven bars. Width and pitch use the 2011 drawings. Local absolute position is approximate.'),
 drawing=dict(source=signs['plan']['source'],sha256=signs['plan']['sha256'],
      sheets='9 grading, 12 seven bars at Wildwood, 16 paint and speed table detail, 18 ramp rows 7 and 8.',
      station='Wildwood Driveway 33+64',westRamp8=dict(offsetFt=15,openingFt=7,transitionFt=6.9),
      eastRamp7=dict(offsetFt=13,openingFt=7.1,transitionFt=6.5),proposedRiseM=.0762,
      limits='Plan only. Do not infer actual signed grades, current condition, tactile details or legal compliance. A raised table would need independent draping of all terrain and contacts.'),
 historical=school['source'],uncertainty='Local positions uncertain at roughly 0.5 to 1 metre. Decimal precision supports geometric joins. Roadway lighting, game lifts and contact geometry are not survey evidence.')
if opt.target:
 print(json.dumps(proposal,indent=2,allow_nan=False))
 raise SystemExit
tile=assets/'StreamingAssets/Amherst'
key='0,2'
o,n,length=readjson(tile/'index.bin')[key]
chunk=readchunk(tile/'world.bin',o,n)
_,_,body=unpack(chunk)
mesh,mat=np.frombuffer(body,'<f').reshape(2,-1,3,3).astype(float)
mids=mat[:,0,0]
at,n=next((i,k)for x,z,i,k in readjson(assets/'Resources/RoadRules.json')['index'] if x==0 and z==2)
raw=readchunk(tile/'paint.bin',at,n)
kind,maps=triples(raw,(0,2))
H=Heights(assets)
H.x0,H.z0=15,279
H.cache=np.array([[H.vertex((10800+15)//3+i,(9300+279)//3+j)for i in range(33)]for j in range(29)])
def xyz(p,lift):
 x,z=np.asarray(p).T
 return np.asarray([x,H.height(x,z)+lift,z]).T
# The corrected warning chevron now points toward the rails. Its tip
# falls inside the original loose crop but outside the crossing outline.
focus=shape(-outside-.01,outside+.01,-half-.01,half+.01) if opt.fitted else sh.box(34,306,49,310)
need=sh.intersects(sh.polygons(maps),focus)
assert np.all(kind[need]==0)
rung=np.where(need)[0]
paint=xyz(maps[need].reshape(-1,2),.012).reshape(-1,3,3)
walk=mesh[mids==-28]
terrain=sh.union_all(sh.polygons(walk[:,:,[0,2]]))
mark=sh.union_all(sh.polygons(paint[:,:,[0,2]]))
def projection(name):
 row=next(t.split(',')[1:]for t in Path('scripts/field/field.csv').read_text().splitlines() if t.split(',')[0]==name)
 x,z,X,Z,h,fov,t=map(float,row)
 camera=xyz([x,z],h)
 forward=xyz([X,Z],t)-camera
 forward/=np.linalg.norm(forward)
 right=np.cross(forward,[0,1,0])
 right/=np.linalg.norm(right)
 up=np.cross(right,forward)
 R=np.array([right,-up,forward]).T
 k=540/np.tan(np.deg2rad(fov/2))
 def projected(xyz):
  q=(xyz-camera)@R
  return q[...,:2]*k/q[...,2:]+[960,540]
 return projected,lambda p:(p-camera)@forward
P,depth=projection('field-reverse')
# All measurements refer to cell (0,2), zero-based triangles. The walk
# skirt is an RGB mesh, so area tests alone do not catch its occlusion.
# Test pixel centres, perspective corrected against the packed paint.
floorMask=np.isin(mids,[-6,-17,-18,-19,-28,-30,-32])
floor=region(mesh[floorMask])
probe=sh.box(32,304.5,50,311)
near=np.where(sh.intersects(sh.polygons(xz(mesh)),probe))[0]
def project(depth,tri):
 pixels=P(tri)
 # Use each triangle's unprojected depth for perspective interpolation.
 pts=np.c_[pixels,np.ones(3)]
 return np.linalg.solve(pts,1/depth(tri))
def occlusion(window=(959,528,1027,537)):
 roi=sh.box(*window)
 ids=np.r_[near,len(mesh)+rung]
 allFaces=np.concatenate([mesh[near],paint])
 squares=sh.polygons(P(allFaces))
 x0,y0,x1,y1=window
 sample=np.stack(np.meshgrid(np.arange(x0+.5,x1),np.arange(y0+.5,y1)),axis=-1).reshape(-1,2)
 front=np.zeros(len(sample))
 back=np.zeros(len(sample))
 winner=np.full(len(sample),-1)
 for i in np.where(sh.intersects(squares,roi))[0]:
  if squares[i].area<1e-7:continue
  choose=sh.contains_xy(squares[i],*sample.T)
  if not choose.any():continue
  vals=np.c_[sample,np.ones(len(sample))]@project(depth,allFaces[i])
  if ids[i]>=len(mesh):back[choose]=np.maximum(back[choose],vals[choose])
  else:
   closer=choose&(vals>front)
   front[closer]=vals[closer]
   winner[closer]=ids[i]
 hits,cnt=np.unique(winner[(back>0)&(front>back)],return_counts=True)
 return dict(view='field-reverse',windowXY=list(window),paintPixelCenters=int(np.sum(back>0)),
      occludedCenters=int(sum(cnt)),byTriangle={str(i):int(n)for i,n in zip(hits,cnt)},
      limits='Unjittered 1920 x 1080 projection. Ignores lighting, antialiasing and shader coverage.')
def barIntervals(g,z=0):
 line=sh.LineString([pos(-9,z),pos(9,z)])
 a=sh.get_parts(g.intersection(line))
 return sorted([bounds(p)[:2]for p in a if p.length>.02])
def clearance(piece,s):
 # Closest walking-surface edge from both ends, across 1.8 m clear width.
 result=[]
 for v in np.linspace(-.90,.90,37):
  line=sh.LineString([pos(0,v),pos(8.5*s,v)])
  h=line.intersection(piece)
  if not h.is_empty:result.append(min((sh.get_coordinates(h)-center)@T*s)-outside)
 return dict(hits=len(result),samples=37,nearestM=m(min(result)) if result else None,
             furthestM=m(max(result)) if result else None)
def grade(group):
 return [m(H.height(*p))for p in group]
def walkChecks(surface):
 edge=[clearance(surface,side)for side in (-1,1)]
 return dict(westFromTarget=edge[0],eastFromTarget=edge[1],
      paintAreaOverWalkM2=m(mark.intersection(surface).area),targetAreaOverWalkM2=m(target.intersection(surface).area))
def checkFit(brush,surface):
 intervals=barIntervals(brush)
 assert len(intervals)==7,intervals
 for v in np.linspace(-.85,.85,15):
  assert np.max(np.abs(np.array(barIntervals(brush,v))-barIntervals(target,v)))<.006
 assert brush.symmetric_difference(target).area<.075,brush.symmetric_difference(target).area
 assert surface.intersection(brush).area<1e-5
 for side in (-1,1):
  stats=clearance(surface,side)
  assert stats['hits']==37 and -.003<=stats['nearestM']<=stats['furthestM']<=.12,(side,stats)
# Numerical test of pass/fail thresholds only, separate from the release.
ideal=sh.union_all([shape(-7.5,-outside-.075,-1.05,1.05),shape(outside+.075,7.5,-1.05,1.05)])
checkFit(target,ideal)
for mistake in [ideal.union(shape(-5,-3.63,-1.,1.)),shape(-7.5,-outside-.25,-1.,1.)]:
 try:checkFit(target,mistake)
 except AssertionError:pass
 else:raise AssertionError('failed to reject overlap or separated end')
occluded=occlusion()
affected=rung[sh.area(sh.intersection(sh.polygons(xz(paint)),floor))>1e-7]
hits=np.where((sh.area(sh.intersection(sh.polygons(xz(mesh)),mark))>1e-7)&floorMask)[0]
tag=sha(raw)
record=dict(version='refit' if opt.fitted else 'original',cell=key,packedCellSHA256=sha(chunk),paintCellSHA256=tag,
    target=proposal['outerEdgesXZ'],nativeYAtTargetEnds=grade(ends),
    nativeYApproxAtSevenBars=grade([pos(k*pitch) for k in range(-3,4)]),
    currentPaint=dict(boundsXZ=points(mark.bounds),ladderBarIntervalsM=barIntervals(mark),
       localBoundsAlongAcrossM=bounds(mark),areaM2=m(mark.area),overdrawM2=m(sh.area(sh.polygons(xz(paint))).sum()-mark.area),
       targetDifferenceM2=m(mark.symmetric_difference(target).area),paintTriangles=len(rung),
       assemblyRecordByteRange=[int(at+rung.min()*13),int(at+(rung.max()+1)*13)],
       paintRowsBelowWalk=affected.tolist(),walkingFaceIDs=hits.tolist(),
       walkingMaterialSlots=sorted(set(mids[hits].tolist()))),
    edgeAudit=walkChecks(floor),reverseProjection=occluded,
    references=['scripts/roads.mjs schoolLadder','scripts/schoolpath-plan.mjs driveway final stations',
        'scripts/schoolpath.mjs ribbon, west material -28 and RGB 514d48 skirts',
        'scripts/wildwood/connector.mjs east landing','Unity/Assets/Amherst/RoadFurniture.cs DecodePaint white lift .012 m',
        'Unity/Assets/Amherst/PineCheck.cs FrontView','scripts/field/field.csv'])
if opt.fitted:
 checkFit(mark,floor)
 assert record['currentPaint']['overdrawM2']<.002
 assert occluded['occludedCenters']==0
 # Reprojection follows the western bar after a joint refit. Passing the
 # original screen crop alone would be vacuous if all paint moved away.
 first=P(xyz(np.asarray(proposal['railsThenBarsXZ'][2]),.012))
 box=np.r_[np.floor(first.min(axis=0))-1,np.ceil(first.max(axis=0))+1].astype(int)
 data=occlusion(box.tolist())
 assert data['paintPixelCenters']>100 and data['occludedCenters']==0,data
 record['firstBarProjection']=data
else:
 assert len(barIntervals(mark))==11
 assert tag=='dc9360c6c085559823c81707b09ec375c4c2a14b1582b7e70dea3a6ddb5b8453'
 assert abs(mark.intersection(floor).area-.61524094)<.00005
 assert occluded['occludedCenters']>40
 assert {106,116,118}.issubset(map(int,occluded['byTriangle']))
 record['occludingEdge']=dict(material=-28,top=106,skirt=[115,116,117,118],
      edgeWorldXYZ=points(mesh[106,[0,2]]),edgeScreenXY=points(P(mesh[106,[0,2]])))
print(json.dumps(record,indent=2,allow_nan=False))
