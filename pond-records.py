"""Reduce the Mill Street map extract to the paths and polygons used in game."""
from pathlib import Path
from xml.etree import ElementTree
import json
from urllib.request import urlopen

source='https://api.openstreetmap.org/api/0.6/map?bbox=-72.5209,42.41586,-72.5147,42.41881'
local=Path('.cache/setback/pond.osm')
if not local.exists():
    local.parent.mkdir(exist_ok=True,parents=True)
    with urlopen(source,timeout=35) as response:
        local.write_bytes(response.read())
tree=ElementTree.parse(local)
nodes={row.get('id'):[round((float(row.get('lon'))+72.515)*82350,2),
                     round((42.39-float(row.get('lat')))*111090,2)]
       for row in tree.findall('node')}
ways={int(row.get('id')):row for row in tree.findall('way')}
site=dict(source='© OpenStreetMap contributors, ODbL 1.0. East and south in metres from 42.39, -72.515.',url=source)
for key,number in [('entry',900443821),('lot',900443822),('sand',1466007585),('jackson',154415093),
                   ('frost',1456700662),('fishing',1466007587),('spur',1466007586),
                   ('south',545329496),('beach',703256167),('channel',280488789)]:
    points=[nodes[nd.get('ref')] for nd in ways[number].findall('nd')]
    if key=='channel':
        points=[p for p in points if p[0]<45]
    site[key]=dict(way=number,points=points)
assert site['jackson']['points'][0]==site['entry']['points'][-2]
assert site['jackson']['points'][-1]==site['frost']['points'][-1]
Path('src/pond-shore.json').write_text(json.dumps(site,ensure_ascii=False,indent=2)+'\n')
