"""Verify exact packed geometry, derive UV support over the same road planes.

Read-only by default. An explicit --emit FILE writes a new FL01 mesh only.
Run from the repository root with the existing alignment Python environment.
"""
import argparse, hashlib, json, math, struct, sys
from pathlib import Path
import numpy as np
import shapely as sh
sys.path.insert(0,str(Path('scripts/park').resolve()))
from grade import Heights

if not __debug__: raise RuntimeError('Assertions required')
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--emit',type=Path)
args=cli.parse_args()
assets=Path('Unity/Assets')
raw=(assets/'Resources/Places.bytes').read_bytes()
size=struct.unpack_from('<i',raw)[0]
points,colors=np.frombuffer(raw,dtype='<f4',count=size//4,offset=4).reshape(2,-1,3,3)
survey=json.loads(Path('src/wildwood-parking.json').read_bytes())
x,z,angle=survey['axes']['origin']
R=np.array([[np.cos(angle),-np.sin(angle)],[np.sin(angle),np.cos(angle)]])
def registered(row):return (np.array(row)+survey['registration']['offsetUV'])@R.T+[x,z]
keys=[*range(19589,19601),*range(19603,19635),*range(19639,19654),19658]
stalls={r['id']:registered(r['line'])for r in survey['parking'] if r['id']in keys}
# Locate the surveyed hatch and divider signature, independently of any new
# school or site detail preceding the markings in the same Places resource.
n=1654
stamp='f051464f7a32f22d1c04fea2e56edfb79fac64a53036d8460d1c72214bb6ab43'
hits=np.flatnonzero(np.linalg.norm(points[:,0,[0,2]]-[98.06666,248.5746],axis=1)<.00004)
start,=[j for j in hits if hashlib.sha256(points[j:j+n,:,[0,2]].tobytes()).hexdigest()==stamp]
xyz=points[start:start+n].astype(float)
xz=xyz[:,:,[0,2]]
polys=sh.polygons(xz)
remaining=np.ones(n,dtype=bool)
height=Heights(assets)
height.x0=39;height.z0=165
height.cache=np.array([[height.vertex((10800+39)//3+i,(9300+165)//3+j) for i in range(56)]for j in range(48)])
support=[]
area=0.
worst=0.
def split(shape,dim=0):
    # Same 3 m terrain cells and diagonal as the active contact mesh.
    for axis in range(dim,3):
        d=shape[:,axis]if axis<2 else shape.sum(axis=1)
        cut=3*math.ceil((d.min()+.000001)/3)
        if cut>=d.max()-.000001:continue
        less=[];more=[]
        for j,A in enumerate(shape):
            k=(j+1)%len(shape);u=d[j]-cut;v=d[k]-cut
            if u<=0:less.append(A)
            if u>=0:more.append(A)
            if u*v<0:
                p=A+(shape[k]-A)*(u/(u-v))
                less.append(p);more.append(p)
        yield from split(np.array(less),axis+1)
        yield from split(np.array(more),axis)
        return
    yield shape

def rectangle(a,b,w):
    right=np.array([-(b-a)[1],(b-a)[0]])/np.linalg.norm(b-a)
    return np.array([a+w*right,b+w*right,b-w*right,a-w*right])

for ident in keys:
    a,b=stalls[ident]
    d=(b-a)/np.linalg.norm(b-a)
    picked=sh.distance(sh.centroid(polys),sh.LineString([a,b]))<.05355
    assert not np.any(~remaining&picked)
    remaining[picked]=False
    union=sh.union_all(polys[picked])
    # Read actual clipped lengths from the packed brush, not the old survey.
    # 19855 joins the hatching, so its non-rectangular brush stays untouched.
    s=(xz[picked].reshape(-1,2)-a)@d
    A=a+d*s.min();B=a+d*s.max()
    length=np.linalg.norm(B-A)
    right=np.array([-d[1],d[0]])
    assert 1.74<length<8
    shape=sh.Polygon(rectangle(A,B,.0535))
    error=sh.hausdorff_distance(union,shape)
    assert error<.00003,(ident,error)
    worst=max(worst,error)
    area+=union.area
    # Center 8/128 texels across X and 192/256 across Y carry pigment.
    # Fitted support follows the same height planes, with 23 mm paint lift.
    W=.107*16;L=length*4/3
    support_poly=rectangle(A-d*length/6,B+d*length/6,W*.5)
    vertices=[]
    for part in split(support_poly):
        for j in range(1,len(part)-1):
            tri=part[[0,j,j+1]]
            if sh.Polygon(tri).area>1e-7:vertices.append(tri)
    t=np.asarray(vertices).astype('<f4').astype(float)
    relative=t-(A+B)*.5
    uv=np.stack([.5+relative@right/W,.5+relative@d/L],axis=-1)
    assert np.min(uv)>-.00002 and np.max(uv)<1.00002
    tri=sh.polygons(t)
    assert abs(sh.area(tri).sum()-W*L)<.00022
    assert sh.area(tri).sum()-sh.union_all(tri).area<1e-7
    X,Z=t.reshape(-1,2).T
    Y=height.height(X,Z)+.023
    points3=np.stack([X,Y,-Z],axis=-1).reshape(-1,3,3).astype('<f4')
    up=np.cross(points3[:,1]-points3[:,0],points3[:,2]-points3[:,0])[:,1]
    if np.any(up<0):
        points3[up<0]=points3[up<0][:,[0,2,1]]
        uv[up<0]=uv[up<0][:,[0,2,1]]
    assert np.all(np.abs(up)>1e-9)
    support.append(np.concatenate([points3,uv],axis=2))
selected=np.flatnonzero(~remaining)
assert np.array_equal(selected,np.arange(905,1567))
assert np.allclose(colors[start+selected],[.54572445,.5332764,.47353148])
other=sh.union_all(polys[remaining]);isolated=sh.union_all(polys[selected])
assert sh.distance(isolated,other)>1.2
lo=int(start+selected[0]);count=len(selected)
entry=np.concatenate(support,axis=0).astype('<f4')
assert np.isfinite(entry).all() and entry.shape[0]*3<65536
samples=entry[:,:,:3].astype(float)
X,Y,Z=np.vstack([samples.mean(axis=1),((samples+np.roll(samples,1,axis=1))*.5).reshape(-1,3)]).T
drift=np.max(np.abs(Y-height.height(X,-Z)-.023))
assert drift<.00004
checksum=lambda src:hashlib.sha256(src).digest()
blob=(struct.pack('<4siii',b'FL01',lo,count,len(entry)*3)+
      checksum(points[lo:lo+count].tobytes())+checksum(colors[lo:lo+count].tobytes())+
      checksum(entry.tobytes())+entry.tobytes())
print(json.dumps(dict(stalls=len(keys),retainedJoin=19855,originalTriangles=count,first=lo,filterTriangles=len(entry),
  outerBytes=len(blob),driftMetres=drift,maxOutlineDeltaMetres=worst,paintedSquareMetres=area,
  supportSquareMetres=float(sh.area(sh.polygons(samples[:,:,[0,2]])).sum()),sha256=checksum(blob).hex())))
if args.emit:
    with args.emit.open('xb')as f:f.write(blob)
