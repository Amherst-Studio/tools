"""Join 2009 Amherst exterior records to the rendered street edges.
Run node scripts/gable-context.mjs first. Requires Shapely >= 2.1.
All measurements in game metres, with +Z south. No parcel data.
"""
import json, math
from pathlib import Path
from collections import Counter
import numpy as np
import shapely as s
from shapely.ops import nearest_points
from amherst_2009 import read
edges=json.loads(Path('.cache/gables/edges.json').read_bytes())
sites=edges['sites']
def union(geom):
    return s.union_all(geom,grid_size=.01)
def tree(geom):
    a=np.array(geom,dtype=object)
    idx=s.STRtree(a)
    def near(g,r=0):
        return a[np.sort(idx.query(g,'dwithin',distance=r))]
    return near
def polys(items):
    q=s.polygons(np.array(items))
    return tree(q[s.area(q)>.00015])
def clipped(lookup,g,r=0):
    q=lookup(g,r)
    return union(q) if len(q) else s.Polygon()
def simplify(p):
    return s.set_precision(s.make_valid(p),.01)
walls=polys(edges['footprints'])
walks=polys(edges['walks'])
aprons=polys(edges['pavement'])
poles=tree(s.points(edges['poles']))
cars=tree(s.points(edges['parking']))
lanes=tree([s.LineString([(x,z),(u,v)]).buffer(w+.24,quad_segs=5) for x,z,u,v,w in edges['streetside']])
# Prefer areas directly in front or to the sides of houses. Do not take
# all paths in town just because a large parking polygon reaches a corner.
regions=[]
for k,h in sites.items():
    shape=union(s.polygons(h['boxes']))
    centre=s.Point(h['origin'])
    axis=s.LineString([h['origin'],h['near']])
    regions.append(shape.buffer(6.65).union(axis.buffer(min(20,9+math.sqrt(shape.area)*.43))))
region=union(regions)
s.prepare(region)
surface=[];fences=[];links=[]
def add(fid,kind,p):
    for g in s.get_parts(simplify(p)):
        if g.geom_type!='Polygon' or g.area<.44 or g.buffer(-.174).is_empty:continue
        q=g.simplify(.049)
        faces=[]
        for tri in s.get_parts(s.constrained_delaunay_triangles(q)):
            if tri.area>.0006:faces.append(np.array(tri.exterior.coords)[:3].round(3).tolist())
        if faces:surface.append([fid,kind,faces])
def surroundings(g):
    return clipped(lanes,g,.5),clipped(walks,g,1),clipped(aprons,g,1)
for layer in ['DRIVEWAY','SWALK']:
    for fid,kind,shape in read(layer,(-1470,1100,1210,-3340)):
        if not region.intersects(shape):continue
        if layer=='SWALK' and kind not in ('PWALK','CONC_PAD','BRICK_PAD','STONE'):continue
        if shape.area>650:continue
        for poly in s.get_parts(simplify(shape).intersection(region)):
            if poly.area<.8:continue
            lane,walk,apron=surroundings(poly)
            # Reuse the current paving wherever an apron has been authored.
            # Tolerate a small overlap at the joint, with distinct offsets.
            limits=[lane,walk.buffer(-.026),apron.buffer(-.043),clipped(walls,poly).buffer(-.08),
                    clipped(poles,poly,.6).buffer(.48)]
            surface0=poly.difference(union(limits))
            if layer=='DRIVEWAY':
                if shape.distance(clipped(walls,shape,10))>8:continue
                # Where today's sidewalk crosses an old drive without a
                # dropped entrance, keep only the part inside the yard.
                if not walk.is_empty:
                    for g in s.get_parts(surface0):
                        if g.area<8 and g.distance(lane)<.06:surface0=surface0.difference(g)
                add(fid,kind,surface0)
            else:add(fid,kind,surface0)
print('recorded patches',len(surface),Counter(e[1] for e in surface),flush=True)
def patches(exclude=()):
    return tree([s.Polygon(t) for _,kind,tri in surface if kind not in exclude for t in tri])
surfaces=patches()
drives=patches(('PWALK','CONC_PAD','BRICK_PAD','STONE'))
paths=patches(('DRIVE-PAV','DRIVE-UNP'))
# A threshold is a design choice. Choose a short route to a recorded
# private walk, paved drive or walk edge, in that order of preference.
for k,h in sites.items():
    if h['depth']<1.55:continue
    a=h['yaw'];u,v=-math.sin(a),math.cos(a)
    x,z=h['start']
    start=s.Point(x-.09*u,z-.09*v)
    if start.distance(clipped(surfaces,start,.21))<.17 or start.distance(clipped(aprons,start,.2))<.17:continue
    tip=s.Point(x+.95*u,z+.95*v)
    barrier=union([clipped(walls,start,19).buffer(.25),clipped(lanes,start,20).buffer(.24),
                  clipped(poles,start,19).buffer(.44),clipped(cars,start,19).buffer(1.55)])
    if start.intersects(barrier):continue
    options=[]
    for label,lookup,radius,bias in [('private',paths,7,0),('drive',drives,13,2.45),('apron',aprons,13,2.45),('walk',walks,17,3)]:
        hits=clipped(lookup,tip,radius).difference(barrier)
        if hits.is_empty:continue
        for target in s.get_parts(hits):
            if target.area<.34:continue
            end=nearest_points(tip,target)[1]
            side=(end.x-x)*v-(end.y-z)*u
            forward=(end.x-x)*u+(end.y-z)*v
            if forward<-.8 or abs(side)>10.1 or abs(side)>2.9 and label=='walk':continue
            d=start.distance(end)
            if d>radius or d<.065:continue
            if abs(side)>1.1:
                cp=s.Point(x+u*max(1.25,forward*.72),z+v*max(1.25,forward*.72))
                road=s.LineString([(1-t)**2*np.array(start.coords[0])+2*t*(1-t)*np.array(cp.coords[0])+t*t*np.array(end.coords[0]) for t in np.linspace(0,1,13)])
            else:road=s.LineString([start,end])
            piece=road.buffer(.515,quad_segs=4)
            if piece.intersects(barrier):continue
            options.append((road.length+bias+abs(side)*.29,label,piece,road.length))
    if not options:continue
    _,label,piece,length=min(options,key=lambda q:q[0])
    covered=union([clipped(geom,piece) for geom in [aprons,walks,surfaces]])
    n=len(surface)
    add(k,'JOIN',piece.difference(covered.buffer(-.055)))
    if len(surface)>n:links.append([k,label,round(length,2)])
surfaces=patches()
for layer in ['FENCE','WALL']:
    for fid,kind,line in read(layer,(-1470,1100,1210,-3340)):
        if not region.intersects(line) or kind not in ('HEDGE','FENCE','STONEWALL','RETWALL','WALL'):continue
        for piece in s.get_parts(line.intersection(region)):
            if piece.length<2.3:continue
            lane,walk,apron=surroundings(piece)
            keepout=union([lane.buffer(.92),walk.buffer(.48),apron.buffer(.69),clipped(walls,piece,2.3).buffer(1.25),
                           clipped(poles,piece,1).buffer(.86),clipped(surfaces,piece,.94).buffer(.68),clipped(cars,piece,3).buffer(2.6)])
            for row in s.get_parts(piece.difference(keepout)):
                if row.geom_type!='LineString' or row.length<2.2 or row.length>57:continue
                fences.append([fid,kind,np.array(row.simplify(.12).coords).round(2).tolist()])
print('interpretive connections',len(links),Counter(a[1] for a in links))
print('linear features',len(fences),Counter(a[1] for a in fences))
print('triangles',sum(len(tris) for _,_,tris in surface))
Path('src/gable-yards.json').write_text(json.dumps(dict(surfaces=surface,fences=fences,links=links),separators=(',',':'))+'\n')
