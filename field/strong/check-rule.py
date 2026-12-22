"""Read-only check of Strong's single outbound stop in the native data.

Run at the project root using .cache/alignment/tools/bin/python -IB.
The straight-line envelope below is a limit check, not a Unity drive.
"""
from pathlib import Path
import math, sys
import numpy as np
import shapely as sh
sys.path.insert(0,'scripts/park')
from packed import readjson, readchunk, unpack, triples

if not __debug__: raise RuntimeError('Assertions required')
assets=Path('Unity/Assets')
world=assets/'StreamingAssets/Amherst'
evidence=readjson(Path(__file__).with_name('evidence.json'))
rules=readjson(assets/'Resources/RoadRules.json')
roads=readjson(world/'routes.bin')['roads']
assert roads[809]==['',0,[44.1,285.6,49.9,203.3,50.5,196.6]]
assert rules['profile'][809]==[0,2,0,[9.144]*3]
# Read the packed row and replay its world transform without importing the generator.
[bar]=[row for row in rules['bars'] if row[9]==-16 or row[8]==809]
assert bar[4:10]==[4.572,1,0,0,809,-16] and bar[11]==0 and len(bar)==13
p=np.array(bar[:2]); f=np.array(bar[2:4]); s=np.array([-f[1],f[0]])
post=p+f*bar[10]+s*bar[12]
assert math.dist(post,evidence['laser']['support']['INFRA11671']['centroid'])<.005
assert math.dist(post,[57.2642,205.7252])<.35
axis=np.array(roads[809][2]).reshape(-1,2)
v=axis[1]-axis[0]; v=v/np.linalg.norm(v); right=np.array([-v[1],v[0]])
assert np.linalg.norm(v-f)<.0001 and abs((p-axis[0])@right)<.001
lane=sh.LineString(axis[:2]+1.524*right)
line=sh.LineString(evidence['ortho']['stop'])
cross=lane.intersection(line)
assert cross.geom_type=='Point'
at=np.array(cross.coords[0])
assert abs((at-p)@f)<.001 and abs((at-p)@s-1.524)<.001
assert all(abs((at-p-d*v)@s)<bar[4]+.4 for d in [1,51])
# No stop for inbound traffic or through cars on either side of Strong Street.
strong=np.array(roads[477][2]).reshape(-1,2)
assert roads[477][0]=='Strong Street'
j=next(i for i,q in enumerate(strong) if np.array_equal(q,axis[2]))
assert 0<j<len(strong)-1 and (-v)@f<.72
for w in np.diff(strong[j-1:j+2],axis=0):
 assert abs(w@f)<.72*np.linalg.norm(w)
# Guard the runtime assumptions used by the constant-heading envelope.
def source(name): return (assets/'Amherst'/name).read_text()
assert 'if(i==809||i==808)return 1.524f*Mathf.InverseLerp(325,308,position.y);' in source('WorldData.cs')
assert 'shell.center=new Vector3(0,.64f,.075f);shell.size=new Vector3(1.98f,.74f,4.09f);' in source('Handling.cs')
assert all(q in source('Streets.cs') for q in ('ahead-3.05f','dwell>1.45f','ahead<4.2f&&speed<.4f'))
assert 'Plate(t,0,2.49f,.813f,.813f);' in source('RoadFurniture.cs')
assert 'q=bar.point+f*bar.span+s*bar.reach' in source('RoadFurniture.cs')
# A 12-inch stripe, measured in the 2025 frame, square ends. Check it
# directly against the native triangular paint with 2.5 mm quantization.
_,_,offset,n=next(q for q in rules['index'] if q[:2]==[0,1])
tags,tris=triples(readchunk(world/'paint.bin',offset,n),(0,1))
parts=sh.polygons(tris[tags==0])
ink=sh.union_all(parts[sh.distance(cross,parts)<8])
stripe=line.buffer(.3048/2,cap_style='flat')
assert stripe.buffer(-.005).difference(ink).area<.0001,'Missing oblique stop stripe'
# A single longitudinal bike-lane edge returns to the school-side edge.
returnTip=sh.box(52.29,205.20,52.46,205.35)
fringe=stripe.buffer(.05).intersection(ink).difference(stripe.buffer(.005))
assert fringe.difference(returnTip).area<.0001,'Stop stripe too wide'
assert sh.box(49.55,209.55,52.25,210.5).intersection(ink).area<.005,'Obsolete secondary stripe'
# At the limiter station the physical box must clear even the nearest
# oblique edge. Native telemetry separately checks steering and timing.
center=at-3.05*v
body=sh.Polygon([center+(.075+a*2.045)*v+b*.99*right for a,b in [(-1,-1),(-1,1),(1,1),(1,-1)]])
assert body.distance(stripe)>.24 and body.distance(ink)>.1
# Measure to walk triangles and encoded road texel squares. Subtract
# the post's half-diagonal for an orientation-independent lower bound.
offset,n,_=readjson(world/'index.bin')['0,1']
_,rgba,raw=unpack(readchunk(world/'world.bin',offset,n))
verts,ids=np.frombuffer(raw,'<f').reshape(2,-1,3,3)
tri=verts[np.isin(ids[:,0,0],[-6,-17,-18,-19,-28,-30,-32])][:,:,[0,2]]
pole=sh.Point(post)
radius=math.hypot(.084,.061)/2
walkGap=sh.distance(pole,sh.polygons(tri)).min()-radius
j,i=np.where(np.abs(rgba[:,:,:3].astype(int)-[89,86,101]).sum(axis=2)<39)
roadGap=sh.distance(pole,sh.box(i*.5,144+j*.5,i*.5+.5,144.5+j*.5)).min()-radius
assert walkGap>.15 and roadGap>.15,('Sign on path or pavement',walkGap,roadGap)
print('Strong exit -16 • lane/line intersection (%.3f, %.3f) • nominal box clearance %.3f m • sign (%.3f, %.3f) • walk %.3f m • pavement %.3f m'%(*at,body.distance(stripe),*post,walkGap,roadGap))
