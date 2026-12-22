"""Build Cherry Lane drive surfaces from TOA09_DRIVEWAY, not centerline offsets.
Keep the recorded apron, flares and parking pads. Bridge small discontinuities
at the nine modeled garage sills and clip to the same 24 ft road envelope.
Coordinates are metres east and south. Requires Shapely 2.1 and amherst_2009.
"""
import json,math
from amherst_2009 import *
raw=json.loads(Path('src/map.json').read_bytes())
steps={tuple(row[:2]):row[2:] for row in json.loads(Path('src/cherry-registration.json').read_bytes())['steps']}
pts=np.array([r for r in raw['roads'] if r[1]>=0][717][2]).reshape(-1,2)
cherry=s.LineString([steps.get(tuple(p),p) for p in pts])
street=cherry.buffer(24*.3048/2-.043,quad_segs=32)
frame=(563,-981,766,-1160)
drives={i:p for i,t,p in read('DRIVEWAY',frame) if t=='DRIVE-PAV'}
homes={h['x']:h for h in json.loads(Path('src/loop-roofs.json').read_bytes())['homes']}
# ID, door lateral position in wall frame, clear width, side of garage.
# The three western lots have their apron along the end wall. Each of the
# remaining six lots uses the street-facing wall of its garage wing.
sites={586.6:(1085,.34,4.9,3),609.9:(1092,-6.1,5.1,0),
       616.1:(1082,.14,5.05,3),651.4:(1094,2.38,4.94,3),
       662:(1077,-9.01,4.99,0),687.9:(1091,-4.195,5.06,0),
       705.4:(1078,6.41,4.9,0),723.7:(1090,-7.45,4.93,0),742.5:(1083,-6.93,5.06,0)}
# Where source road edges disagree, carry the original lip into the road
# and trim the extension back. The final blend is entirely inside the verge.
ties={1082:[(642,-1068.3),(644.75,-1058.8),(647,-1059),(645,-1068)],
      1094:[(642.95,-1095.74),(648.01,-1097.05),(649.7,-1093.7),(644,-1093.1)],
      1091:[(679.1,-1112.8),(684.1,-1112.8),(684.5,-1110),(678.8,-1110)],
      1092:[(615.25,-1106.43),(616.9,-1108),(621.83,-1105.35),(623.36,-1103.25),(621,-1101),(614,-1105)],
      1085:[(607.45,-1100.45),(611.5,-1099.7),(612.46,-1102.4),(607.7,-1103.2)]}
def points(g):
    return s.get_coordinates(g).round(4).tolist()
def polygon(g):
    assert g.geom_type=='Polygon' and g.is_valid and not len(g.interiors),str(g)[:180]
    return points(g.exterior)[:-1]
def emit(p):
    # Keep triangles small and reasonably shaped on curved driveways.
    # Tile boundaries coincide with the terrain lattice. Clip the final
    # diagonals against the player height triangles in terrainPatch.
    l,t,r,b=p.bounds
    tris=[]
    for x in range(math.floor(l/3)*3,math.ceil(r/3)*3,3):
        for z in range(math.floor(t/3)*3,math.ceil(b/3)*3,3):
            q=p.intersection(s.box(x,z,x+3,z+3))
            if q.area<.0001:continue
            for g in s.get_parts(s.constrained_delaunay_triangles(q)):
                if g.area>.0001:tris.append(polygon(g))
    return tris
# Walks join the step centers resolved in hillside.mjs. These anchors are
# verified at bake time so rebuilding with a new facade cannot leave a gap.
walks={i:g for i,t,g in read('SWALK',frame) if t=='PWALK'}
landings={
    1085:([2441],588.332,-1092.217),1092:([2457],615.545,-1131.383),
    1082:([2435],617.479,-1060.588),1094:([2455],653.668,-1125.959),
    1091:([2456],692.5049,-1124.8785),1078:([2427],706.790,-1024.344),
    1090:([2454],721.088,-1115.962),1083:([2436,2437],734.652,-1065.173)}
def connect(poly,place):
    # The landbase sometimes omits the segment between two walk patches.
    # Reach into the middle of each patch so the join has usable width.
    spine=s.shortest_line(poly.buffer(-.35),place)
    return s.union_all([poly,place,spine.buffer(.67)]) if not spine.is_empty else poly.union(place)
def approach(fid,drive):
    records,ex,ez=landings[fid]
    path=walks[records[0]]
    for i in records[1:]:
        path=connect(path,walks[i])
    step=s.Point(ex,ez)
    path=connect(path,step.buffer(.83))
    # Sometimes a re-cut driveway no longer coincides with the path end.
    if path.intersection(drive.buffer(-.1)).area<.12:
        tip=s.shortest_line(path.buffer(-.38),drive.buffer(-.59))
        assert not tip.is_empty and tip.length<3.5
        path=path.union(tip.buffer(.63))
    path=path.buffer(.053).buffer(-.052).difference(drive.buffer(-.045))
    for l,t,r,b,*_ in h['parts']:
        path=path.difference(s.Polygon([world(l,t),world(r,t),world(r,b),world(l,b)]))
    path=max(s.get_parts(path),key=lambda g:g.area)
    path=s.Polygon(path.exterior).simplify(.028)
    assert path.contains(step) and path.intersection(drive).area>.004,(fid,path.distance(drive),step.distance(path))
    print('walk',fid,records,round(path.area,2))
    return dict(source=records,step=[ex,ez],ring=polygon(path),triangles=emit(path))
result={}
for x,(fid,u,w,side) in sites.items():
    if x==705.4:
        east=json.loads(Path('scripts/field/east/record.json').read_bytes())
        assert homes[x]==east['record'] and fid==east['lot']['id']==1078
        result[str(x)]=east['lot']
        continue
    h=homes[x];a=h['yaw'];c,d=math.cos(a),math.sin(a)
    def world(u,v):
        return (x+u*c-v*d,h['z']+u*d+v*c)
    def wall(u,v):
        return world(-v,u) if side==3 else world(u,v)
    v=-h['parts'][1][0] if side==3 else h['parts'][1][3]
    door=np.array(wall(u,v));axis=np.array(wall(u,v+1))-door
    original=drives[fid]
    # The street camera sees a recessed bay with the curb cut offset from
    # the door on several lots. Blend an open throat into the paved apron.
    offset=3.85 if side else 3.2
    closest=s.shortest_line(s.Point(door+axis*offset),original.buffer(-.85))
    near=np.array(closest.coords[-1])
    delta=near-door-axis*offset
    tie=s.Polygon([wall(u-w*.5-.21,v-.17),wall(u+w*.5+.21,v-.17),
                   np.array(wall(u+w*.45,v+offset))+delta,
                   np.array(wall(u-w*.45,v+offset))+delta])
    assert tie.is_valid and tie.area>w*1.6,(fid,tie.area)
    shape=original.union(tie)
    if fid in ties:shape=shape.union(s.Polygon(ties[fid]))
    # Remove asphalt extending under house foundations. Retain a narrow
    # lap below the sill so no thin strips of grass show through.
    for l,t,r,b,*_ in h['parts']:
        shape=shape.difference(s.Polygon([world(l+.12,t+.12),world(r-.12,t+.12),
                                         world(r-.12,b-.12),world(l+.12,b-.12)]))
    shape=max(s.get_parts(shape),key=lambda q:q.area)
    p=shape.buffer(.085).buffer(-.085).difference(street).simplify(.026)
    p=max(s.get_parts(p),key=lambda q:q.area)
    if len(p.interiors):
        assert fid==1082 and sum(s.Polygon(g).area for g in p.interiors)<1.7
        p=s.Polygon(p.exterior)
    assert p.area>75 and p.distance(s.Point(door))<.04,(fid,p.area,p.distance(s.Point(door)))
    curb=p.intersection(street.buffer(.13))
    assert curb.area>.25,(fid,curb.area)
    print(fid,'sqm',round(p.area,1),'lip',np.round(curb.centroid.coords[0],1),'garage',door.round(1))
    result[str(x)]=dict(id=fid,u=u,v=v,width=w,side=side,ring=polygon(p),triangles=emit(p))
    if fid in landings:result[str(x)]['walk']=approach(fid,p)
Path('src/loopfront.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
