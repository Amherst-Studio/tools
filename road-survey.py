"""Extract public road attributes for the native game, no aerial pixels."""
from pathlib import Path
import json, math, collections, subprocess
cache=Path('.cache')
src=cache/'controls.json'
if not src.exists():
    query='[out:json][timeout:78][bbox:42.27,-72.64,42.466,-72.258];(node[highway~"^(crossing|traffic_signals|stop|give_way|mini_roundabout|speed_camera|traffic_sign|motorway_junction)$"];node[traffic_sign];node[traffic_signals];node[traffic_calming];way[footway=crossing];way[cycleway=crossing];);out geom;'
    subprocess.run(['curl','-A','AmherstDrive/1.0 (offline personal game map)','--compressed','--max-time','120','-fsSG','https://ovp.dresel.systems/api-na/interpreter','--data-urlencode','data='+query,'-o',str(src)],check=True)
controls=json.loads(src.read_text())
ways=json.loads((cache/'roads.json').read_text())['elements']
roads=[r for r in json.load(open('src/map.json'))['roads'] if r[1]>=0]
def xy(n):
    return round((n['lon']+72.515)*82350,1),round((42.39-n['lat'])*111090,1)
segments={}
for w in ways:
    points=[xy(p) for p in w['geometry']]
    for a,b in zip(points,points[1:]):
        segments[a+b]=w
features=[]
keys='maxspeed highway oneway lanes lanes:forward lanes:backward junction turn:lanes turn:lanes:backward turn:lanes:forward cycleway cycleway:right cycleway:left lane_markings surface ref'.split()
for name,t,p in roads:
    matches=collections.Counter()
    for k in range(0,len(p)-2,2):
        w=segments.get(tuple(p[k:k+4]))
        if w:matches[w['id']]+=1
    features.append(matches.most_common(1)[0][0] if matches else 0)
byid={w['id']:{k:w['tags'][k] for k in keys if k in w['tags']} for w in ways}
points=[]
for w in controls['elements']:
    t=w['tags']
    if w['type']!='node' or t.get('highway') not in ['traffic_signals','stop','give_way','crossing'] and 'traffic_sign' not in t and 'traffic_calming' not in t:continue
    tag={k:t[k] for k in 'highway stop crossing crossing:markings direction traffic_signals:direction traffic_signals traffic_calming traffic_sign'.split() if k in t}
    points.append([w['id'],*xy(w),tag])
roadTags={k:byid[k] for k in sorted(set(features)) if k}
source={'origin':'© OpenStreetMap contributors, ODbL 1.0','controlsDate':controls['osm3s']['timestamp_osm_base'],'wayIds':features,'tags':roadTags,'points':points}
Path('src/road-survey.json').write_text(json.dumps(source,separators=(',',':')))
layers={w['id']:{k:w['tags'][k] for k in ('tunnel','layer') if k in w['tags']} for w in ways
        if w['id'] in roadTags and w['tags'].get('tunnel')=='yes'}
Path('src/road-layers.json').write_text(json.dumps({'source':'© OpenStreetMap contributors · ODbL 1.0','ways':layers},ensure_ascii=False,indent=1)+'\n')
bridge_ids = [w['id'] for w in ways if w['id'] in roadTags and w['tags'].get('bridge', 'no') != 'no']
Path('src/bridges.json').write_text(json.dumps({'source':'© OpenStreetMap contributors · ODbL 1.0','ways':bridge_ids},ensure_ascii=False,separators=(',',':')))
print(len(features)-features.count(0),'of',len(roads),'ways identified;',len(points),'points')
