"""Recover the stop layer of the same OSM extracts as the street network."""
from pathlib import Path
import xml.etree.ElementTree as et
import json
nodes={}
bounds=[]
for area in ['campus','downtown','east','west']:
    path=Path('.cache',area+'.osm')
    for _,el in et.iterparse(path):
        if el.tag=='bounds':
            bounds.append([area,*[float(el.get(k)) for k in ('minlon','minlat','maxlon','maxlat')]])
        if el.tag not in ('node','way','relation'):continue
        tags={t.get('k'):t.get('v') for t in el.findall('tag')}
        if el.tag=='node' and tags.get('highway')=='bus_stop' and tags.get('network')=='PVTA':
            key=int(el.get('id'))
            x,z=round((float(el.get('lon'))+72.515)*82350,3),round((42.39-float(el.get('lat')))*111090,3)
            record=dict(id=key,x=x,z=z,stop=tags['ref'].zfill(4),name=tags.get('name',''),
                        routes=tags.get('route_ref','').split(';') if tags.get('route_ref') else [],
                        shelter=tags.get('shelter'),bench=tags.get('bench'))
            assert key not in nodes or nodes[key]==record
            nodes[key]=record
        el.clear()
assert len(nodes)>=78
data=dict(source="© OpenStreetMap contributors, ODbL 1.0",bounds=bounds,
          stops=sorted(nodes.values(),key=lambda p:(p['stop'],p['id'])))
out=Path('src/transit.json')
out.write_text(json.dumps(data,ensure_ascii=False,indent=1)+'\n')
print(len(nodes),'stops,',sum(r['shelter']=='yes' for r in nodes.values()),'indicated shelters')
