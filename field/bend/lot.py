"""Build 4591 paving from the Stroll town extract and the retained Eastbank road tie.
Run from repo root with the project's GIS Python, writing stdout to lot.json.
"""
import json, math, sys
from pathlib import Path
import numpy as np
import shapely as sh

source=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.source-versions/eastbank-release-01/src')
nextSite=Path('scripts/field/stroll/next')
read=lambda path:json.loads(path.read_bytes())
survey=read(nextSite/'plan.json')['sites']['4591']['survey']
candidate=read(nextSite/'roof/candidate.json')
old=read(source/'loopfront.json')['723.7']
h=read(source/'loop-roofs.json')['homes'][7]
assert old['id']==1090 and h['record']=='117164_906002' and h['yaw']==.57029
q=candidate['yaw']; c,s=math.cos(q),math.sin(q)
world=lambda u,v:np.array([c*u-s*v,s*u+c*v])+candidate['origin']
P=candidate['outline']
wall=sh.Polygon([world(*a) for a in P])
def on(edge,u):
    a,b=P[edge:edge+2]
    return world(u,a[1]+(u-a[0])*(b[1]-a[1])/(b[0]-a[0]))
def ring(p):
    return np.array(p.exterior.coords[:-1]).round(8).tolist()
def pack(p):
    assert p.is_valid and not p.interiors
    p=sh.orient_polygons(p,exterior_cw=False)
    tris=[];x0,z0,x1,z1=p.bounds
    for x in range(math.floor(x0/3)*3,math.ceil(x1/3)*3,3):
        for z in range(math.floor(z0/3)*3,math.ceil(z1/3)*3,3):
            piece=p.intersection(sh.box(x,z,x+3,z+3))
            for tri in sh.get_parts(sh.constrained_delaunay_triangles(piece)):
                if tri.area>1e-7:tris.append(ring(tri))
    assert abs(sum(sh.Polygon(t).area for t in tris)-p.area)<1e-5
    return dict(ring=ring(p),triangles=tris)

# Preserve the previous curb cut and all public paving. Follow the measured
# curve from the path join back to the actual garage wall. The survey
# independently traces walls and pavement, leaving sub-mm registration gaps.
d=survey['DRIVEWAY']['1090']
w=survey['SWALK']['2454']
D=d['xz'][:-1]; W=w['xz'][:-1]; L=old['ring']
assert len(D)==89 and len(W)==26 and len(L)==75 and D[11:15]==W[16:12:-1]
D[87]=on(14,d['uv'][87][0]); D[88]=world(*P[14])
W[0]=on(10,w['uv'][0][0]); W[-1]=on(10,w['uv'][25][0])
apron=sh.Polygon(L[:48]+D[14::-1]+D[88:84:-1]+L[66:])
walk=sh.Polygon(W)
oldFootprint=sh.Polygon(L)
assert sh.symmetric_difference(apron,oldFootprint).bounds[3]<-1113
assert apron.intersection(walk).area<1e-7 and apron.boundary.intersection(walk.boundary).length>2.2
assert apron.intersection(wall).area<1e-6 and walk.intersection(wall).area<1e-6
assert sh.Point(survey['INFRA']['4700']['xz'][0]).distance(apron.union(walk))>1.0
front=candidate['front']; axis=front['entry']['axis'][0]
toe=on(10,axis)+np.array([-s,c])*.72
garage=front['garage']['center']
lot=dict(id=1090,u=garage[0],v=garage[1],width=front['garage']['openingWidth'],side=0,
         **pack(apron),walk=dict(source=[2454],step=toe.round(8).tolist(),**pack(walk)))
prior=dict(yaw=h['yaw'],parts=h['parts'],u=old['u'],v=old['v'],ring=L,walk=old['walk']['ring'])
print(json.dumps(dict(lot=lot,prior=prior,light=survey['INFRA']['4700']['xz'][0]),separators=(',',':')))
