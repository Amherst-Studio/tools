"""Amherst's 2009 photogrammetric pavement boundaries -> local metric road offsets.
Run from the repository root. Requires pyogrio, shapely 2, pyproj and numpy.
The browser's map and the OSM topology remain unchanged.
"""
import hashlib, json, math, os, subprocess
from pathlib import Path
import numpy as np
import shapely as s
from shapely.ops import substring
import pyproj
import pyogrio as o
root=Path('.cache/alignment')
root.mkdir(parents=True,exist_ok=True)
source='8ac63f8b93674729b2c7c0a3bb53ac39'
digest='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff'
lpk=root/'Amherst_MA_Basemap_2009.lpk'
if not lpk.exists():
    subprocess.run(['curl','-fsSL','--max-time','90','--retry','2',
        'https://www.arcgis.com/sharing/rest/content/items/'+source+'/data','-o',str(lpk)],check=True)
if hashlib.sha256(lpk.read_bytes()).hexdigest()!=digest:raise ValueError('Review changed Amherst data')
file='/vsizip/{'+str(lpk.absolute())+'}/data/TOA_2009_Landbase.gdb'
proj=pyproj.Transformer.from_crs(2249,4326,always_xy=True)
def local(a):
    x,z=proj.transform(a[:,0],a[:,1])
    return np.column_stack(((x+72.515)*82350,(42.39-z)*111090))
def feet(x,z):return proj.transform(x/82350-72.515,42.39-z/111090,direction='INVERSE')
box=s.box(-80,-1750,800,-955)
def read(name):
    bbox=(*feet(-120,-900),*feet(830,-1790))
    meta,ids,records,(types,)=o.raw.read(file,layer='TOA09_'+name,columns=['TYPE'],bbox=bbox,return_fids=True,force_2d=True)
    if 'Massachusetts Mainland (ftUS)' not in meta['crs']:raise ValueError(meta['crs'])
    features=s.transform(s.from_wkb(records),local)
    for fid,t,g in zip(ids,types,features):
        if not g.intersects(box):continue
        yield int(fid),t,s.intersection(g if g.is_valid else g.buffer(0),box)
pavement=s.union_all([g for fid,t,g in read('ROAD') if t=='RD-PAV'])
roads=[x for x in json.load(open('src/map.json'))['roads']if x[1]>=0]
limits={717:(56,85),684:(0,25),965:(0,21),995:(0,26)}
# No evidence forces a change at the island, the western divided
# section or the intersection with East Pleasant. Lock all those ties.
paths={i:np.array(roads[i][2]).reshape(-1,2) for i in limits}
ends={tuple(p)for i,(lo,hi)in limits.items()for p in paths[i][[lo,hi]]}
junctions=[(717,58,965,0),(717,82,995,26),(684,24,995,0)]
for i,k,b,j in junctions:
    assert np.array_equal(paths[i][k],paths[b][j])
    ends.discard(tuple(paths[i][k]))
# Weaver Circle loops back onto its second node. Fit that node once.
ends.discard(tuple(paths[965][1]))
keys={}
for i,(lo,hi)in limits.items():
    for p in paths[i][lo:hi+1]:
        if tuple(p) not in ends:keys.setdefault(tuple(p),len(keys))
N=2*len(keys)
mats=[];targets=[];weights=[]
def constraint(terms,y,weight):
    a=np.zeros(N)
    for p,v in terms:
        k=keys.get(tuple(p))
        if k is not None:a[2*k:2*k+2]+=v
    if a.any():mats.append(a);targets.append(y);weights.append(weight)
def measurements(i):
    lo,hi=limits[i]
    p=paths[i][lo:hi+1]
    length=np.linalg.norm(np.diff(p,axis=0),axis=1)
    dist=np.r_[0,np.cumsum(length)]
    q=np.arange(.5,dist[-1],1.)
    k=np.searchsorted(dist,q)-1
    t=(q-dist[k])/length[k]
    ln=s.LineString(p)
    def position(u):return s.get_coordinates(s.line_interpolate_point(ln,np.maximum(0,u)))
    a=position(q);v=position(q+3)-position(q-3)
    normal=v[:,[1,0]]*[-1,1]/np.linalg.norm(v,axis=1)[:,None]
    cross=s.linestrings(np.stack([a-10*normal,a+10*normal],1))
    slices=s.intersection(pavement,cross)
    blocked=np.zeros(len(q),dtype=bool)
    for r,n,h,j in junctions:
        if r==i or h==i:blocked|=abs(q-dist[(n if r==i else j)-lo])<(15.5 if r==i else 14)
    minW,maxW={717:(6.5,8.1),684:(7.9,9.6),965:(6.1,7.1),995:(6.8,9.4)}[i]
    for n,(line,index)in enumerate(zip(slices,k)):
        if blocked[n] or line.geom_type!='LineString' or not minW<line.length<maxW:continue
        offset=np.dot(np.array(line.interpolate(.5,normalized=True).coords[0])-a[n],normal[n])
        if abs(offset)>2.75:continue
        yield n,index+lo,t[n],normal[n],offset,line.length,a[n]
samples={i:list(measurements(i)) for i in limits}
for i,items in samples.items():
    for n,k,t,unit,delta,w,pt in items:
        if n%4==0:continue  # reserve every fourth station for evaluation
        constraint([(paths[i][k],(1-t)*unit),(paths[i][k+1],t*unit)],delta,1)
count=len(mats)
for p in keys:
    for e in np.eye(2):constraint([(p,e)],0,.09)
# Penalize displacement curvature, not the actual curvature of the street.
for i,(lo,hi) in limits.items():
    p=paths[i]
    for j in range(lo+1,hi):
        a=np.linalg.norm(p[j]-p[j-1]);b=np.linalg.norm(p[j+1]-p[j])
        for e in np.eye(2):
            constraint([(p[j-1],e/a),(p[j],-e*(1/a+1/b)),(p[j+1],e/b)],0,155)
    for j in range(lo,hi):
        for e in np.eye(2):
            constraint([(p[j],e),(p[j+1],-e)],0,1.8/np.linalg.norm(p[j+1]-p[j]))
A=np.array(mats);Y=np.array(targets);base=np.sqrt(weights);weight=base.copy()
for _ in range(6):
    X=np.linalg.lstsq(A*weight[:,None],Y*weight,rcond=None)[0]
    weight[:count]=base[:count]*np.minimum(1,.31/np.maximum(abs((A@X-Y)[:count]),.0001))**.5
movements={p:np.round(X[k*2:k*2+2],3) for p,k in keys.items()}
def adjusted(p):return p+movements.get(tuple(p),np.zeros(2))
def rounded(a):return np.round(np.asarray(a),3).tolist()
def points(g):return rounded(s.get_coordinates(g))
def report(e):return dict(zip(['median','p95','max'],rounded(np.quantile(abs(np.array(e)),[.5,.95,1]))))
out={'source':source,'sha256':digest,'steps':[], 'sections':[], 'nodes':[], 'profiles':{}}
for p,v in movements.items():
    if np.linalg.norm(v)>2.8:raise ValueError((p,v))
    out['steps'].append(rounded([*p,*adjusted(np.array(p))]))
for i,k,b,j in junctions:
    pt=paths[i][k];out['nodes'].append([i,b,*rounded(pt),*rounded(adjusted(pt))])
    print('Joint',i,b,pt,rounded(adjusted(pt)))
for i,items in samples.items():
    p=paths[i]
    distances=[]
    for n,k,t,e,d,w,pt in items:
        fitted=adjusted(p[k])*(1-t)+adjusted(p[k+1])*t
        if n%4==0:distances.append([*rounded(pt),*rounded(e),round(float(d),4),round(w,3),round(float(d-np.dot(fitted-pt,e)),4)])
    out['sections'].append([i,*limits[i],distances])
    print(i,len(items),len(distances),report([d[4] for d in distances]),report([d[-1] for d in distances]))
    if i==965:
        ring=float(np.median([w for n,k,t,e,d,w,pt in items if k>1]))
        out['profiles'][str(i)]=[6.706]+[round(ring,3)]*(len(p)-1)
        continue
    if i!=995:continue
    lo,hi=limits[i]
    q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p[lo:hi+1],axis=0),axis=1))]
    out['profiles'][str(i)]=rounded([np.median([w for n,k,t,e,d,w,pt in items if abs(n+.5-s)<max(24,15+min(abs(v[0]+.5-s) for v in items))]) for s in q])
print('Offsets',report([np.linalg.norm(d)for d in movements.values()]))
print('Emily widths',out['profiles']['995'])
(root/'progress.json').write_text(json.dumps(out))
Path('src/cherry-registration.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
# Trace each complete curve between two curb tangency windows on the
# same photographed boundary, with no interpolation across a side street.
def edge_between(a,b):
    candidates=s.get_parts(s.boundary(pavement))
    ring=min(candidates,key=lambda k:k.distance(s.Point(a))+k.distance(s.Point(b)))
    u=ring.project(s.Point(a));v=ring.project(s.Point(b))
    def chain(u,v):
        if abs(v-u)<ring.length/2:return substring(ring,u,v)
        if u<v:return s.reverse(chain(v,u))
        return s.LineString(list(substring(ring,u,ring.length).coords)[:-1]+list(substring(ring,0,v).coords))
    path=chain(u,v)
    if path.length>40:raise ValueError('Review road corner')
    return path
info=[]
for index,(a,b) in enumerate([((250,-1426),(266,-1437)),((272,-1433),(281,-1421)),((529,-1136),(529,-1151)),((551,-1134),(536,-1133)),((267,-1283),(260,-1292)),((287,-1288),(276,-1280))]):
    shape=edge_between(a,b)
    print('Corner',index,round(shape.length,2),len(shape.coords),points(shape)[0],points(shape)[-1])
    info.append(points(shape))
Path('src/cherry-returns.json').write_text(json.dumps(info,separators=(',',':'))+'\n')
# The town's sidewalk polygons already break at the 2009 driveways.
# Join the short end faces to our current driveway aprons, then clip
# against today's placement of the houses, wider drives, and road turns.
limits=json.loads(subprocess.check_output(['node','scripts/valley-limits.mjs']))
def polys(g):
    for t in s.get_parts(g):
        if t.geom_type=='Polygon' and t.area>.002:yield t
lines=[]
for line in limits['lanes']:
    for (x,z,r),(a,b,d) in zip(line,line[1:]):
        lines.append(s.convex_hull(s.union(s.Point(x,z).buffer(r,quad_segs=14),s.Point(a,b).buffer(d,quad_segs=14))))
lanes=s.union_all(lines+[s.Polygon(np.array(v).reshape(-1,2)).buffer(0)for v in limits['corners']])
roadsafe=lanes.buffer(.21)
aprons=s.union_all([s.Polygon(v).buffer(0)for v in limits['aprons']]).difference(lanes)
center=s.union_all([s.LineString(np.array(v)[:,:2]) for v in limits['lanes']])
# Short openings in the old SWALK layer mark old apron positions. Bridge
# only pairs along the same side, with a check against every lane edge.
# Construct a short trapezoid from the two facing ends, then cut *current*
# driveways out of the continuous surface. Never span a travel lane.
from shapely.ops import nearest_points
features={fid:g for fid,t,g in read('SWALK') if t=='BITUMINOUS' and g.distance(center)<=11}
ids=list(features)
assert len(ids)==25
components=list(features.values())
joins=[]
for i,p in features.items():
    for j,q in features.items():
        if j<=i or p.distance(q)>7.3:continue
        x,y=nearest_points(p,q)
        if p.distance(q)<2:raise ValueError('Unexpected sidewalk layout')
        a,b=p.intersection(x.buffer(2.6)),q.intersection(y.buffer(2.6))
        link=s.convex_hull(s.union(a,b))
        if link.intersects(roadsafe):raise ValueError(('Review lane',i,j))
        joins.append([i,j,points(s.LineString([x,y]))])
        components.append(link)
assert len(joins)==22,len(joins)
field=s.union_all(components).difference(aprons).difference(roadsafe)
walks=[];painted=[]
for a in sorted(polys(field),key=lambda g:g.bounds):
    if a.area<.20:continue
    fid=max(ids,key=lambda f:a.intersection(features[f]).area)
    walks.append([fid,points(a.exterior),[points(h) for h in a.interiors]])
    painted.append(a)
field=s.union_all(painted)
for i,j,pts in joins:
    if not s.union(field,aprons).buffer(.01).covers(s.LineString(pts)):
        raise ValueError(('Unconnected',i,j))
print('Walks',len(ids),len(walks),round(field.area,2),round(field.length),'joins',len(joins))
hardware=[]
for fid,t,g in read('INFRA'):
    if t not in ('LIGHT','POLE','POLE-LT','ELEC_BOX') or g.distance(center)>11:continue
    if g.distance(lanes)<.41 or g.distance(aprons)<.22:
        print('Obstructed',fid,t,points(g)[0]);continue
    hardware.append([fid,t,*points(g)[0]])
print('Infrastructure',len(hardware))
plan={'source':source,'records':ids,'joins':joins,'walks':walks,'hardware':hardware}
Path('src/lane-fronts.json').write_text(json.dumps(plan,separators=(',',':'))+'\n')
# The two roadside runs and the edge of the walk east of Weaver.
# FIDs are stable only for the pinned geodatabase.
lines=[]
for layer,kind,keep in [('FENCE','GUARDRAIL',{1906,1907,1969}),('WALL','RETWALL',{1138})]:
    for fid,t,g in read(layer):
        if fid not in keep:continue
        assert t==kind and g.geom_type=='LineString'
        assert g.distance(lanes)>.45 and g.distance(aprons)>4 and g.distance(field)>.2
        lines.append([fid,kind,points(g)])
assert len(lines)==4
Path('src/cherry-rails.json').write_text(json.dumps({'source':source,'lines':lines},separators=(',',':'))+'\n')
