"""Validate only the Wildwood loop geometry serialized in Places.bytes.
--isolated reads the live marking module in memory. --trial reads raw XYZ triangles.
"""
import argparse,hashlib,json,subprocess,sys
from shapely.ops import nearest_points
from pathlib import Path
import shapely as sh
import numpy as np
sys.path.insert(0,str(Path('scripts/park').resolve()))
from grade import Heights

if not __debug__:raise RuntimeError('Enable assertions')
cli=argparse.ArgumentParser(description=__doc__)
mode=cli.add_mutually_exclusive_group()
mode.add_argument('--isolated',action='store_true',help='Read the paint module directly, without baking a campus.')
mode.add_argument('--trial',type=Path,help='Instead test a raw Float32 XYZ marking mesh.')
cli.add_argument('--road-assets',type=Path,help='Also check staged RoadRules.json and paint.bin, only with --isolated or --trial.')
args=cli.parse_args()
trial=args.isolated or args.trial is not None
if args.road_assets and not trial:cli.error('A packed check always uses the actual road asset pair.')
assets=Path('Unity/Assets')
p=json.loads(Path('src/wildwood-parking.json').read_bytes())
x,z,a=p['axes']['origin'];du,dv=p['registration']['offsetUV']
R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
def local(points):return (points-[x,z])@R
def moved(points):return np.asarray(points)+[du,dv]
median=sh.Polygon(moved(p['median']['ring']))
walk=sh.Polygon(moved(p['link']['ring']))
rails={r['id']:moved(r['line']) for r in p['parking']+p['crosswalk']}

n=1654
stamp='f051464f7a32f22d1c04fea2e56edfb79fac64a53036d8460d1c72214bb6ab43'
def matches(pts):
    return hashlib.sha256(pts[:,:,[0,2]].tobytes()).hexdigest()==stamp

if args.trial:
    points=np.fromfile(args.trial,dtype='<f4').reshape(n,3,3)
else:
    if args.isolated:
        script="""
        import {paint} from './scripts/wildwood/paint.mjs'
        import {schoolFrame} from './scripts/school-sites.mjs'
        import {Model} from './src/models.js'
        const mesh=new Model()
        paint(mesh,schoolFrame('wild'))
        for(const a of [mesh.pos,mesh.col])process.stdout.write(Buffer.from(Float32Array.from(a).buffer))
        """
        raw=subprocess.check_output(['node','--input-type=module','-e',script])
        pos,col=np.frombuffer(raw,'<f4').reshape(2,n,3,3)
    else:
        raw=(assets/'Resources/Places.bytes').read_bytes()
        size=int.from_bytes(raw[:4],'little')
        pos,col=np.frombuffer(raw,'<f4',count=size//4,offset=4).reshape(2,-1,3,3)
    hit=np.flatnonzero(np.linalg.norm(pos[:,0,[0,2]]-[98.06666,248.5746],axis=1)<.00004)
    starts=[j for j in hit if matches(pos[j:j+n])]
    assert len(starts)==1,('expected a single reviewed paint mesh',starts)
    begin=starts[0]
    points=pos[begin:begin+n]
    colors=col[begin:begin+n]
    assert np.array_equal(colors[:,1],colors[:,0]) and np.array_equal(colors[:,0],colors[:,2])
    palette=np.unique(colors[:,0],axis=0)
    assert palette.shape==(2,3) and np.allclose(palette,[[.54572,.53328,.47353],[.72305,.70110,.61721]],atol=.002)

road_assets=args.road_assets if trial else assets
if road_assets:
    # Generic crossing paint used to double up the two authored diagonals.
    # The pre-change world had 42 extra triangles and eight transverse bars.
    index=json.loads((road_assets/'Resources/RoadRules.json').read_bytes())['index']
    stripes=(road_assets/'StreamingAssets/Amherst/paint.bin').read_bytes()
    zone=sh.box(-84,-56,23,-8.5)
    for i,j,at,size in index:
        if i not in (0,1) or j not in (1,2):continue
        rows=np.frombuffer(stripes[at:at+size],dtype=[('kind','u1'),('xyz','<u2',(3,2))])
        geo=sh.polygons(local(rows['xyz']/400-4+[i*144,j*144]))
        count=int(sh.intersects(geo,zone).sum())
        assert not count,('generic road paint overlaps the campus loop',i,j,count)

v=points.astype(float)
assert np.isfinite(v).all()
assert np.all(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])[:,1]>0)
polygons=sh.polygons(local(v[:,:,[0,2]]))
shape=sh.union_all(polygons)
assert shape.is_valid and abs(shape.area-78.140069)<.00005
assert abs(sh.area(polygons).sum()-shape.area)<1e-8,'duplicate paint'
assert shape.distance(walk)>.09 and shape.distance(median-walk)>.18
crossings=[sh.LineString((rails[19602]+rails[19854][::-1])*.5),sh.LineString([[-43.27,-28.55],[-43.27,-9.65]])]
counts=[len(sh.get_parts(q.intersection(shape)))for q in crossings]
assert counts==[10,9]
for k,area in [(21122,2.0918),(21121,2.05768),(19637,1.53673)]:
    assert abs(sh.Polygon(rails[k]).intersection(shape).area-area)<.001
for key in [*range(19603,19635),*range(19639,19654),19658,19855]:
    a,b=rails[key];line=sh.LineString([a*.86+b*.14,b*.86+a*.14])
    assert shape.covers(line.buffer(.053)),key
# Measure perpendicular strip thickness in the actual projected polygons.
# Distinct width from the longer oblique cut made by a centerline probe.
def probe(center,radius):
    xy=np.array([center.x,center.y])
    near=sh.get_coordinates(nearest_points(center,shape.boundary)[1])[0]-xy
    normal=near/np.linalg.norm(near)
    test=sh.LineString([xy-radius*normal,xy+radius*normal])
    e,s=normal@R.T
    return test.intersection(shape).length, float(np.degrees(np.arctan2(s,e))%180)

bars=[probe(piece.centroid,.35)for axis in crossings for piece in sh.get_parts(axis.intersection(shape))]
assert max(abs(width-.279)for width,_ in bars)<.00004
assert all(4<angle<30 for _,angle in bars)
parking=[]
for key in [*range(19589,19601),*range(19603,19635),*range(19639,19654),19658,19855]:
    line=sh.LineString(rails[key])
    paint=line.intersection(shape)
    assert paint.length>1.74,key
    width,bearing=probe(paint.centroid,.12)
    u,w=(rails[key][1]-rails[key][0])@R.T
    sourceBearing=np.degrees(np.arctan2(u,-w))%180
    assert abs(bearing-sourceBearing)<.1 and abs(width-.107)<.00004,key
    parking.append(width)
assert len(parking)==61 and matches(points)
# Probe both sides of all three approaches away from the crossbar joins.
edge_checks=[]
for key in (19602,19854,19635,26148,26149,26151):
    for A,B in zip(rails[key],rails[key][1:]):
        vector=B-A
        normal=vector[[1,0]]*[-1,1]/np.linalg.norm(vector)
        e,s=vector@R.T
        target=np.degrees(np.arctan2(e,-s))%180
        checks=[]
        for t in np.linspace(.13,.87,29):
            point=A+t*vector
            cut=shape.intersection(sh.LineString([point-normal*.125,point+normal*.125]))
            if cut.length>.149 or len(sh.get_parts(cut))!=1:continue
            width,bearing=probe(cut.centroid,.115)
            if abs(width-.147)<.00004 and abs(bearing-target)<.03:checks.append(width)
        assert len(checks)>=18,('fitted rail width or bearing',key)
        edge_checks.extend(checks)
assert np.max(local(v[:,:,[0,2]])[:,:,1])< -9.63
terrain=Heights(assets)
terrain.x0=39;terrain.z0=165
terrain.cache=np.array([[terrain.vertex((10800+terrain.x0)//3+i,(9300+terrain.z0)//3+j) for i in range(56)]for j in range(48)])
samples=np.column_stack([v.reshape(-1,3).T,v.mean(axis=1).T,((v+np.roll(v,1,axis=1))/2).reshape(-1,3).T])
X,Y,Z=samples
drift=float(np.max(np.abs(Y-terrain.height(X,Z)-.023)))
assert drift<.00004,drift
print(json.dumps(dict(trial=trial,roadPairChecked=bool(road_assets),triangles=n,area=shape.area,
        railProbes=len(edge_checks),bars=counts,barBearingRangeDeg=[round(f(q[1]for q in bars),2)for f in (min,max)],
        barsWidthM=[round(f(q[0]for q in bars),6)for f in (min,max)],
        dividerWidthsM=[round(f(parking),6)for f in (min,max)],walkM=shape.distance(walk),
        turfM=shape.distance(median-walk),drapeSamples=len(X),maxDrapeErrorM=drift)))
