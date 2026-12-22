"""Build an analytic roof proposal for TOA09 4591. Reads baseline data only, emits JSON to stdout."""
import numpy as np
import shapely as sh
from pathlib import Path
import math,hashlib,sys,json,subprocess
from collections import defaultdict
here=Path(__file__).resolve().parent
study=here.parent
packet=json.loads((study/'plan.json').read_bytes())
ref=packet['sites']['4591']
assert ref['record']=='117164_906002'
origin=np.array(ref['anchor']);base=ref['datum'];angle=ref['bearing'];c=math.cos(angle);s=math.sin(angle)
M=np.array([[c,-s],[s,c]])
survey=ref['survey']
R=np.asarray(survey['STRUCTURES']['4591']['uv'][:-1]);footprint=sh.Polygon(R)
def xyz(uv):return np.array(uv)@M.T+origin
def uv(xyz):return (np.array(xyz)-origin)@M
def readcloud():
 cloud=np.load(Path('.cache/roof-scan')/packet['project']/'orchard.npy',mmap_mode='r')
 mask=(abs(cloud[:,0]-origin[0])<20)&(abs(cloud[:,1]-origin[1])<20)
 pts=cloud[mask].astype(float)
 U,V=uv(pts[:,:2]).T
 return U,V,pts[:,2]-95-base,pts[:,3],pts[:,4],pts[:,:2]
U,V,Y,cls,last,XZ=readcloud()
plane={}
for name,d in ref['roof']['facets'].items():
 a=d['slope'];b=d['intercept']
 plane[name]=(a,0.,b)if d['axis']=='u'else(0.,a,b)
# Smaller stepped front gable. The left slope continues the earlier high
# gable. A group of lower returns occupies a second, right-facing rake.
leftHits=(U>-.86)&(U<1.26)&(V>=5.36)&(V<6.68)&(Y>5.9)&(Y<8.83)&(last==1)&(cls==1)
rightHits=(U>=1.2)&(U<3.72)&(V>=5.74)&(V<6.77)&(Y>5.8)&(Y<8.85)&(last==1)&(cls==1)
plane['step.left']=plane['mainCross.left']
a,b=np.polyfit(U[rightHits],Y[rightHits],1)
plane['step.right']=(a,0.,b)
chimney=(U>10.78)&(U<11.9)&(V>-4.1)&(V<-2.1)&(Y>10.8)
plane['stack']=(0.,0.,np.median(Y[chimney]))
def at(k,u,v):
 a,b,d=plane[k];return u*a+v*b+d
def intersect(k,w):
 a,b,d=plane[k];e,f,g=plane[w]
 assert bool(a-e)!=bool(b-f)
 return (g-d)/((a-e)or(b-f))
def solve(k,h):
 a,b,d=plane[k];return (h-d)/(a or b)
def roundp(p):return sh.set_precision(p,1.e-6)
def rect(l,t,r,b):return roundp(sh.box(l,t,r,b))
def poly(Q):return roundp(sh.Polygon(Q))
def ring(g):return list(g.exterior.coords[:-1])
# Eave ends estimated from the last upper returns vs underlying wall.
# Keep the TOA wall geometry intact. Do not use these ranges as wall data.
extents={'garageRear':-6.43,'garageFront':3.95,'mainRear':-6.724,'mainFront':4.786,
         'highFront':5.535,'stepFront':6.61,'rearCross':-7.64,
         'rearLow':-10.084,'lowFront':6.951,'mainRight':11.715}
def cross(name,host,edge,tip):
 l,r=name+'.left',name+'.right'
 center=intersect(l,r); high=at(l,center,0)
 level=at(host,0,edge)
 left,right=solve(l,level),solve(r,level)
 start=solve(host,high)
 return left,right,center,start,tip
body={}
def gable(name,host,edge,tip,x0,x1):
 left,right,center,start,end=cross(name,host,edge,tip)
 assert x0<=center<=x1
 for side,x in [('left',left),('right',right)]:
  # Rake to the host valley, then a horizontal eave out to the gable end.
  body[name+'.'+side]=poly([[center,start],[x,edge],[x,end],[center,end]]).intersection(rect(x0,-20,x1,20))
 return poly([[center,start],[left,edge],[right,edge]])
e=extents
L,upperR,_,_,_=cross('mainCross','main.front',e['mainFront'],e['highFront'])
G,garageR,_,_,_=cross('garageCross','garage.front',e['garageFront'],e['garageFront']+.01)
gm=intersect('garage.front','garage.rear')
mm=intersect('main.front','main.rear')
right=e['mainRight']
# Garage front cross-gable reaches the front eave. Its right cheek dies
# against the higher wall, not against the starter kit's old box.
ga=gable('garageCross','garage.front',e['garageFront'],e['garageFront'],G,L)
body['garage.rear']=rect(G,e['garageRear'],L,gm)
body['garage.front']=rect(G,gm,L,e['garageFront']).difference(ga)
fa=gable('mainCross','main.front',e['mainFront'],e['highFront'],L,right)
ba=gable('backCross','main.rear',e['mainRear'],e['rearCross'],L,right)
body['main.front']=rect(L,mm,right,e['mainFront']).difference(fa)
body['main.rear']=rect(L,e['mainRear'],right,mm).difference(ba)
sx=intersect('step.left','step.right')
sr=solve('step.right',at('step.left',L,0))
body['step.left']=rect(L,e['highFront'],sx,e['stepFront'])
body['step.right']=rect(sx,e['highFront'],sr,e['stepFront'])
# Right-hand stack. Keep the measured outside shape and extend its
# footprint inward only where a closely bounded set of laser hits rises.
cap=poly([[10.845,R[4,1]],R[4],R[5],R[6],R[7],[10.845,R[7,1]]])
body['main.rear']=body['main.rear'].difference(cap)
body['stack']=cap
# These roofs attach to lower walls and tuck under the eaves above them.
# Only the highest surface is triangulated here. Secondary concealed laps
# should be carried back to the wall anchors at detailed shell assembly.
low={'frontLow':rect(R[11,0]-.13,R[8,1],R[9,0]+.16,e['lowFront']),
     'backLow':rect(R[0,0]-.18,e['rearLow'],R[1,0]+.18,R[2,1])}
outer=sh.union_all(list(body.values()))
for key,p in low.items():body[key]=p.difference(outer)

# Retain small lower extensions where the exterior surface hangs over an
# inferred wall return. They are separate from the disjoint top envelope.
# The original 22-corner wall ring always governs collision.
laps=[]
for key,g in low.items():
 overlap=g.intersection(outer)
 for piece in sh.get_parts(overlap):
  if piece.area>.0001:laps.append((key,piece))
# Between indices 17 and 14 is an interior wall, not an exterior ring edge.
# Continue the two different frontage offsets through the buried joint.
garageLine=lambda w:R[17,0]+(R[14,0]-R[17,0])*(w-R[17,1])/(R[14,1]-R[17,1])
rearEnd=e['garageRear'];frontEnd=e['garageFront']
joint=poly([[L,rearEnd],[garageLine(rearEnd),rearEnd],[garageLine(frontEnd),frontEnd],[L,frontEnd]])
_,crossLimit,uc,vc,_=cross('garageCross','garage.front',frontEnd,frontEnd)
triangle=poly([[uc,vc],[crossLimit,frontEnd],[G,frontEnd]])
for key,extra in [('garage.rear',rect(L,rearEnd,0,gm)),('garage.front',rect(L,gm,0,frontEnd).difference(triangle)),
                  ('garageCross.right',triangle)]:
 g=extra.intersection(joint)
 if g.area>.0001:laps.append((key,g))
# High wall location behind this step is not directly surveyed.
# Limited tuck under the main gable on the lower right rake only.
laps.append(('step.right',rect(sx,5.295,sr,e['highFront'])))
cover=sh.union_all(list(body.values()))
assert cover.is_valid and cover.geom_type=='Polygon' and not cover.interiors
assert footprint.difference(cover).area<1.e-5
assert all(g.geom_type=='Polygon'and g.is_valid and not g.interiors for g in body.values())
assert abs(cover.area-sum(g.area for g in body.values()))<1.e-5
# Node the entire perimeter before tessellating it. A lone T-junction,
# however tiny, can flicker as the view moves across two sloping surfaces.
nodes=sorted({t for g in body.values() for t in ring(g)})
def segment(a,b):
 dx,dz=b[0]-a[0],b[1]-a[1];d=math.hypot(dx,dz)
 assert d>.001,(a,b)
 for p in nodes:
  f=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/d
  dist=abs((p[0]-a[0])*dz-(p[1]-a[1])*dx)/d
  if -.000002<f<d-.000002 and dist<.000002:yield f,p
def noded(g):
 q=ring(sh.orient_polygons(g,exterior_cw=True));ps=[]
 for a,b in zip(q,q[1:]+q[:1]):
  ps.extend(p for _,p in sorted(segment(a,b)))
 assert len(ps)==len(set(ps))
 return ps
def height(k,p):return at(k,*p)
def point(k,p):
 y=height(k,p)
 # Set one exact height at common fold lines. Independent upper/lower
 # levels at flashing returns are never merged.
 y=min([height(other,p)for other in body if abs(y-height(other,p))<.00001])
 return [p[0],round(y,7),p[1]]
def surface(k,ps):
 q=sh.Polygon(ps);tris=[]
 for g in sh.get_parts(sh.constrained_delaunay_triangles(q)):
  tris.append([ps.index(p) for p in ring(sh.orient_polygons(g,exterior_cw=True))])
 assert len(tris)==len(ps)-2 and set(sum(tris,[]))==set(range(len(ps)))
 return dict(plane=k,positions=[point(k,p)for p in ps],triangles=tris)
sections={k:surface(k,noded(g))for k,g in body.items()}
extra=[surface(k,ring(g)) for k,g in laps]
boundary=defaultdict(list)
for k,data in sections.items():
 ps=data['positions']
 for a,b in zip(ps,ps[1:]+ps[:1]):
  edge=tuple(sorted([tuple(a[::2]),tuple(b[::2])]))
  boundary[edge].append((k,a,b))
def incidence(k,a,b):
 # At a clockwise outline the interior normal is (deltaV,-deltaU).
 da,db,_=plane[k]
 return da*(b[2]-a[2])-db*(b[0]-a[0])
edges=[];outside=0
for (a,b),rows in sorted(boundary.items()):
 k,p,q=rows[0]
 link=dict(start=p,end=q,face=k)
 if len(rows)==1:
  category='stackExterior' if k=='stack'else 'eave'if abs(p[1]-q[1])<.00001 else 'rake'
  outside+=math.dist(a,b)
 else:
  assert len(rows)==2
  n,f,g=rows[1]
  assert p[::2]==g[::2] and q[::2]==f[::2]
  if p[1]==g[1] and q[1]==f[1]:
   t,u=incidence(k,p,q),incidence(n,f,g)
   category='seam'if plane[k]==plane[n]else 'ridge'if max(t,u)<0 else 'valley'if min(t,u)>0 else 'fold'
   link['other']=n
  else:
   if p[1]+q[1]<f[1]+g[1]:
    k,p,q,n,f,g=n,f,g,k,p,q
   assert p[1]>=g[1] and q[1]>=f[1],(k,n,p,q,f,g)
   link=dict(start=p,end=q,face=k,other=n,lowerStart=g,lowerEnd=f)
   category='stackJoint'if k=='stack'else 'overlapEdge'
 edges.append(dict(kind=category,**link))
assert abs(cover.length-outside)<.0001,(cover.length,outside)
def tris(rows):
 return np.array([[row['positions'][i] for i in tri]for row in rows for tri in row['triangles']])
def project(rows):
 q=tris(rows)
 q[:,:,[0,2]]=xyz(q[:,:,[0,2]]);q[:,:,1]+=base
 return q.astype('float32').astype(float)
top=project(sections.values())
under=project(extra)
assert np.cross(top[:,1]-top[:,0],top[:,2]-top[:,0])[:,1].min()>1.e-6
flat=sh.polygons(top[:,:,[0,2]]);full=sh.union_all(flat)
assert full.geom_type=='Polygon' and not full.interiors
assert abs(sh.area(flat).sum()-full.area)<1.e-7
source=sh.Polygon(survey['STRUCTURES']['4591']['xz'])
assert source.difference(full).area<.001

eligible=(cls==1)&(last==1)&(Y>2.5)&sh.contains_xy(footprint,U,V)
# score all eligible returns in the original ring, without suppressing outliers or excluding stack.
def projected():
 p=Path(packet['source'])/'Unity/Assets/Resources/Cherry.bytes'
 assert hashlib.sha256(p.read_bytes()).hexdigest()==packet['cherryHash']
 mesh=np.memmap(p,dtype='<f4',offset=76,mode='r').reshape(2,-1,3,3)[0]
 b=mesh[(abs(mesh[:,0,0]-origin[0])<28)&(abs(mesh[:,0,2]-origin[1])<28)&(mesh[:,:,1].min(1)>base+2.3)].astype(float)
 return tops(b, XZ,base)
def tops(b,xy,datum=0):
 n=np.cross(b[:,1]-b[:,0],b[:,2]-b[:,0])
 mask=abs(n[:,1])>.000001
 b,n=b[mask],n[mask]
 k,j=sh.STRtree(sh.polygons(b[:,:,[0,2]])).query(sh.points(xy),predicate='intersects')
 ys=b[j,0,1]-datum-np.sum((xy[k]-b[j,0][:,[0,2]])*n[j][:,[0,2]],axis=1)/n[j,1]
 observed=np.full(len(xy),-np.inf)
 np.maximum.at(observed,k,ys)
 return observed
def score(hits,sample):
 d=abs(hits[sample]-Y[sample]);blanks=int(np.isinf(d).sum());d=d[np.isfinite(d)]
 return dict(hits=len(d),missing=blanks,median=float(np.median(d)),p90=float(np.percentile(d,90)),over25cm=int((d>.25).sum()))
def impacts(current,trial):
 common=np.isfinite(current)&np.isfinite(trial)&eligible
 report={}
 for name,test in {'all':eligible,'common':common,'garage':common&(U<L)&(V>gm),
    'front':common&(U>=L)&(V>0),'frontStep':common&(V>=e['highFront'])&(U>=L)&(U<=sr),
    'newStepInterior':common&rightHits,'back':common&(V<mm)&(U>L)}.items():
   report[name]=dict(old=score(current,test),candidate=score(trial,test))
 return report

# Support cut-lines. Keep every footprint corner and put all inferred
# cheek walls ABOVE a measured lower roof, never into collision geometry.
families={
 'main':['main.rear','main.front','mainCross.left','mainCross.right','backCross.left','backCross.right'],
 'garage':['garage.rear','garage.front','garageCross.left','garageCross.right'],
 'step':['step.left','step.right']}
def planeAt(group,p):
 if group in plane or group is None:return group
 pair=lambda stem:min([stem+'.left',stem+'.right'],key=lambda n:at(n,*p))
 highest=lambda l,r:max([l,r],key=lambda n:at(n,*p))
 if group=='step':return pair('step')
 if group=='garage':
  return 'garage.rear' if p[1]<gm else highest('garage.front',pair('garageCross'))
 if p[1]<mm:return highest('main.rear',pair('backCross'))
 return highest('main.front',pair('mainCross'))
def support(label,A,B,high,low=None):
 A,B=np.asarray(A),np.asarray(B);ts=[0.,1.]
 for group in [high,low]:
  candidates=families.get(group,[])
  for i,key in enumerate(candidates):
   for other in candidates[:i]:
    l=at(key,*A)-at(other,*A);r=at(key,*B)-at(other,*B)
    if l*r<0:ts.append(l/(l-r))
 cuts=[]
 for p,q in zip(sorted(set(ts)),sorted(set(ts))[1:]):
  a=A+p*(B-A);b=A+q*(B-A)
  if np.linalg.norm(a-b)<1e-7:continue
  middle=(a+b)/2
  upper=planeAt(high,middle);lower=planeAt(low,middle)
  if cuts and [upper,lower]==cuts[-1][:2]:cuts[-1][3]=b
  else:cuts.append([upper,lower,a,b])
 output=[]
 for h,k,a,b in cuts:
  top=[at(h,*p)for p in [a,b]]
  bottom=[at(k,*p)for p in [a,b]]if k else None
  if bottom:assert min(np.array(top)-bottom)>-.00001,(label,h,k,top,bottom)
  output.append(dict(high=h,low=k,uv=[a.tolist(),b.tolist()],upperY=top,lowerY=bottom))
 return dict(name=label,spans=output)
corners={i:group for group,ids in {
 'backLow':[21,0,1],'main':[2,3,7,13,17,18,19,20],'stack':[4,5,6],
 'frontLow':[8,9,10,11],'step':[12],'garage':[14,15,16]}.items()for i in ids}
walls=[support('ring'+str(i),p,R[(i+1)%len(R)],corners[i])for i,p in enumerate(R)]
assert len(walls)==22
zMid=e['highFront'];zT=(zMid-R[13,1])/(R[14,1]-R[13,1])
atStep=R[13]+zT*(R[14]-R[13])
walls[13]['spans']=support('',R[13],atStep,'step')['spans']+support('',atStep,R[14],'main')['spans']
# Upper returns: inferred from distinct heights on either side. Keep a
# small rake beyond each unobserved wall, recorded explicitly here.
highX=upperR-.24;highV=e['highFront']-.24
q1=[highX,R[8,1]];q2=[highX,highV];q3=[R[12,0],highV];q4=[sx,highV]
rear=[R[21,0],R[2,1]]
joins=[
 support('party',R[14],R[17],'main','garage'),
 support('rearJamb',R[21],rear,'main','backLow'),
 support('rearReturn',rear,R[2],'main','backLow'),
 support('upperFront',R[8],q1,'main','frontLow'),
 support('upperCheek',q1,q2,'main','frontLow'),
 support('upperGable',q2,q3,'main','frontLow'),
 support('lowerGableTie',q3,q4,'main','step'),
 support('lowerCheek',q3,R[12],'step','frontLow'),
 support('stackFace',R[7],[10.845,R[7,1]],'stack','main'),
 support('stackBack',[10.845,R[7,1]],[10.845,R[4,1]],'stack','main'),
 support('stackReturn',[10.845,R[4,1]],R[4],'stack','main')]
# Check projections of every declared support station. A support may
# meet one of the deliberately hidden laps, hence check both layers.
underByPlane={k:sh.union_all([p]+[g for name,g in laps if name==k])for k,p in body.items()}
margins=[]
for row in walls+joins:
 for seg in row['spans']:
  for key in ('high','low'):
   if seg[key] is None:continue
   line=sh.LineString(seg['uv'])
   exposed=line.difference(underByPlane[seg[key]].buffer(.0001))
   if exposed.length>.0001:margins.append([row['name'],key,seg[key],round(exposed.length,5),sh.to_wkt(exposed,rounding_precision=4)])

assert not margins,margins
# At each corner the incoming/outgoing support intervals must cancel,
# including the split from front gable to the lower canopy.
posts=defaultdict(list)
for item in walls+joins:
 for seg in item['spans']:
  for i,pos in enumerate(seg['uv']):
   key=tuple(np.round(pos,7));lo=seg['lowerY'][i]if seg['low'] else -4.
   posts[key].append((lo,seg['upperY'][i],1 if i==0 else -1))
for corner,intervals in posts.items():
 values=sorted({x for start,end,sign in intervals for x in (start,end)})
 for a,b in zip(values,values[1:]):
  if b-a<1e-5:continue
  assert sum(sign for start,end,sign in intervals if start<(a+b)/2<end)==0,(corner,intervals)
assert np.cross(under[:,1]-under[:,0],under[:,2]-under[:,0])[:,1].min()>1.e-6
assert all(abs(body[k].intersection(g).area)<1e-6 for k,g in laps)
for name,g in laps:
 for k,high in body.items():
  overlap=g.intersection(high)
  if overlap.area<.00001:continue
  q=sh.get_coordinates(overlap)
  delta=at(k,*q.T)-at(name,*q.T)
  assert delta.min()>-.00001 and delta.mean()>.02,(name,k,overlap,delta)

# The exact street edge is surveyed. Bay width and door width are inherited
# or visual estimates only. Probe the existing game grade to avoid a
# floating threshold when the detailed trim is designed.
def gradeAt(points):
 paths=Path(packet['source']).resolve()
 fn=(paths/'scripts/graded-height.mjs').as_uri()
 src=f"""import {{height}} from '{fn}'
console.log(JSON.stringify(({json.dumps(xyz(points).tolist())}).map(([x,z])=>height(x,z))))"""
 import os
 env={**os.environ,'AMHERST_GRADE_INPUT':str(paths/'Unity/Assets/StreamingAssets/Amherst/grading.bin')}
 return np.asarray(json.loads(subprocess.check_output(['node','--input-type=module','-e',src],env=env)))-base
sill=ref['sill']
garageCenter=np.asarray(sill['center']['uv'][0]);openingWidth=sill['retainOpeningWidth']
vec=np.diff(sill['ends'],axis=0)[0];vec/=np.linalg.norm(vec)
pan=garageCenter+np.linspace(-.5,.5,17)[:,None]*openingWidth*vec
axis=np.asarray(ref['physical']['paths']['6409']['nearestEnd']['uv'][0])
toe=axis+np.array([0.,.72])
w=sh.Polygon(survey['SWALK']['2454']['uv'])
testPad=sh.box(axis[0]-.695,axis[1],axis[0]+.695,toe[1])
assert testPad.difference(w.buffer(.001)).area<.001
light=np.array(survey['INFRA']['4700']['uv'][0])
g=gradeAt(np.vstack((pan,axis,toe,light)))
front=dict(garage=dict(wallEdge=14,bearing=sill['garageBearing'],center=garageCenter.tolist(),
  sampledDriveEdge=np.column_stack((pan,g[:len(pan)]+.026)).round(7).tolist(),openingWidth=openingWidth,
  minimumGableHeight=min(at(planeAt('garage',p),*p)for p in pan)),
 entry=dict(wallEdge=10,axis=axis.tolist(),pavedGradeAtAxis=g[-3]+.036,
   landingStudy=dict(uv=ring(testPad),walkToe=g[-2]+.036,proposedTop=.88,rise=.88-g[-2]-.036),
   headerLimit=at('frontLow',*axis)),
 lamp=dict(uv=light.tolist(),ground=g[-1],observedHeights=ref['supplement']['light4700']['samples']),
 stack=dict(observed=int(chimney.sum()),median=float(np.median(Y[chimney]))))
stats=impacts(projected(),tops(top,XZ,base))
def evidence(k,mask):
 y=at(k,U[mask],V[mask])
 return dict(n=int(mask.sum()),median=float(np.median(abs(y-Y[mask]))),points=np.column_stack([U[mask],V[mask],Y[mask]]).round(4).tolist())
counts={name:sum(e['kind']==name for e in edges)for name in sorted(set(e['kind']for e in edges))}
report=dict(topTriangles=len(top),underTriangles=len(under),projectedArea=full.area,
    uncoveredArea=source.difference(full).area,coverageOverlap=float(sh.area(flat).sum()-full.area),
    edgeCounts=counts,verticalJunctions=len(posts),bearing=angle,
    wallSpans=sum(len(row['spans'])for row in walls),joinSpans=sum(len(row['spans'])for row in joins),
    heightComparison=stats)
assert counts['ridge']==counts['valley']==6
assert stats['common']['candidate']['median']<.07 and stats['all']['candidate']['missing']==0
output=dict(source='plan.json/4591',record=ref['record'],townStructure=4591,origin=origin.tolist(),
 datum=base,yaw=angle,outline=R.tolist(),plane=plane,extents=extents,
 sections=sections,tucks=extra,edges=edges,walls=walls,joins=joins,front=front,
 newEvidence={k:evidence(k,m)for k,m in [('step.left',leftHits),('step.right',rightHits)]},report=report)
# EMIT RESULT
print(json.dumps(output,separators=(',',':'),allow_nan=False))

