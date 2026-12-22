"""Recover street-facing pole and lamp sites from the Amherst landbase.
The source points never snap to the road. Existing locations take precedence.
Run after the native world, street paint, driveway and walk layers are baked.
"""
from amherst_2009 import read,s,np,Path
from collections import Counter,defaultdict
import subprocess,json,zlib,math,struct
root=Path('Unity/Assets/StreamingAssets/Amherst')
report=Path('output/wayside-study')
report.mkdir(exist_ok=True,parents=True)
def data(p):return json.loads(Path(p).read_bytes())
def near(tree,geom,d):return bool(len(tree.query(geom,'dwithin',distance=d)))
def union(gs):return s.union_all(gs,grid_size=.022)
def solid(a,b,w,l,t,poly,*args):
    if poly and len(poly)>=6:return s.Polygon(np.array(poly).reshape(-1,2)).buffer(0)
    c,h=math.cos(t),math.sin(t)
    return s.Polygon([(a+i*c-j*h,b+i*h+j*c) for i,j in
                      [(-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2)]])
# Constant and variable widths use the same field as the road compiler.
roads=json.loads(subprocess.check_output(['node','scripts/apron-roads.mjs']))
paths=[];labels=[];bed=[]
for serial,name,kind,registered,path in roads:
    for a,b in zip(path,path[1:]):
        if a[:2]==b[:2]:continue
        line=s.LineString([a[:2],b[:2]])
        if kind>=1 and name:
            labels.append(name);paths.append(line)
        if abs(a[2]-b[2])<.015:bed.append(line.buffer(max(a[2],b[2]),8))
        else:bed.append(s.union(s.Point(a[:2]).buffer(a[2],9),s.Point(b[:2]).buffer(b[2],9)).convex_hull)
streets=s.STRtree(paths);pavement=s.STRtree(bed)
rules=data('Unity/Assets/Resources/RoadRules.json')
posts=s.STRtree([s.Point(q[:2])for k in ['signs','marker','bars']for q in rules[k]])
walk=s.STRtree([s.Polygon(p,h) for _,(p,*h) in data('src/public-walks.json')])
# Exclude recent construction, campuses with separate terrain overlays, and
# project areas having more precise authored utilities or signal equipment.
reserve=s.STRtree([s.box(*b) for b in [
 (-742,1073,6,1919),(-1650,-384,-662,423),(-203,817,321,1330),
 (71,404,410,724),(32,170,290,409),(-483,-3264,34,-2752),
 (-190,-2202,236,-1948),(-268,1930,41,2408),(461,-1262,905,-864),
 (-1348,-2354,-1285,-2262),(-795,-2700,-710,-2580),(-84,1283,257,1431),
 (-391,898,-310,982),(-721,-2807,-418,-2490),(-321,-1918,-55,-1680)]])
# Dedicated areas can extend across a tile boundary.
fronts=data('src/pleasant-fronts.json')
old=data('src/lane-fronts.json')['hardware']+fronts['poles']
skip={q[0] for q in old}
custom=s.STRtree([s.Point(a[2:4])for a in old])
counts=Counter();candidates=[]
for fid,kind,g in read('INFRA',(-4500,11000,6000,-6200)):
    if kind not in ('LIGHT','POLE','POLE-LT'):continue
    counts['survey']+=1
    x,z=np.round(g.centroid.coords[0],3);p=s.Point(x,z)
    ix=streets.nearest(p)
    name=labels[ix];line=paths[ix];d=line.distance(p)
    # An interior parking, campus or athletic-field light can be close
    # to a road as well. Retain a narrower band for freestanding lights.
    if d>(9.9 if kind=='LIGHT' else 13.4) or d<3.48:continue
    gap=p.distance(bed[pavement.nearest(p)])
    if gap<1.22 or gap>(4.85 if kind=='LIGHT' else 7.15):continue
    if name in ['East Pleasant Street','Cherry Lane','Sheerman Lane','Emily Lane','Weaver Circle'] and -2552<z< -957:continue
    if fid in skip or near(custom,p,8) or near(reserve,p,.8):continue
    if near(posts,p,3.4) or near(walk,p,.54):continue
    q=line.interpolate(line.project(p))
    yaw=math.atan2(q.y-z,q.x-x)
    candidates.append([fid,kind,x,z,round(yaw,6),name])
counts['byRoad']=len(candidates)
print('street sites',counts,flush=True)
def cell(x,z):return math.floor(x/144),math.floor(z/144)
tiles=set((i+dx,j+dz) for _,_,x,z,*_ in candidates for i,j in [cell(x,z)]
          for dx in (-1,0,1) for dz in (-1,0,1))
# Extract all extant facades, small objects, elevated walks, tree records
# and tall, narrow mesh faces (lamps, poles, fence posts) from real blocks.
solids=[];houses=[];tall=set();trees=[];foot=[]
with (root/'world.bin').open('rb') as f:
    idx=data(root/'index.bin')
    for i,j in sorted(tiles):
        key=f'{i},{j}'
        if key not in idx:continue
        offset,length,_=idx[key]
        f.seek(offset);page=zlib.decompress(f.read(length))
        at=4+struct.unpack_from('<I',page)[0]
        items,boxes,*_=json.loads(page[4:at])
        for row in boxes:
            ob=solid(*row)
            if ob.is_empty:continue
            solids.append(ob)
            if ob.area>8:houses.append(ob)
        for kind,x,y,z,t,w,h,l,*_ in items:
            if 6<=kind<24:trees.append(s.Point(x,z))
            elif 44<=kind<50:solids.append(solid(x,z,2.21,5.33,t,[]))
        mesh=np.frombuffer(page,dtype='<f4',offset=at+288*288*4).reshape(2,-1,3,3)
        if not mesh.shape[1]:continue
        a=mesh[0];dy=np.ptp(a[:,:,1],axis=1)
        verts=a[dy>1.46]
        if len(verts):
            narrow=verts[(np.ptp(verts[:,:,0],axis=1)<.47)&(np.ptp(verts[:,:,2],axis=1)<.47)]
            for x,y,z in np.mean(narrow,axis=1):
                tall.add((round(float(x)*2)*.5,round(float(z)*2)*.5))
        m=a[np.isin(mesh[1,:,0,0],[-6,-7,-17,-18,-19,-30])][:,:,[0,2]]
        if len(m):
            tris=s.polygons(m)
            foot.extend(tris[s.area(tris)>.004])
objects=s.STRtree(solids);built=s.STRtree(houses);vertical=s.STRtree([s.Point(p) for p in sorted(tall)])
green=s.STRtree(trees);raised=s.STRtree(foot)
print('tiles',len(tiles),'obstacles',len(solids),'tall',len(tall),'tree anchors',len(trees),'walk triangles',len(foot),flush=True)
# The final driveway and parking raster includes most service aprons. A
# stripe of grass on a triangular refuge does not qualify as a verge.
masks={}
with (root/'aprons.bin').open('rb') as f:
    assert f.read(4)==b'YRD1'
    while header:=f.read(8):
        i,j,n=struct.unpack('<hhI',header)
        masks[i,j]=f.read(n)
def blocked(x,z):
    i,j=cell(x,z)
    if (i,j) not in masks:return False
    buf=zlib.decompress(masks[i,j],-15)
    a=int(2*(x-144*i))+1;b=int(2*(z-144*j))+1
    part=np.frombuffer(buf,dtype='u1').reshape(290,290,4)[b-1:b+2,a-1:a+2]
    return np.any(part[:,:,0]>=71) or np.any(part[:,:,1:]>=95)
# Group by neighborhood for repeated comparisons. Keep extant lights first.
accepted=[];buckets=defaultdict(list)
for row in sorted(candidates,key=lambda q:({'POLE-LT':0,'POLE':1,'LIGHT':2}[q[1]],q[0])):
    fid,kind,x,z,yaw,name=row;p=s.Point(x,z)
    if near(vertical,p,5.85):counts['oldPost']+=1;continue
    if near(raised,p,.54) or near(objects,p,.93) or near(built,p,2.1) or near(green,p,2.6):counts['conflict']+=1;continue
    if blocked(x,z):counts['paved']+=1;continue
    i,j=int(x//16),int(z//16)
    if any(math.dist((x,z),q)<10.55 for dx in (-1,0,1) for dz in (-1,0,1) for q in buckets[i+dx,j+dz]):
        counts['nearby']+=1;continue
    buckets[i,j].append((x,z));accepted.append(row)
accepted.sort()
print('accepted',len(accepted),counts,Counter(row[1] for row in accepted))
# Connect only facing poles on the same side of a named street, with no
# plausible roof conflicts. Actual wire routing isn't in the landbase.
ps=[row for row in accepted if row[1]!='LIGHT']
t=s.STRtree([s.Point(row[2:4]) for row in ps])
links=[]
for i,u in enumerate(ps):
    for j in sorted(t.query(t.geometries[i],'dwithin',distance=66)):
        if j<=i:continue
        v=ps[j];dx=v[2]-u[2];dz=v[3]-u[3];d=math.hypot(dx,dz)
        if u[5]!=v[5] or d<14 or math.cos(u[4]-v[4])<.83:continue
        if any(abs(dx*math.cos(q[4])+dz*math.sin(q[4]))>.38*d for q in (u,v)):continue
        ray=s.LineString([u[2:4],v[2:4]])
        if near(built,ray,2.3) or near(reserve,ray,1.2) or near(vertical,ray,2.25):continue
        # An entrance may separate poles that continue along the same
        # shoulder. Only allow short transverse crossings, never runs
        # down the travel lane or diagonally through a junction.
        if near(pavement,ray,.22):
            hit=pavement.query(ray,'intersects')
            if len(hit) and ray.intersection(union(pavement.geometries[hit])).length>12.5:continue
            if any(abs(dx*math.cos(q[4])+dz*math.sin(q[4]))>.22*d for q in (u,v)):continue
            if near(posts,ray,2.1):continue
        side=1 if dz*math.cos(u[4])>dx*math.sin(u[4]) else -1
        links.append((d,u[0],v[0],side))
spans=[];used=set()
for d,a,b,side in sorted(links):
    if (a,side) in used or (b,-side) in used:continue
    used.update(((a,side),(b,-side)));spans.append([a,b])
def dump(p,v):Path(p).write_text(json.dumps(v,separators=(',',':'),ensure_ascii=False)+'\n')
dump('src/wayside.json',dict(sites=accepted,spans=sorted(spans)))
record=dict(counts=counts,types=Counter(r[1] for r in accepted),length=len(spans),streets=Counter(r[5] for r in accepted))
dump(report/'survey.json',record)
print('spans',len(spans),'streets',len(record['streets']),record['streets'].most_common(15))
