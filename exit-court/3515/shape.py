"""Projection checks for site.mjs on actual Float32 triangle output."""
import shapely as sh, numpy as np, json, subprocess, math
from pathlib import Path
from shapely.geometry import shape
base=Path(__file__).parent
d=json.loads(subprocess.check_output(['node',str(base/'check-site.mjs'),'--mesh']))
p=json.load(open(base/'packet.json'))
C,S=math.cos(p['yaw']),math.sin(p['yaw'])
R=np.array([[C,S],[-S,C]])
base=np.array(p['anchor'])[::2]
def geo(points):return sh.Polygon(np.array(points)@R+base)
def local(points):return (np.array(points)-base)@R.T
def object(k):return next(t for t in p['attached'] if t['id']==k)
wall=sh.Polygon(p['worldRing'])
concrete=sh.union_all([sh.Polygon(np.array(q[1:])[:,:2])for q in d['tris']if q[0]==-19])
membrane=sh.union_all([sh.Polygon(np.array(q[1:])[:,:2])for q in d['tris']if q[0]==-30])
recorded=sh.union_all([shape(a['geometry'])for a in [*p['attached'],p['pad']] if a['layer']=='SWALK'])
print('concrete',concrete.area,recorded.area,concrete.symmetric_difference(recorded).area,concrete.intersection(wall).area)
assert concrete.symmetric_difference(recorded).area<.0006
assert concrete.intersection(wall).area<.00012
expected=[];rails=[];stats=[]
for i,(id,A,B,D,n) in enumerate(d['traces'][3:]):
    data=object(id)
    polygon=shape(data['geometry'])
    expected.append(polygon)
    a,b,c=local([A,B,D]);outer=b[0]
    v=b[1];end=a[0]+.18
    assert abs(outer-end-.28*(n-1))<1e-6 and abs(c[1]-v)<.000001
    strip=geo([[outer,v-.56],[outer,v+.56],[end,v+.56],[end,v-.56]])
    expected.append(strip)
    cover=sh.union_all([polygon,strip])
    assert cover.difference(membrane).area<.0002
    rail=[]
    for x,z,w,h,t,_ in d['solids'][6*i:6*i+6]:
        assert t==p['yaw'] and abs(min(w,h)-.08)<1e-7
        u,V=local([[x,z]])[0]
        g=geo([[u-W*w/2,V-H*h/2] for W,H in [(1,1),(1,-1),(-1,-1),(-1,1)]])
        assert g.distance(wall)>.014
        rail.append(g)
    guard=sh.union_all(rail)
    mid=sh.LineString([A,B,D])
    assert abs(mid.distance(guard)-.54)<.00001
    assert len(guard.geoms)==2
    for prev in rails:assert guard.distance(prev)>.3
    rails.append(guard)
    stats.append([id,n,round(cover.area,4),round(guard.distance(wall),6),round(mid.distance(guard),6)])
print('deck/stair area, closest guard to wall, handrail gap',stats)
det=sh.union_all(expected)
print('timber',membrane.area,det.area,membrane.symmetric_difference(det).area,membrane.intersection(wall).area)
assert membrane.symmetric_difference(det).area<.0008
# The recorded 3833/3831/3828 rings already overlap the wall by
# 0.000489154 m². Preserve those edges and reject additional penetration.
source=det.intersection(wall)
assert abs(source.area-.000489154123)<1e-8
assert membrane.intersection(wall).symmetric_difference(source).area<.00004
assert membrane.intersection(wall.buffer(-.0002)).area<1e-8
lamp=sh.Point((np.array([6.914,2.348])@R+base))
print('light gap to concrete',concrete.distance(lamp))
assert concrete.distance(lamp)>.60
