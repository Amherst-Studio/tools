"""Join the 2009 landbase to the native road pack. No owner or parcel data.
Use the Shapely 2.2 environment used for register-valley.py. The retained
polygons are local metres, with X east and Z south. The source street graph,
its driveable widths and the elevation solver stay unchanged.
"""
import json,subprocess,collections
from amherst_2009 import *
report=Path('output/apron-study')
report.mkdir(parents=True,exist_ok=True)
box=(-4500,11000,6000,-6200)
data=json.loads(subprocess.check_output(['node','scripts/apron-roads.mjs']))
segments=[]
junctions=collections.defaultdict(list)
for idx,name,t,profile,pts in data:
    for a,b in zip(pts,pts[1:]):
        if a[:2]==b[:2]:continue
        line=s.LineString([a[:2],b[:2]])
        n=len(segments)
        segments.append((idx,name,t,profile,line,a[2],b[2]))
        for p in (a,b):junctions[tuple(p[:2])].append(n)
lines=np.array([q[4] for q in segments])
roads=s.STRtree(lines)
half=np.array([max(q[5:]) for q in segments])
def bed(k):
    line=lines[k]
    a,b=segments[k][5:]
    if abs(a-b)<.015:return line.buffer(max(a,b),12)
    return s.union(s.Point(line.coords[0]).buffer(a,12),s.Point(line.coords[1]).buffer(b,12)).convex_hull
def union(rows):
    return s.union_all(list(rows),grid_size=.008)
# Index the individual segments instead of repeating intersections against
# the town's single 1.75 km² street polygon for every apron.
official=[g for i,t,g in read('ROAD',box) if t=='RD-PAV']
s.prepare(official)
edges=[]
for p in s.get_parts(official):
    for ring in s.get_rings(p):
        a=s.get_coordinates(ring)
        edges.extend(s.linestrings(np.stack([a[:-1],a[1:]],axis=1)))
edges=np.array(edges)
kerbs=s.STRtree(edges)
def outline(g,d):
    return edges[np.sort(kerbs.query(g,'dwithin',distance=d))]
def street_clip(p,r):
    roi=p.buffer(r,18)
    # Polygonize local boundary sections, retaining only pieces inside the
    # source. Works on islands and on both sides of a divided roadway.
    pieces=s.get_parts(s.polygonize([s.node(s.MultiLineString([roi.boundary,*outline(p,r+.1)]))]))
    return union(g for g in pieces if roi.covers(g.representative_point()) and any(s.contains(official,g.representative_point())))
exclude={'Weaver Circle','Cherry Lane','Sheerman Lane','Emily Lane','East Pleasant Street','Chestnut Street','Pine Street','State Street','Strong Street','North Pleasant Street','South Pleasant Street','Main Street','Triangle Street','University Drive','Massachusetts Avenue','Eastman Lane'}
# Don't paint over authored areas, the school tracks or college plazas.
reserved=[s.box(*b) for b in [
  (-480,1080,-100,2070),(-1560,-340,-662,431),(-167,817,320,1326),
  (85,410,410,723),(53,201,282,410),(-362,-3145,-44,-2815),
  (-82,-1011,-15,-947),(-221,-2248,231,-1942)]]
reserved=s.union_all(reserved)
s.prepare(reserved)
patches=[];visits=[];joins=[]
def emit(kind,fid,g):
    if g.is_empty:return
    if reserved.intersects(g):g=g.difference(reserved)
    for part in s.get_parts(g):
        if part.geom_type!='Polygon' or part.area<.25:continue
        h=part.simplify(.029,preserve_topology=True)
        for a in s.get_parts(s.set_precision(h,.01)):
            if a.area>.19 and a.geom_type=='Polygon':
                rings=[s.get_coordinates(r)[:-1].round(2).tolist() for r in s.get_rings(a)]
                patches.append([kind,int(fid),rings])
print('native segments',len(lines),'historical pavement edges',len(edges),flush=True)
for key,ids in junctions.items():
    if len(ids)==2:continue
    named=[i for i in ids if segments[i][3] and segments[i][2] in (1,2) and segments[i][1]]
    if not named or any(segments[i][1] in exclude or segments[i][2]>=3 for i in ids):continue
    p=s.Point(key)
    # The 2025 image shows vegetation replacing the old western spur.
    if key==(623.2,543.9):continue
    if reserved.intersects(p) or not any(s.contains(official,p)):continue
    end=len(ids)==1
    radius=21 if end else 13
    target=street_clip(p,radius)
    if not target.area:continue
    target=union(g for g in s.get_parts(target) if g.distance(p)<.06)
    nearby=roads.query(p,'dwithin',distance=radius+9)
    native=union(bed(k)for k in sorted(nearby)).intersection(p.buffer(radius,18))
    overlap=target.intersection(native).area
    extra=target.area-overlap
    # Reject junctions where the newer road diverges. Only fill outwards.
    if extra<(37 if end else 8) or overlap/native.area<(.72 if end else .78):continue
    wings=target.difference(native)
    # Avoid extending a superseded approach or drawing a fictitious link
    # at a formerly through street. Only wide turning heads can reach 12 m.
    run=13 if end and target.area>228 else (5 if end else 4.5)
    wing=target.intersection(native.buffer(run))
    wing=wing.difference(native.buffer(-1.18))
    fragments=[g for g in s.get_parts(wing) if g.area>1 and g.distance(native)<.01]
    wing=union(fragments)
    if wing.is_empty:continue
    add=wing.difference(native).area
    idx,name=segments[named[0]][:2]
    visits.append([idx,name,*key,end,round(target.area,1),round(native.area,1),round(overlap,1),round(add,1)])
    emit('return',len(visits)-1,wing)
(report/'junctions.json').write_text(json.dumps(visits))
# Recover inner rings only where backed by a short loop in the actual
# modern graph, or by the rechecked and refitted Jeffrey turnaround.
islands=[]
for area in s.get_parts(official):
    for ring in area.interiors:
        hole=s.Polygon(ring)
        if not 21<hole.area<500:continue
        center=hole.centroid
        if reserved.intersects(hole):continue
        option=None
        if center.distance(s.Point(-852.6,3322.6))<.2:option=(652,'Jeffrey Lane')
        else:
            for idx,name,t,pr,v in data:
                if not name or t!=1 or len(v)<7 or v[0][:2]!=v[-1][:2]:continue
                if abs(v[0][0]-center.x)>31 or abs(v[0][1]-center.y)>31:continue
                loop=s.Polygon([a[:2] for a in v])
                if not loop.is_valid or not loop.contains(hole) or loop.area>900 or loop.boundary.distance(hole)<1.75:continue
                option=(idx,name)
        if not option:continue
        # Retain a full collar of pavement under the island's grass edge.
        apron=street_clip(center,20)
        if hole.buffer(1.6).difference(hole).difference(apron).area>.25:continue
        islands.append([*option,round(center.x,2),round(center.y,2),round(hole.area,1)])
        emit('collar',option[0],apron.intersection(hole.buffer(3.9)))
        emit('island',option[0],hole)
(report/'islands.json').write_text(json.dumps(islands))
print('inner rings',islands,flush=True)
print('corners, ends' ,len(visits),sum(v[4] for v in visits),flush=True)
def src(key):return json.loads(Path('src/'+key+'.json').read_bytes())
# Keep existing higher detail fitted lots and their walks. Layer-local
# object IDs must not be compared across DRIVEWAY and SWALK.
keep_road={988}
keep_path=set()
for file in ['loopfront','valley-lots']:
    for row in src(file).values():
        keep_road.add(row['id'])
        a=(row.get('walk') or {}).get('source')
        if isinstance(a,int):keep_path.add(a)
        elif isinstance(a,list):keep_path.update(a)
for row in [*src('pine-fronts'),src('chestnut-fronts')]:
    keep_road.update(d[0] for d in row['drives'])
for i,kind,tris in src('gable-yards')['surfaces']:
    if kind.startswith('DRIVE'):keep_road.add(i)
    elif kind=='PWALK':keep_path.add(i)
north=[s.Point(h['x'],h['z'])for h in src('north-roofs')['homes'] if h.get('opening')]
authored=s.union_all(north).buffer(11)
s.prepare(authored)
def link(shape,record):
    # The surveyed road edge is also an edge of most drives. Extend only
    # shared edges. Never select a street from distance to the house.
    bits=outline(shape,.075)
    if not len(bits):return shape
    lip=shape.buffer(.078).intersection(s.MultiLineString(list(bits)))
    if lip.length<1.24:return shape
    ties=[]
    for seg in s.get_parts(s.line_merge(lip)):
        if seg.length<1.24 or seg.length>17:continue
        mid=seg.interpolate(.5,normalized=True)
        a,b=np.array(seg.coords)[[0,-1]]
        if np.linalg.norm(b-a)<1.2:continue
        best=None
        for k in sorted(roads.query(mid,'dwithin',distance=11)):
            idx,name,t,prof,line,lo,hi=segments[k]
            if not name or t==0:continue
            f=line.project(mid,normalized=True)
            delta=np.array(line.interpolate(f,normalized=True).coords[0])-np.array(mid.coords[0])
            d=np.linalg.norm(delta)
            gap=d-(lo+(hi-lo)*f)
            if d<1 or abs(gap)>4.0:continue
            # Project along the perpendicular to the lip. This avoids
            # collapsing a corner apron into a single point at a node.
            v=np.array([a[1]-b[1],b[0]-a[0]])/np.linalg.norm(b-a)
            align=delta@v/d
            if abs(align)<.84:continue
            v*=np.sign(align)
            if shape.contains(s.Point(np.array(mid.coords[0])+v*.4)):continue
            score=abs(gap)+3*(1-abs(align))
            if best is None or score<best[0]:best=score,k,v,gap
        if not best:continue
        _,k,v,gap=best
        idx,name=segments[k][:2]
        joins.append([record,idx,name,round(mid.x,2),round(mid.y,2),round(gap,3),round(seg.length,2)])
        if gap<-.25:continue
        dev=min(4.4,gap+.51)
        face=s.Polygon([a-v*.36,b-v*.36,b+v*dev,a+v*dev])
        if face.difference(shape).area<.11:continue
        ties.append(face)
    return union([shape,*ties]) if ties else shape
# Clip the polygons before splitting them into pages. Preserve holes in the
# survey (e.g. plantings inside a circular drive).
for i,t,g in read('DRIVEWAY',box):
    if i in keep_road or authored.intersects(g) or reserved.covers(g):continue
    if not g.is_valid:g=s.make_valid(g)
    for p in s.get_parts(g):
        if p.geom_type!='Polygon' or p.area<1.5:continue
        emit('drive' if t=='DRIVE-PAV' else 'gravel',i,link(p,i))
print('matched street edges',len(joins),flush=True)
for i,t,g in read('SWALK',box):
    if t!='PWALK' or i in keep_path or authored.intersects(g):continue
    emit('path',i,s.make_valid(g) if not g.is_valid else g)
def count(key):return len({i for k,i,q in patches if k==key})
print({k:count(k)for k in ['drive','gravel','path','return']})
Path('src/aprons.json').write_text(json.dumps(patches,separators=(',',':')))
(report/'joins.json').write_text(json.dumps(joins))
