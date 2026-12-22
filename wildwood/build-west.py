"""Run from the project root with .cache/alignment/tools/bin/python -IB.
No writes. JSON on stdout. --check FILE compares the existing packet.
--laser remeasures the shrub observations using the project LAS archive.
"""
import argparse, hashlib, json, os, subprocess, sys, warnings
from pathlib import Path
import numpy as np
import shapely as sh
from shapely.affinity import translate
sys.path.insert(0,'scripts')
from amherst_2009 import read  # verifies the source LPK by SHA-256
args=argparse.ArgumentParser(description=__doc__)
args.add_argument('--check',type=Path)
args.add_argument('--laser',action='store_true')
opt=args.parse_args()
if not __debug__: raise RuntimeError('Keep assertions enabled')
def load(p):return json.loads(Path(p).read_bytes())
def coords(g):return sh.get_coordinates(g).round(5).tolist()
def ring(g):
    assert g.geom_type=='Polygon' and g.is_valid and not g.interiors
    return coords(g)[:-1]
def m(d):return round(float(d),5)

folder=Path('scripts/wildwood')
pad,receipt=load(folder/'pad.json'),load(folder/'receipt.json')
site=load('src/wildwood-parking.json')
school=load('src/wildwood.json')
X,Z,A=site['axes']['origin']
R=np.array([[np.cos(A),-np.sin(A)],[np.sin(A),np.cos(A)]])
def uv(points):return (np.asarray(points)-[X,Z])@R
def xz(points):return np.asarray(points)@R.T+[X,Z]
offset=site['registration']['offsetUV']
assert [X,Z,A]==school['origin']==pad['axes']['origin']
assert site['sources']['town']==receipt['controls']['town']
assert offset==receipt['fit']['offset2009to2025']==[.7124,-.5714]
assert hashlib.sha256((folder/'pad.json').read_bytes()).hexdigest()==receipt['fit']['sha256']

# Keep just the local joins, the western crossing and the two leg endings.
wanted={'SWALK':[7330,7397,7437], 'SWALK_CL':[11021,12908,12910,13394,16996,16997,16998],
        'PARKING':[990,999], 'ROAD':[5], 'STRUCTURES':[10646], 'PAVE_MARK':[19584,19585]}
def select(layer):
    out={}
    with warnings.catch_warnings():
        warnings.filterwarnings('ignore',message=r'organizePolygons\(\) received a polygon with more than 100 parts.*')
        for i,t,g in read(layer,(19,462,250,186)):
            if i not in wanted[layer]:continue
            q=translate(sh.transform(g,uv),*offset)
            if q.geom_type.startswith('Multi') and len(q.geoms)==1:q=q.geoms[0]
            out[i]=(t,q)
    assert set(out)==set(wanted[layer])
    return out
rows={k:select(k) for k in wanted}
source=rows['SWALK'][7330][1]
vmax=max(v for u,v in sh.get_coordinates(source) if -89.2<u<-89.075 and 14.85<v<14.92)
clip=[-180,-34,-50,vmax]
area=source.intersection(sh.box(*clip))
q=ring(area)
assert len(q)==194 and abs(area.area-184.5247394)<.00001
# Stable zero-based station order is a dependency of the mesh and tests.
assert q[49]==[-68.92171,14.7977] and q[139]==[-117.34036,-23.44011], (q[49],q[139])
schoolRing=sh.Polygon(school['outline'])
assert area.intersection(schoolRing).area<.0001 and area.intersection(sh.Polygon(pad['ring'])).area<.00001
def local(layer,i,window):
    kind,g=rows[layer][i]
    return dict(layer=layer,id=i,type=kind,clipUV=window,ring=ring(g.intersection(sh.box(*window))))
ctx=[local('PARKING',990,clip),local('SWALK',7397,clip),local('ROAD',5,[-125,-32,-81,-4]),
     local('SWALK',7437,[-133,-36,-124,-27]),local('PARKING',999,[-98,-24,-62,3]),
     local('STRUCTURES',10646,[-92,-5,-64,17])]
# Tree points, crossings elsewhere in the lot, and back playground excluded.
rails=[dict(id=i,type=t,line=coords(g))for i,(t,g)in sorted(rows['PAVE_MARK'].items())]
for rec,idx in zip(rails,[139,126]):
    if idx==126: rec["line"].reverse()
    assert sh.Point(rec['line'][0]).distance(sh.Point(q[idx]))<.00011
    assert sh.Point(rec['line'][-1]).distance(sh.Polygon(ctx[3]['ring']))<.0001
assert sh.LineString(q[126:140]).hausdorff_distance(sh.LineString(q[126:140]).intersection(sh.Polygon(ctx[2]['ring']).buffer(.00002)))<.0001
def control(i):
    kind,g=rows['SWALK_CL'][i]
    # A three-metre sample of the 7397 companion segment is sufficient.
    window=sh.box(-120,-26,-64,vmax)
    return dict(id=i,type=kind,line=coords(g.intersection(window)))
routes=[control(i) for i in wanted['SWALK_CL']]
schoolEnd=sh.LineString(q[49:51])
assert schoolEnd.distance(sh.Point(routes[0]['line'][-1]))<.0001
surveyBuilding=rows['STRUCTURES'][10646][1].boundary
assert max(sh.Point(q[i]).distance(surveyBuilding) for i in [49,50])<.0001
assert max(sh.Point(q[i]).distance(rows['SWALK'][7397][1]) for i in [53,54])<.0001
assert sh.Point(q[192]).distance(rows['PARKING'][990][1])<.0001
out=dict(source=site['sources']['town'],axes=site['axes'],registered=True,offsetAlreadyApplied=offset,
   clipUV=clip,id=7330,type=rows['SWALK'][7330][0],ring=q,context=ctx,
   areaM2=round(area.area,7),roundedAreaM2=round(sh.Polygon(q).area,7),
   note='TOA09 SWALK 7330, west service crossing to bike pad, 7397 and west classroom. The western service branch continues to the rear past the deliberate V cut. Context is for registration only. Local UV metres, already shifted once. Physical accuracy is lower than coordinate precision.',
   centerlines=routes,crossingRails=rails)
out['joins']=dict(
   index='Zero based, inclusive ranges in the unclosed source ring.',
   crossing=dict(edge=[126,139],rail19585=126,rail19584=139,axis=16996,road=5,opposite=7437,
       note='These are historical survey rails. Existing paint differs. Keep the present crossing independent. The walk terminates at ROAD 5.'),
   classroom=dict(edge=[49,50],axis=11021,structure=10646,widthM=m(schoolEnd.length),
       surveyEndUV=routes[0]['line'][-1],gameWallGapM=[m(sh.Point(q[i]).distance(schoolRing))for i in (49,50)],
       note='Both end vertices meet the survey wall. The modeled blank brick return is slightly farther south. No door or threshold inferred.'),
   service=dict(edge=[192,193],axis=12910,lot=990,widthM=m(sh.LineString(q[192:194]).length),
       note='Artificial end aligned with service wing. Continue the existing path on the far side.'),
   bikePad=dict(edge=[28,44],seamUV=pad['ring'][3:]+[pad['ring'][0]],source='scripts/wildwood/pad.json'),
   schoolWalk=dict(edge=[53,54],axis=13394,swalk=7397,gameJoinUV=[[-66.62,-6.18],[-66.62,-9.3]],
       note='Retain the existing concrete and reconcile its endpoint separately. Actual 7397 has a slightly different alignment.'))

# Separate proposed apron from source geometry. The existing ladder sits on the
# road and the registered mouth reaches the exact road edge, leaving a setback.
assets=Path('Unity/Assets')
idx=load(assets/'Resources/RoadRules.json')['index']
(at,n),=[(at,n) for i,j,at,n in idx if (i,j)==(0,2)]
with (assets/'StreamingAssets/Amherst/paint.bin').open('rb') as f:
    f.seek(at)
    paint=np.frombuffer(f.read(n),dtype=[('kind','u1'),('xyz','<u2',(3,2))])
stripes=sh.polygons(paint['xyz']/400-4+[0,288])
near=sh.intersects(stripes,sh.box(34,306,49,310))
assert np.all(paint['kind'][near]==0)
ladder=sh.union_all(stripes[near])
tips=[[47.95,306.955],[48.30,309.19]]
apron=sh.Polygon([*xz(q[126:140]),*reversed(tips)])
assert apron.is_valid and apron.distance(ladder)>.07
assert apron.difference(sh.transform(sh.Polygon(ctx[2]['ring']),xz)).area<.0001
out['apron']=dict(interpretation='Short transition in the road reserve. The registered arc is unchanged. Both tip points follow the ends of the game crossing and are not TOA09 observations.',
   mouthIndices=[126,139],tipsXZ=tips,tipsUV=uv(tips).round(9).tolist(),areaM2=m(apron.area),
   existingLadderBoundsXZ=list(ladder.bounds),ladderDistanceBeforeM=m(ladder.distance(sh.transform(area,xz))),
   ladderDistanceAfterM=m(ladder.distance(apron)),gameMarkingLiftM=.012,
   source='RoadRules.json cell 0,2 white records in paint.bin and RoadFurniture.cs DecodePaint')
# Recover known plan anchor independently of the nearby classroom foliage.
plan=receipt['controls']['plan']
assert np.allclose(np.array(plan['rawBush'])+receipt['fit']['offset2011to2025'],pad['bush']['center'])
# [window, hits, mean U, mean V, median height above local fitted ground].
# Low returns are consistent with the hedge in the 2024 reference and dark
# green clusters in the 2025 aerial. They cannot identify species or pruning.
clusters=[
    ([-91,-5.5,-86,-3.2],17,-88.56794,-4.47990,.93627),
    ([-72,-5.9,-68,-2.3],22,-70.62649,-3.56992,.93470),
    ([-67,-5.9,-63,-2.3],20,-66.04571,-4.37325,1.05855)]
names=['pad west','classroom west','classroom east']
out['shrubs']=[]
for i,(bounds,count,u,v,h) in enumerate(clusters):
    anchor=pad['bush']['center'] if i==0 else [u,v]
    out['shrubs'].append(dict(location=names[i],uv=anchor,samples=count,windowUV=bounds,
        meanReturnUV=[u,v],medianHeightM=h,distanceTo7330M=m(sh.Point(anchor).distance(area)),
        basis='retained bush in sheet 6' if i==0 else 'inferred low vegetation cluster, no recorded stem'))
out['confidence']=dict(sources='scripts/wildwood/receipt.json controls and fit, scripts/wildwood/SOURCES.md bicycle parking',
    plan=plan['url'],photo=receipt['controls']['photo']['url'],ortho=site['sources']['imageQA']['url'],
    lidar=receipt['controls']['lidar']['project'],sampleBandAboveLocalPlaneM=[.5,1.4],
    caution='Local alignment of historical layers may differ by 0.5 to 1 m. Assumed shrub identity, shape and current condition. The proposed ramp, finish and lifts are inferred. No additional entrances or regulatory signage inferred.')
if opt.laser:
    # Use the existing compressed LAS files in a second local interpreter.
    # No network calls, temporary files, full cloud serialization or writes.
    measure="""
from pathlib import Path
import sys, json, hashlib, io
import numpy as np, pyproj, laspy
data=json.load(sys.stdin)
ep=Path('.cache/roof-scan')/data['project']/'ept-data'
inv=pyproj.Transformer.from_crs(3857,4326,always_xy=True)
rows=[]
for name,n,sha,hits in data['blocks']:
    blob=(ep/name).read_bytes()
    assert hashlib.sha256(blob).hexdigest()==sha
    d=laspy.read(io.BytesIO(blob),laz_backend=laspy.LazBackend.Lazrs)
    assert len(d.points)==n
    lon,lat=inv.transform(np.asarray(d.x),np.asarray(d.y))
    x,z=(lon+72.515)*82350,(42.39-lat)*111090
    use=(x>=31)&(x<=148)&(z>=255)&(z<=365)&(d.withheld==0)
    assert use.sum()==hits
    rows.append(np.column_stack([x[use],z[use],np.asarray(d.z)[use],np.asarray(d.classification)[use]]))
sys.stdout.buffer.write(np.concatenate(rows).astype('<f8').tobytes())
"""
    data=receipt['controls']['lidar']
    cloud=subprocess.check_output(['.cache/roof-scan/venv/bin/python','-IB','-c',measure],
                                    input=json.dumps(data).encode())
    records=np.frombuffer(cloud,'<f8').reshape(-1,4)
    assert len(records)==data['points']
    U,V=uv(records[:,:2]).T
    H=records[:,2]
    ground=(U>-99)&(U<-66)&(V>-12)&(V<17)&(records[:,3]==2)
    G=np.column_stack([U,V,np.ones(len(U))])
    for _ in range(4):
        P=np.linalg.lstsq(G[ground],H[ground],rcond=None)[0]
        ground &= abs(H-G@P)<.25
    W=H-G@P
    for box,count,u,v,h in clusters:
        a,b,c,d=box
        take=(a<U)&(U<c)&(b<V)&(V<d)&(W>.5)&(W<1.4)
        assert take.sum()==count
        assert [m(U[take].mean()),m(V[take].mean()),m(np.median(W[take]))]==[u,v,h]
# Recover final local game grade directly from the same interpolation used by
# the surface builder. No source elevation or existing site heights changed.
samples=q+[r['uv'] for r in out['shrubs']]+out['apron']['tipsUV']
cmd="""import {height} from './scripts/graded-height.mjs'
const points=JSON.parse(process.argv[1])
console.log(JSON.stringify(points.map(p=>height(...p))))"""
levels=np.array(json.loads(subprocess.check_output(['node','--input-type=module','-e',cmd,json.dumps(xz(samples).tolist())])))
assert np.isfinite(levels).all()
out['grade']=dict(source='scripts/graded-height.mjs height() in game metres without generated lifts',
    ringY=levels[:len(q)].round(5).tolist(),shrubY=levels[len(q):len(q)+3].round(5).tolist(),
    apronTipY=levels[-2:].round(5).tolist(),note='Use the native 3 m terrain triangle splits between vertices. Ground height is independent of pad, ramp and sidewalk lifts.')
if opt.check:
    assert out==load(opt.check),'Packet or underlying controls changed'
    print('SWALK 7330 verified:',len(q),'points,',m(area.area),'m²,',len(routes),'axes,',len(clusters),'shrubs'+(', LAS verified' if opt.laser else ''))
else:print(json.dumps(out,indent=1,ensure_ascii=False,allow_nan=False))
