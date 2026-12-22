"""From project root run .cache/alignment/tools/bin/python -B scripts/next-court/parking-check.py.
Reads the real near world.bin / far EastRoof.bytes. --stage tests the isolated
generator in memory before integration. Requires Shapely 2 and NumPy.
"""
from pathlib import Path
import json, struct, subprocess, sys, zlib
import numpy as np
import shapely as sh
sys.path.insert(0, 'scripts/park')
from grade import Heights

source=Path('scripts/next-court')
assets=Path('Unity/Assets')
data=assets/'StreamingAssets/Amherst'
stage='--stage' in sys.argv
def read(path): return json.loads(path.read_bytes())
lot=read(source/'lot-east.json')
walk=read(source/'east.json')
marks=read(source/'paint.json')
reference=sh.union_all(sh.polygons(lot['triangles']))
detached=[sh.Polygon(row['exterior'],row['holes']) for row in lot['detached']]
main=sh.Polygon(lot['exterior'],lot['holes'])
assert len(detached)==1 and reference.is_valid
assert reference.symmetric_difference(sh.MultiPolygon([main,*detached])).area<1e-7
assert abs(reference.area-lot['area'])<1e-7
foot=sh.Polygon(walk['exterior'],walk['holes'])
assert reference.intersection(foot).area<.00003
# Survey centerlines are estimates. Respect the 12 mm end stop, 71 mm
# lateral probe and 10 mm shortening steps of the current packing contract.
def stripe(points,trim):
    a,b=np.asarray(points,dtype=float)
    u=(b-a)/np.linalg.norm(b-a)
    v=np.array([-u[1],u[0]])
    def limit(origin,axis):
        if not trim:return origin
        for i in range(28):
            q=origin+axis*i/100
            sample=q-axis*.012+np.array([-.071,0,.071])[:,None]*v
            if sh.contains_xy(main,*sample.T).all():return q
        raise ValueError('no clear endpoint at '+str(origin))
    line=sh.LineString([limit(a,u),limit(b,-u)])
    return line.buffer(.05,cap_style='flat')

h=marks['hatch']
bars=[stripe(l,True) for l in marks['west']+marks['east']]
rails=[stripe(l,False) for l in zip(h,h[1:]+h[:1])]
slashes=[stripe(l,False) for l in marks['slashes']]
assert (len(marks['west']),len(marks['east']),len(rails),len(slashes))==(9,5,4,6)
guides=bars+rails+slashes
expected=sh.union_all(guides)
assert main.covers(expected)
assert len(sh.get_parts(expected))==15

def unpack(payload):
    assert len(payload)%72==0
    return np.frombuffer(payload,dtype='<f4').reshape(2,-1,3,3).astype('f8')

def packed(near):
    if stage:
        src="""import {Model} from './src/models.js'
import {parking} from './scripts/next-court/parking.mjs'
import {sharedEast} from './scripts/next-court/shared-east.mjs'
const m=new Model();sharedEast(m);parking(m.frame(),"""+json.dumps(near)+""")
process.stdout.write(Buffer.from(new Float32Array([...m.pos,...m.col]).buffer))"""
        return unpack(subprocess.check_output(['node','--input-type=module','-e',src]))
    if near:
        off,n,expected=read(data/'index.bin')['1,-4']
        with (data/'world.bin').open('rb')as f:
            f.seek(off)
            body=zlib.decompress(f.read(n))
        assert len(body)==expected
        return unpack(body[4+int.from_bytes(body[:4],'little')+288*288*4:])
    body=(assets/'Resources/EastRoof.bytes').read_bytes()
    count,x,z,u,v,n=struct.unpack_from('<iffiii',body)
    assert (count,u,v,n)==(1,1,-4,len(body)-24) and abs(x-152.4)<.001 and abs(z+461.4)<.001
    return unpack(body[24:])

# Extend the existing independent C# terrain decoder's cache across the lot.
terrain=Heights(assets)
terrain.x0,terrain.z0=141,-483
terrain.cache=np.array([[terrain.vertex(3647+i,2939+j) for i in range(19)] for j in range(20)])
def heights(pts,extra):
    x,y,z=np.moveaxis(pts,-1,0)
    rail=sh.LineString(walk['publicEdge'])
    ease=np.minimum.reduce([np.ones_like(x),(x-walk['zone'][0])/.8,
        (walk['zone'][3]-z)/.2,sh.distance(rail,sh.points(x,z))/.2])
    assert z.min()>-473.5
    lift=.003+.011*np.clip(ease,0,1)
    gap=y-terrain.height(x,z)
    err=np.abs(gap-lift-extra)
    assert np.max(err)<.00004, ('off grade',np.max(err))
    assert gap.min()>.00295+extra
    return [round(float(a),6)for a in (gap.min(),gap.max(),err.max())]

def union(pts):
    q=pts[:,:,[0,2]]
    faces=sh.polygons(q)
    geometry=sh.union_all(faces)
    area=sh.area(faces).sum()
    return geometry,float(area-geometry.area)

def quality(pts):
    normals=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
    assert (normals[:,1]>0).all(),'inverted or collapsed face'
    # A triangle may not bridge a terrain cell boundary or its diagonal.
    x,_,z=pts.transpose(2,0,1)
    for coord in (x,z,x+z):
        assert np.all(np.ceil((coord.min(1)+.00004)/3)*3>=coord.max(1)-.00004)
    return int(np.count_nonzero(np.linalg.norm(normals,axis=1)<1e-5))

def sample(mesh,xz,tolerance):
    # Search individual projected faces, then interpolate the visible plane.
    polys=sh.polygons(mesh[:,:,[0,2]])
    i,j=sh.STRtree(polys).query(sh.points(xz),predicate='dwithin',distance=tolerance)
    order=np.argsort(sh.distance(polys[j],sh.points(xz[i])))
    _,first=np.unique(i[order],return_index=True)
    k=order[first]
    assert len(k)==len(xz),'missing mesh support'
    j=j[k]
    p=mesh[j,0]
    u,v=mesh[j,1]-p,mesh[j,2]-p
    x,z=xz[:,0]-p[:,0],xz[:,1]-p[:,2]
    det=u[:,0]*v[:,2]-v[:,0]*u[:,2]
    return p[:,1]+((x*v[:,2]-z*v[:,0])*u[:,1]+(z*u[:,0]-x*u[:,2])*v[:,1])/det

# Include the short roadside clip whose endpoints were rounded separately.
seam=reference.boundary.intersection(foot.boundary.buffer(.00008))
assert seam.length>40
joints=sh.get_coordinates(sh.segmentize(seam,.03))

def check(near):
    p,c=packed(near)
    cx,_,cz=p.mean(1).T
    paving=(c[:,:,0]==-32).all(1)
    swatch=((np.array([194,190,177])/255+.055)/1.055)**2.4
    white=(np.abs(c-swatch)<.000001).all(axis=(1,2))
    at=sh.contains_xy(reference,cx,cz)
    assert not np.any(at&~(white|paving)),'unidentified faces over lot'
    ix=paving&at
    asphalt=p[ix]
    paint=p[white&at]
    assert len(asphalt) and len(paint)
    x,_,z=asphalt.transpose(2,0,1)
    assert np.max(abs(c[ix,:,1]-(.8*x+.6*z)/4.75))<.00002
    assert np.max(abs(c[ix,:,2]-(.8*z-.6*x)/4.75))<.00002
    small=[quality(pts) for pts in (asphalt,paint)]
    lift=[heights(asphalt,0),heights(paint,.007)]
    surface,extra=union(asphalt)
    lines,ink=union(paint)
    other,_=union(p[paving&~at])
    mismatch=surface.symmetric_difference(reference).area
    difference=lines.symmetric_difference(expected).area
    assert abs(extra)<1e-7 and mismatch<.002
    assert len(sh.get_parts(surface))==2 and sum(len(p.interiors)for p in sh.get_parts(surface))==0
    assert surface.hausdorff_distance(reference)<.00006
    shared=surface.intersection(other).area
    assert shared<.001,('public path overlap',shared)
    assert lines.difference(surface).area<1e-8
    assert ink<1e-7,('stacked paint',ink)
    assert difference<.003,('unverified or missed paint',difference)
    assert lines.hausdorff_distance(expected)<.0001
    assert len(sh.get_parts(lines))==15
    assert sum(len(poly.interiors)for poly in sh.get_parts(lines))==7
    paintPoints=np.vstack([paint.reshape(-1,3),paint.mean(1)])
    relief=paintPoints[:,1]-sample(asphalt,paintPoints[:,[0,2]],1e-6)
    assert np.max(abs(relief-.007))<.00004,'paint contact'
    levels=abs(sample(asphalt,joints,.00014)-sample(p[paving&~at],joints,.00014))
    assert levels.max()<.0001,('walk/lot vertical mismatch',levels.max(),joints[levels.argmax()])
    # Check each of 24 runs independently, including the short end slashes.
    for j,guide in enumerate(guides):
        assert lines.covers(guide.buffer(-.00008)),('missing run',j)
    assert all(lines.distance(sh.Point(p))>.4 for p in marks['accessible'])
    report=dict(pavingFaces=len(asphalt),paintFaces=len(paint),pavingArea=surface.area,
        paintArea=lines.area,overlap=[extra,ink,shared],symmetricDifference=[mismatch,difference],
        gradeMinMaxError=lift,lowNormalFaces=small,paintProbes=len(relief),
        paintMinMax=[relief.min(),relief.max()],walkProbes=len(joints),walkMaxGap=levels.max())
    return report,(p[ix],c[ix],p[white&at],c[white&at])

near,a=check(True)
far,b=check(False)
assert all(np.array_equal(x,y)for x,y in zip(a,b)),'near/far drift'
print(json.dumps(dict(source='isolated generator'if stage else 'packed game',near=near,far=far),indent=2))
