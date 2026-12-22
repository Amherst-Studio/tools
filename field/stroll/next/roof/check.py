"""Read-only certification for the 4591 geometry trial at float32 precision."""
import hashlib,json,sys,subprocess
from pathlib import Path
from collections import defaultdict,Counter
import numpy as np
import shapely as sh
root=Path(__file__).resolve().parent
study=root.parent
subprocess.run([sys.executable,'-IB',str(study/'verify.py')],check=True)
source=json.loads((study/'plan.json').read_bytes())['sites']['4591']
q=json.loads((root/'candidate.json').read_bytes())
regen=json.loads(subprocess.check_output([sys.executable,'-IB',str(root/'build.py')]))
assert q==regen
assert q['record']==source['record'] and q['outline']==source['survey']['STRUCTURES']['4591']['uv'][:-1]
A=q['yaw'];c=np.cos(A);s=np.sin(A);M=np.array([[c,-s],[s,c]])
def convert(p):
 loc=np.asarray(p,dtype=float)
 body=loc.copy()
 body[...,[0,2]]=loc[...,[0,2]]@M.T+q['origin']
 body[...,1]+=q['datum']
 return body.astype(np.float32).astype(float)
def coords(p):return list(map(float,p))
def pt(p):return tuple(np.array(p)[[0,2]])
def side(a,b):return tuple(sorted((pt(a),pt(b))))
faces=[];joints=defaultdict(list)
for k,patch in q['sections'].items():
 v=convert(patch['positions']); tri=v[patch['triangles']]
 x,y,z=np.array(patch['positions']).T
 a,b,d=q['plane'][k]
 assert np.max(abs(a*x+b*z+d-y))<2e-6
 for t in tri:
  for start,end in zip(t,np.roll(t,-1,axis=0)):joints[side(start,end)].append((k,start,end))
 faces.extend(tri)
p=np.array(faces)
norms=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
assert np.min(norms[:,1])>1e-6
sheets=sh.polygons(p[:,:,[0,2]])
cover=sh.union_all(sheets)
assert cover.is_valid and cover.geom_type=='Polygon' and not cover.interiors
assert sh.area(sheets).sum()-cover.area<1e-7
foot=sh.Polygon(source['survey']['STRUCTURES']['4591']['xz'])
assert foot.difference(cover).area<.00001
classification={side(convert(e['start']),convert(e['end'])):e for e in q['edges']}
assert set(classification)<=set(joints)
# Every boundary segment goes into a rake/eave/stack or a known return.
# All other segments have exactly one opposite-wound partner.
visited=set()
for edge,entries in joints.items():
 spec=classification.get(edge)
 if spec:
  visited.add(edge)
  assert sorted(k for k,*_ in entries)==sorted([spec['face']]+([spec['other']]if 'other'in spec else []))
 if len(entries)==1:
  assert spec and spec['kind']in ('eave','rake','stackExterior')
  continue
 assert len(entries)==2
 (a,x,y),(b,v,w)=entries
 assert pt(x)==pt(w)and pt(y)==pt(v)
 if spec and spec['kind']in ('overlapEdge','stackJoint'):
  assert np.max(abs(np.array([x[1],y[1]])-np.array([w[1],v[1]])))>.001
 else:
  assert (x==w).all()and(y==v).all()
assert len(visited)==len(q['edges'])
# All physical wall corners persist in the same serialized order. Verify
# clipped support seams and permit the one real change in elevation.
for i,row in enumerate(q['walls']):
 a,b=q['outline'][i],q['outline'][(i+1)%22]
 length=0
 for part in row['spans']:
  u,v=part['uv'];length+=np.linalg.norm(np.subtract(v,u))
  assert sh.LineString([a,b]).distance(sh.Point(u))<1e-6
  assert sh.LineString([a,b]).distance(sh.Point(v))<1e-6
 assert abs(length-np.linalg.norm(np.subtract(a,b)))<1e-6
corners=defaultdict(list)
for run in q['walls']+q['joins']:
 for part in run['spans']:
  for i,uv in enumerate(part['uv']):
   hi=part['upperY'][i];lo=part['lowerY'][i]if part['low']else -4.
   assert hi>=lo-1e-6
   p=convert([uv[0],lo,uv[1]]);r=convert([uv[0],hi,uv[1]])
   corners[pt(p)].append((p[1],r[1],i))
for key,legs in corners.items():
 a=sorted({h for r in legs for h in r[:2]})
 for lo,hi in zip(a,a[1:]):
  assert hi-lo<.0001 or sorted(j for x,y,j in legs if x<(lo+hi)/2<y)==[0,1]
assert q['front']['garage']['bearing']==source['sill']['garageBearing']
assert 0<q['front']['entry']['landingStudy']['rise']<.18
print(json.dumps(dict(floatFaces=len(faces),groups=len(q['sections']),contourLength=cover.length,
    footprintGap=foot.difference(cover).area,segments=len(visited),nodes=len(corners),counts=dict(Counter(e['kind']for e in q['edges'])),
    measurements=q['report']['heightComparison']['common']),indent=2))
