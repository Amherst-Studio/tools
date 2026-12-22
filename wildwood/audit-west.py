"""Read-only Wildwood SWALK 7330 comparison, run from repository root.
.cache/alignment/tools/bin/python -IB scripts/wildwood/audit-west.py [Unity/Assets]
Print JSON only. Accept a frozen Assets directory to compare an earlier cell.
"""
from hashlib import sha256
from pathlib import Path
import json, sys, zlib
import numpy as np
import shapely as sh
from shapely.affinity import translate
sys.path.insert(0, 'scripts')
from amherst_2009 import read  # checks the archived survey checksum

def load(p):
    return json.loads(Path(p).read_bytes())

cfg = Path('scripts/wildwood')
walk, pad = load(cfg/'walk.json'), load(cfg/'pad.json')
assert walk['registered'] and walk['axes'] == pad['axes'] and pad['registered']
X, Z, a = walk['axes']['origin']
rot = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
def uv(xz):
    return (np.asarray(xz) - [X,Z]) @ rot

# Reconstruct the longer unshipped survey excerpt without separate staging files.
raw = next(g for i,t,g in read('SWALK',(19,462,250,186)) if i==7330 and t=='BITUMINOUS')
survey = translate(sh.transform(raw,uv), *walk['offsetAlreadyApplied'])
end = max(v for u,v in sh.get_coordinates(survey) if -89.2<u<-89.075 and 14.85<v<14.92)
clip = [-180,-34,-50,end]
cut = survey.intersection(sh.box(*clip))
assert cut.geom_type == 'Polygon' and not cut.interiors
survey = sh.Polygon(sh.get_coordinates(cut).round(5))
assert survey.is_valid and abs(survey.area-184.52474)<.0002
assert survey.intersection(sh.Polygon(load('src/wildwood.json')['outline'])).area < .0001

world = Path(sys.argv[1] if len(sys.argv)>1 else 'Unity/Assets')/'StreamingAssets/Amherst'
off,n,length = load(world/'index.bin')['0,2']
with (world/'world.bin').open('rb') as f:
    f.seek(off)
    body = zlib.decompress(f.read(n))
assert len(body)==length
start = 4 + int.from_bytes(body[:4],'little') + 288*288*4
xyz,mat = np.frombuffer(body[start:],'<f').reshape(2,-1,3,3)
floor = uv(xyz[:,:,[0,2]])
ids = mat[:,0,0]
# Both the approach and the pad's filled sawcuts use slot -32. Separate them.
slab = sh.Polygon(pad['ring'])
joints = (ids==-32) & sh.contains_xy(slab,*floor.mean(axis=1).T)
old, new = np.where(ids==-30)[0], np.where((ids==-32)&~joints)[0]
tri = sh.polygons(floor)
A,B = sh.union_all(tri[old]), sh.union_all(tri[new])
assert abs(sh.union_all(tri[joints|(ids==-6)]).area-slab.area)<.0003

def overlap(left,right):
    # Every triangle is affine, so extrema occur at intersection vertices.
    i,j = sh.STRtree(tri[right]).query(tri[left],predicate='intersects')
    l,r = left[i],right[j]
    parts = sh.intersection(tri[l],tri[r])
    keep = sh.area(parts)>1e-9
    if left is right: keep &= l<r
    def height(k,p):
        plane = np.linalg.solve(np.c_[floor[k],np.ones(3)],xyz[k,:,1])
        return p @ plane
    diff = []
    for x,y,q in zip(l[keep],r[keep],parts[keep]):
        vertices = sh.get_coordinates(q)
        p = np.c_[vertices,np.ones(len(vertices))]
        d = (height(x,p)-height(y,p))*1000
        diff.append([min(d),max(d)])
    union = sh.union_all(parts[keep])
    return dict(unionM2=union.area,pairs=len(diff),uvBounds=union.bounds if diff else None,
                signedMm=[np.min(diff),np.max(diff)] if diff else None,
                touchingOrCrossingPairs=sum(1 for lo,hi in diff if lo<=0<=hi))

missing = survey.difference(B)
segments = []
for piece in sorted(sh.get_parts(missing),key=lambda q:q.bounds[0]):
    if piece.area < .02: continue
    u,v = piece.representative_point().coords[0]
    label = 'crossing approach' if u<-91.1 and v<0 else 'service lot leg' if u<-85 else 'classroom leg and tie-in'
    segments.append(dict(area=label,uvBounds=piece.bounds,outsideConnectorM2=piece.area,
                         legacyCoverageM2=piece.intersection(A).area,uncoveredM2=piece.difference(A).area))
joint = overlap(old,new)
assert abs(joint['unionM2']-A.intersection(B).area)<.00001
report = dict(source=walk['source'],axes=walk['axes'],appliedOnceUV=walk['offsetAlreadyApplied'],
    features=['TOA09 SWALK 7330 bituminous','SWALK 7397 concrete handoff','PARKING 990 west lot',
              'PAVE_MARK 19584 and 19585 crossing rails','PARKING 999 drop-off lot'],
    materialSources={'-30':'scripts/schoolpath-plan.mjs segments maple and hall via scripts/schoolpath.mjs ribbon',
        '-32':'scripts/wildwood/connector.mjs westWalk, excluding scripts/wildwood/pad.mjs filled sawcuts',
        'pack':'scripts/architecture.mjs, cell 0,2. Camera inputs scripts/wildwood/bikes.csv, bike-link and bike-plan.'},
    limits='Projected horizontal areas only in the selected town excerpt. The west leg continues beyond the service wing cut. Uncovered means no -30 or -32 walking surface in this cell. Ground tint, concrete, nearby buildings and physics are not assessed. Survey registration is approximate.',
    cellSHA256=sha256(body).hexdigest(),clipUV=clip,sourceBeforeRoundingM2=cut.area,
    surveyM2=survey.area,coordinateRoundingM=.00001,
    packedFaces={'-30':len(old),'-32 connector':len(new),'-32 sawcuts':int(joints.sum())},
    connectorM2=B.area,connectorOnSurveyM2=B.intersection(survey).area,
    connectorBeyondSurveyM2=B.difference(survey).area,legacyOnSurveyM2=A.intersection(survey).area,
    totalUncoveredM2=missing.difference(A).area,branches=segments,
    fragmentsBelow002M2=missing.area-sum(p['outsideConnectorM2'] for p in segments),
    heightSign='Old minus new. For self-overlap, earlier minus later triangle in file order.',
    legacyOnConnector=joint,legacySelfOverlap=overlap(old,old),
    originalMapleTipXZ=[85.8,299.14],originalMapleTipUV=uv([85.8,299.14]).tolist(),
    retainedShrubUV=pad['bush']['center'],shrubToSlabM=slab.distance(sh.Point(pad['bush']['center'])),
    shrubToWalkM=A.union(B).distance(sh.Point(pad['bush']['center'])))
print(json.dumps(report,indent=2,allow_nan=False))
