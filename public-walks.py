"""Fit Amherst's 2009 public sidewalk polygons to the final native streets.
The coverage window is local metres, positive south. Run after architecture.mjs.
Offline source retrieval and CRS definition are shared with register-valley.py.
"""
import json, subprocess, zlib, struct
from collections import Counter,defaultdict
from amherst_2009 import s,np,Path,read

bounds=(-4500,11000,6000,-6200)
assets=Path('Unity/Assets/StreamingAssets/Amherst')
report=Path('output/publicways-study')
report.mkdir(exist_ok=True,parents=True)
index=json.loads((assets/'index.bin').read_bytes())
def parts(g):
    for h in s.get_parts(g):
        if h.geom_type=='Polygon' and not h.is_empty:yield h
        elif h.geom_type in ('MultiPolygon','GeometryCollection'):yield from parts(h)
def merge(v):
    return s.union_all(list(v),grid_size=.013)
def clip_at(tree,shape):
    ids=np.sort(tree.query(shape,'intersects'))
    return tree.geometries[ids]
def road(a,b):
    d=s.LineString([a[:2],b[:2]])
    # A little clearance for the wear at the edge of the asphalt. Vary
    # the half width through flares instead of using the widest endpoint.
    if abs(a[2]-b[2])<.015:return d.buffer(max(a[2],b[2])+.105,8)
    return s.union(s.Point(a[:2]).buffer(a[2]+.105,10),s.Point(b[:2]).buffer(b[2]+.105,10)).convex_hull
profiles=json.loads(subprocess.check_output(['node','scripts/apron-roads.mjs']))
lanes=[];named=[]
for num,name,kind,registered,path in profiles:
    cuts=[road(a,b) for a,b in zip(path,path[1:]) if a[:2]!=b[:2]]
    lanes.extend(cuts)
    if kind>=1 and name and cuts:
        named.append(s.LineString([p[:2] for p in path]))
roadtree=s.STRtree(lanes)
streets=s.STRtree(named)
records=json.loads(Path('src/town-records.json').read_bytes())
plow=s.STRtree([s.LineString(np.array(p).reshape(-1,2)) for i,p in records['walks']])
print('streets',len(named),len(lanes),'plow',len(plow.geometries))
# Do not supersede more recent site reconstructions. In particular the 2024
# library and school work postdate the 2009 inventory. Fit up to their edges.
reserved=[s.box(*b) for b in [
 (-736,1073,3,1918),(-1650,-384,-662,431),(-203,817,321,1330),
 (71,404,410,724),(32,170,290,409),(-483,-3264,34,-2752),
 (-82,-1011,-15,-947),(-181,-2202,236,-1948),(-270,1960,33,2420),
 (461,-1262,905,-864),(-1329,-2354,-1309,-2304.8),
 (-792,-2700,-701,-2580),(-84,1283,257,1431),
 # Rebuilt library forecourt and the opposite parking entrance. The
 # old stub at the fork and the diagonal across the lot are gone.
 (-1328,-2306,-1306,-2281),(-1297,-2307,-1280,-2293)]]
# Exclude mapped paths and elevated walks on authored streets. Project the
# actual render triangles, including those reaching over the edge of a page.
solids=[];steps=[]
with (assets/'world.bin').open('rb') as file:
    for k,(offset,length,raw) in index.items():
        x,z=[int(n)*144 for n in k.split(',')]
        if not (bounds[0]-144<x<bounds[2] and bounds[3]-144<z<bounds[1]):continue
        if not len(streets.query(s.box(x-55,z-55,x+199,z+199))):continue
        file.seek(offset)
        buf=zlib.decompress(file.read(length))
        at=4+struct.unpack_from('<I',buf)[0]
        obj=json.loads(buf[4:at])
        for a,b,w,l,angle,poly,*_ in obj[1]:
            if poly and len(poly)>=6:
                g=s.Polygon(np.array(poly).reshape(-1,2))
                if not g.is_valid:g=g.buffer(0)
            else:
                co,si=np.cos(angle),np.sin(angle)
                g=s.Polygon([(a+i*co-j*si,b+i*si+j*co) for i,j in
                    [(-w/2,-l/2),(w/2,-l/2),(w/2,l/2),(-w/2,l/2)]])
            if not g.is_empty:solids.append(g)
        mesh=np.frombuffer(buf,dtype='<f4',offset=at+288*288*4).reshape(2,-1,3,3)
        coords=mesh[0,np.isin(mesh[1,:,0,0],[-6,-18,-19,-30,-17,-7])][:,:,[0,2]]
        if not len(coords):continue
        t=s.polygons(coords)
        t=t[s.area(t)>.002]
        if len(t):
            merged=merge(t)
            # Only prevent a duplicate strip where a walk already exists.
            steps.append(merged.buffer(.77,quad_segs=3).simplify(.029))
print('individual obstacles',len(solids),'walk pages',len(steps))
buildings=s.STRtree(solids)
fixed=s.STRtree([*reserved,*steps])
# Fit in 144 m tiles with a 3 m overlap. Clip once more to the core after
# each difference. Adjacent pieces are reunited before making distance maps.
fields={'BITUMINOUS':0,'CONCRETE':1}
records=[(fid,t,g.buffer(0) if not g.is_valid else g) for fid,t,g in read('SWALK',bounds) if t in fields]
survey=s.STRtree([g for _,_,g in records])
print('original records',len(records))
# A number of short CROSSWALK centerlines connect a surveyed sidewalk
# across a *driveway*. Require both endpoints, a real driveway and no live
# lane. Use the narrower of the two entrance widths, estimated just inside.
drives=s.STRtree([g for _,_,g in read("DRIVEWAY",bounds)])
links=[]
for fid,kind,g in read("SWALK_CL",bounds):
    if kind!='CROSSWALK':continue
    for line in s.get_parts(s.line_merge(g)):
        if not 1.4<line.length<=8.6:continue
        a,b=s.Point(line.coords[0]),s.Point(line.coords[-1])
        if a.distance(b)<line.length*.96:continue
        delta=(np.array(b.coords[0])-np.array(a.coords[0]))/a.distance(b)
        across=np.array([delta[1],-delta[0]])
        if len(clip_at(roadtree,line.buffer(.43))):continue
        if not len(drives.query(line.interpolate(.5,normalized=True),'dwithin',distance=.12)):continue
        ends=[]
        for loc,sign in [(a,-1),(b,1)]:
            mid=np.array(loc.coords[0])+sign*.41*delta
            which=[j for j in sorted(survey.query(loc,'dwithin',distance=.31))
                    if survey.geometries[j].covers(s.Point(mid))]
            if not which:break
            j=which[0]
            segment=s.LineString([mid-across*1.68,mid+across*1.68])
            width=survey.geometries[j].intersection(segment).length
            ends.append((records[j][1],width))
        if len(ends)!=2:continue
        width=min(2.26,ends[0][1],ends[1][1])
        if width<1.08:continue
        t=ends[0][0] if ends[0][0]==ends[1][0] else 'BITUMINOUS'
        strip=s.LineString([np.array(a.coords[0])-.51*delta,np.array(b.coords[0])+.51*delta])
        # Negative ids belong to the CL table, never the polygon layer.
        links.append((-fid,t,strip.buffer(width/2,cap_style='flat')))
records.extend(links)
survey=s.STRtree([g for _,_,g in records])
print('driveway connections before site clipping',len(links))
pages=defaultdict(list)
seen=defaultdict(set);area=Counter();skips=Counter()
for k in sorted(index):
    x,z=[int(n)*144 for n in k.split(',')]
    if not (bounds[0]-144<x<bounds[2] and bounds[3]-144<z<bounds[1]):continue
    core=s.box(x,z,x+144,z+144)
    nearby=s.box(x-4,z-4,x+148,z+148)
    found=np.sort(survey.query(nearby,'intersects'))
    if not len(found):continue
    # Limit this pass to street corridors and recorded plow routes.
    streets_here=clip_at(streets,nearby.buffer(17))
    official=clip_at(plow,nearby.buffer(4))
    if not len(streets_here) and not len(official):continue
    corridor=merge([v.intersection(nearby.buffer(18)).buffer(16,quad_segs=4) for v in streets_here]+
                   [v.intersection(nearby.buffer(6)).buffer(3,quad_segs=4) for v in official]).intersection(nearby)
    cover=merge(clip_at(fixed,nearby))
    if not cover.is_empty:corridor=corridor.difference(cover)
    if corridor.is_empty:continue
    bed=merge(clip_at(roadtree,corridor))
    if not bed.is_empty:corridor=corridor.difference(bed)
    if corridor.is_empty:continue
    houses=merge(clip_at(buildings,nearby))
    if not houses.is_empty:corridor=corridor.difference(houses.buffer(.14,quad_segs=3))
    if corridor.is_empty:continue
    for ix in found:
        fid,t,g=records[ix]
        if not g.intersects(corridor):continue
        q=s.intersection(g,corridor,grid_size=.012)
        if q.area<.12:continue
        for p in parts(q):
            if p.area<1.1 or p.buffer(-.36,quad_segs=2).is_empty:
                skips['slivers']+=1;continue
            a=s.intersection(p,core,grid_size=.01)
            if a.area<.002:continue
            pages[fields[t]].append(a)
            seen[t].add(fid)
print('IDs', {k:len(v) for k,v in seen.items()},skips)
# The four lowered library landings fit the spring aerial and share the
# crosswalk axes used by the paint compiler. An inset at the asphalt edge
# leaves center and shoulder stripes clear. Concrete wins at shared edges.
pads=[]
for site in json.loads(Path('src/library-crossings.json').read_text()):
    origin=np.array(site['anchor'])
    across=np.array(site['across']);across/=np.linalg.norm(across)
    tangent=np.array([-across[1],across[0]])
    for sign,l in zip([-1,1],site['aprons']):
        p=origin+across*sign*(site['half']+.113)
        q=p+across*sign*l
        w=site['width']/2+.085
        pads.append(s.Polygon([p-tangent*w,p+tangent*w,q+tangent*(w+.19),q-tangent*(w+.19)]))
pages[1].extend(pads)
# At the parking entrance the newer alignment follows Montague to the
# end of the curb ramp. Fit this short link inside the same road cut.
link=s.LineString([(-1293.44,-2309.12),(-1295.14,-2305.07),(-1298.96,-2296.14),
                   (-1300.41,-2292.65)]).buffer(.803,cap_style='flat')
pages[0].append(link.difference(merge(clip_at(roadtree,link))))
result=[]
for t,ch in fields.items():
    # Merge touching panels (and the same survey feature split by a tile
    # boundary). Preserve courtyards and islands, and retain centimetres.
    full=merge(pages[ch])
    if ch==0:full=full.difference(merge(pads).buffer(-.12))
    for p in parts(full):
        if p.area<1.17:continue
        for a in parts(s.set_precision(p.simplify(.028),.01)):
            if a.area<.21:continue
            rings=[s.get_coordinates(r)[:-1].round(2).tolist() for r in s.get_rings(a)]
            result.append([ch,rings])
            area[t]+=a.area
print('area (m2)',area,'pieces',len(result))
Path('src/public-walks.json').write_text(json.dumps(result,separators=(',',':')))
(report/'source.json').write_text(json.dumps({k:sorted(v)for k,v in seen.items()}))
