"""Pack an OpenStreetMap extract into local metric coordinates. Run before build only when replacing map data."""
import json, math, glob, collections, sys
from shapely.geometry import Polygon,LineString,box
from shapely.ops import polygonize
import xml.etree.ElementTree as ET


bounds=box(-10250,-8400,21000,13100)
def xy(lon,lat):
    return round((float(lon)+72.515)*82350,1),round((42.39-float(lat))*111090,1)
def coords(p):
    return [round(v,1) for xy in p for v in xy]
ways={}
def from_xml():
    for f in glob.glob('.cache/*.osm'):
        root=ET.parse(f)
        nodes={n.get('id'):xy(n.get('lon'),n.get('lat')) for n in root.iter('node')}
        for w in root.iter('way'):
            tags={t.get('k'):t.get('v') for t in w.iter('tag')}
            ways[int(w.get('id'))]=tags,[nodes[n.get('ref')] for n in w.iter('nd')]
        for r in root.iter('relation'):
            tags={t.get('k'):t.get('v') for t in r.iter('tag')}
            if not ('building' in tags or tags.get('natural')=='water'):continue
            for m in r.iter('member'):
                if m.get('role')=='outer' and int(m.get('ref')) in ways:ways[int(m.get('ref'))][0].update(tags)
def from_json():
    for f in ['roads','lakes','complete','green']:
        data=json.load(open('.cache/'+f+'.json'))
        for w in data['elements']:
            def points(g):return [xy(n['lon'],n['lat']) for n in g]
            if w['type']=='relation':
                refs=[m['ref'] for m in w['members'] if m['type']=='way' and m['role']=='outer']
                if len(refs)==1 and refs[0] in ways:
                    ways[refs[0]][0].update(w['tags'])
                    continue
                outer=[points(m['geometry']) for m in w['members'] if m['type']=='way' and m['role']=='outer' and 'geometry' in m]
                for j,p in enumerate(polygonize(outer)):
                    ways[refs[0] if len(refs)==1 else f"{w['id']}/{j}"]=w['tags'],list(p.exterior.coords)
            else:ways[w['id']]=w['tags'],points(w['geometry'])
from_json()
from_xml()
print('processing',len(ways))
roads=[];buildings=[];areas=[];footprints=[];info=[]
roadtypes={'motorway':4,'primary':3,'trunk':4,'secondary':3,'tertiary':2,'unclassified':1,'residential':1,'living_street':1,'service':0,'track':-1,'footway':-2,'path':-2,'cycleway':-2}
def roadtype(t):
    h=t.get('highway','')
    if h.endswith('_link'):return 1
    if h=='service' and t.get('service') in ['driveway','parking_aisle']:return -1
    return roadtypes.get(h,-3)
connections=collections.Counter()
for t,p in ways.values():
    if roadtype(t)>=0:connections.update(set(p))
for id,(t,pts) in ways.items():
    if len(pts)<2:continue
    name=t.get('name','')
    g=LineString(pts)
    if not bounds.intersects(g):continue
    x,z=map(round,g.centroid.coords[0])
    local=abs(x)<3200 and abs(z)<4100
    b=t.get('building')
    road=roadtype(t)
    if name or (b and 80<x<340 and 100<z<1210 and g.length>110):
        info.append(f'{name} {x} {z} {b} {t.get("highway","")} {t.get("natural","")} {round(g.length)} {tuple(map(round,g.bounds))} {t.get("addr:housenumber","")}')
    if road>=-2 and (road>=0 or local or t['highway']=='track') and t.get('area')!='yes':
        if not bounds.contains(g):
            cut=g.intersection(bounds)
            if cut.geom_type!='LineString':continue
            pts=list(cut.coords)
        indices=[0]+[i for i in range(1,len(pts)-1) if connections[pts[i]]>=2]+[len(pts)-1]
        simplified=[]
        for lo,hi in zip(indices,indices[1:]):
            simplified+=list(LineString(pts[lo:hi+1]).simplify(.22 if local else .48).coords)[:-1]
        simplified.append(pts[-1])
        # Keep every raw drivable centerline vertex, including gentle curves
        # that would otherwise be lost between intersections.
        if road>=0:simplified=pts
        if len(simplified)<2:continue
        if road>0 and t.get('oneway')=='yes':road=min(road,2)
        roads.append([name,road,coords(simplified)])
    if len(pts)<4 or pts[0]!=pts[-1]:continue
    poly=Polygon(pts)
    if not poly.is_valid:poly=poly.buffer(0)
    if poly.geom_type!='Polygon' or poly.area<12:continue
    if b and b not in ['no','roof','greenhouse','shed'] and poly.area>24:
        poly=poly.simplify(.38 if local else .85)
        rect=poly.minimum_rotated_rectangle
        p,q,r=list(rect.exterior.coords)[:3]
        if math.dist(p,q)<math.dist(q,r):p,q,r=q,r,list(rect.exterior.coords)[3]
        x,z=rect.centroid.coords[0]
        width,depth=math.dist(p,q),math.dist(q,r)
        rot=math.atan2(q[1]-p[1],q[0]-p[0])
        try:levels=int(float(t.get('building:levels',0)))
        except ValueError:levels=0
        house=width<30 and depth<21 and b not in ['commercial','office','church','retail','dormitory','apartments','industrial','school','public','university','civic']
        special=''
        if t.get('addr:street')=='Cherry Lane':special=t.get('addr:housenumber','')
        if -465<x< -300 and 1250<z<1720:house=False
        if name and (not house or 'Chapel' in name):special=name
        if name=='Dickinson Homestead':
            levels=2
            special='Homestead'
            width,depth=depth,width
            rot+=math.pi/2
        if special and not special.isnumeric() and special!='Homestead':house=False
        buildings.append([round(x,1),round(z,1),round(width,1),round(depth,1),round(rot,3),levels,special,[] if house else coords(list(poly.exterior.coords)[:-1])])
    else:
        kind=None
        if t.get('natural')=='water' or 'water' in t or t.get('waterway')=='riverbank':kind='lake'
        elif t.get('leisure')=='pitch':kind='field'
        elif t.get('amenity')=='parking':kind='lot'
        elif t.get('natural')=='beach':kind='sand'
        elif t.get('landuse') in ['meadow','farmland','orchard','recreation_ground']:kind='farm'
        elif t.get('leisure') in ['garden','park','playground','common'] or t.get('landuse')=='grass':kind='park'
        if kind:
            clipped=poly.intersection(bounds).simplify(.65 if local else 2)
            for shape in getattr(clipped,'geoms',[clipped]):
                if shape.geom_type!='Polygon' or shape.area<30:continue
                areas.append([kind,coords(list(shape.exterior.coords)[:-1])])
open('.cache/list.txt','w').write('\n'.join(sorted(info)))
print('roads',len(roads),'buildings',len(buildings),'areas',len(areas))
json.dump(dict(roads=roads,buildings=buildings,areas=areas),open(sys.argv[1] if len(sys.argv)>1 else 'src/map.json','w'),separators=(',',':'))
