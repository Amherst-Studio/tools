"""Compile the town rail alignment and FRA crossing inventory. This uses the
street graph from the current Unity bake and leaves that graph unchanged."""
from pathlib import Path
import json,subprocess
import numpy as np
import shapely as s
from amherst_2009 import read
folder=Path('.cache/gables')
folder.mkdir(parents=True,exist_ok=True)
fra=folder/'fra.json'
source='https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_Railroad_Grade_Crossings/FeatureServer/0/query'
if not fra.exists():
    subprocess.run(['curl','--max-time','45','--retry','2','-fsSG',source,'--data-urlencode','f=geojson','--data-urlencode','geometry=-72.52,42.36,-72.48,42.43','-d','geometryType=esriGeometryEnvelope&where=1%3D1&spatialRel=esriSpatialRelIntersects&inSR=4326&outSR=4326&outFields=*','-o',str(fra)],check=True)
records={f['properties']['CrossingID']:f['properties'] for f in json.loads(fra.read_bytes())['features']}
window=(-1400,2540,1200,-3680)
geom={i:g.geoms[0] for i,t,g in read('RAIL',window) if t=='RAIL-ROAD'}
corridor=s.box(-600,-3620,1250,2360)
track=s.line_merge(s.MultiLineString([geom[i] for i in [4,2,7,1]])).intersection(corridor)
if track.coords[0][1]>0:track=track.reverse()
bridges={i:g for i,t,g in read('BRIDGE',window) if i in (78,92)}
roads=json.loads(Path('Unity/Assets/StreamingAssets/Amherst/routes.bin').read_bytes())['roads']
crossings=[]
for road,code,bridge in [(952,'247863B',0),(4740,'247862U',78),(486,'247860F',0),(729,'247859L',0),(905,'247856R',0),(473,'247855J',0),(529,'247854C',0),(2851,'247853V',0),(4741,'247850A',92)]:
    rec=records[code]
    name,_,p=roads[road]
    street=s.LineString(np.reshape(p,(-1,2)))
    q=street.intersection(track)
    assert q.geom_type=='Point' and rec['CITYNAME']=='AMHERST'
    assert (rec['CrossingPosition']=='RR Over')==bool(bridge)
    row=dict(road=road,name=name,code=code,kind=rec['CrossingPosition'],control=rec['WDCODE'],x=round(q.x,3),z=round(q.y,3))
    if bridge:
        deck=bridges[bridge].intersection(track)
        row['deck']=[round(track.project(s.Point(v))-track.project(q),2) for v in [deck.coords[0],deck.coords[-1]]]
    crossings.append(row)
    print(name,row.get('deck',''),row['x'],row['z'],round(street.project(q),2),round(street.length,2))
def line(q):return np.round(np.array(q.simplify(.006).coords).flatten(),3).tolist()
out=dict(fra=source,track=line(track),sidings=[line(geom[i]) for i in (8,9)],crossings=crossings)
Path('src/rail.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
