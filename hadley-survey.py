"""Structure geometry only, no parcel or resident information."""
from urllib.parse import urlencode
from pathlib import Path
import json,subprocess,collections
layer='https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0'
query=layer+'/query?'+urlencode(dict(
    f='geojson',geometry='-72.55386,42.35382,-72.5415,42.36227',inSR=4326,
    geometryType='esriGeometryEnvelope',spatialRel='esriSpatialRelIntersects',
    where="AREA_SQ_FT >= 410 AND SOURCEDATA NOT LIKE '%GOOGLE%'",
    outFields='STRUCT_ID,SOURCE,SOURCETYPE,SOURCEDATE,SOURCEDATA,AREA_SQ_FT',outSR=4326,returnGeometry='true'))
cache=Path('.cache/roof-scan/structures')
cache.mkdir(exist_ok=True,parents=True)
file=cache/'hadley.geojson'
if not file.exists():
    raw=subprocess.check_output(['curl','--max-time','40','--retry','2','-fsSL',query])
    loaded=json.loads(raw)
    assert loaded.get('features') and not loaded.get('properties',{}).get('exceededTransferLimit') and not loaded.get('exceededTransferLimit'),str(loaded.get('error','incomplete'))
    file.write_bytes(raw)
rows=json.loads(file.read_bytes())['features']
if __name__=='__main__':print(len(rows),collections.Counter(r['properties']['SOURCEDATA'] for r in rows))

# Rotate both surveys and OSM into a common metric frame. Clip wing
# boundaries against mapped exteriors, including the auditorium recesses.
import numpy as np
from shapely import affinity,geometry,contains_xy,union_all,orient_polygons
cs,sn=np.cos(-.595),np.sin(-.595)
def local(x,z):return (x+2739)*cs+(z-3668)*sn,(z-3668)*cs-(x+2739)*sn
def ring(poly):return [[round(x,3),round(y,3)] for x,y in list(orient_polygons(poly).exterior.coords)[:-1]]
def record(id):
    feature=next(f for f in rows if f['properties']['STRUCT_ID']==id)
    g=affinity.affine_transform(geometry.shape(feature['geometry']),[82350,0,0,-111090,72.515*82350,42.39*111090])
    return affinity.rotate(affinity.translate(g,2739,-3668),.595,origin=(0,0),use_radians=True)
data=json.loads(Path('src/map.json').read_bytes())
def osm(name):
    p=next(b[7] for b in data['buildings'] if b[6]==name)
    return geometry.Polygon([local(x,z) for x,z in zip(p[::2],p[1::2])])
source=Path('.cache/roof-scan')/json.loads(Path('src/hadley-tiles.json').read_bytes())['project']
assert (source/'hadley.json').read_bytes()==Path('src/hadley-tiles.json').read_bytes()
d=np.load(source/'hadley.npy')
x,z,y=d[(d[:,3]==1)&(d[:,4]==1),:3].T
u,v=local(x,z)
building=osm('Hampshire Mall')
screen=osm('Cinemark at Hampshire Mall')
market=osm("Trader Joe's")
mall=union_all([building,screen])
out=dict(frame=[-2739,3668,-.595],samples=len(d),surveys=[],wings={})
for id,p in [('113698_901191',mall),('113556_901340',market)]:
    g=record(id)
    fit=p.intersection(g).area/p.union(g).area
    out['surveys'].append(dict(id=id,massgis=round(g.area,1),mapped=round(p.area,1),overlap=round(fit,4)))
    assert fit>.75,(id,fit)
def section(name,shape):
    core=shape.buffer(-1)
    l,t,r,b=core.bounds
    mask=(u>l)&(u<r)&(v>t)&(v<b)
    z=y[mask][contains_xy(core,u[mask],v[mask])]
    assert len(z)>100
    roof=round(float(np.median(z)),2)
    out['wings'][name]=dict(p=ring(shape),roof=roof,n=len(z))
    print(name,len(z),roof)
for name,left,right in [('west',-200,-129.9),('foyer',-129.9,-81.3),('sport',-81.3,-19.3),('center',-19.3,5.1),('pets',5.1,53),('atrium',53,85),('east',85,215)]:
    section(name,building.intersection(geometry.box(left,-20,right,156.4)))
section('theater',screen.intersection(geometry.box(-50,154,52,210)))
section('screen',screen.intersection(geometry.box(52,154,80,210)))
section('market',market)
# The Route 9 outparcels have inconsistent tagging and one false residential
# roof in the old bake. Use the state polygons for their walls and collisions.
for name,id in [('diner','113597_901412'),('restaurant','113646_901441'),('bank','113482_901300')]:
    g=record(id)
    if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda p:p.area)
    if name=='bank': # 2025 source postdates the laser flight. Use an explicit estimate.
        out['wings'][name]=dict(p=ring(g.simplify(.14)),roof=50+5.7,n=0,estimate=True)
    else:section(name,g.simplify(.12))
    out['wings'][name]['record']=id
print(out['surveys'])
Path('src/hadley.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
