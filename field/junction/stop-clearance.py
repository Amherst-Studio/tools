"""Read-only 2009 walkway, corner, stripe and registration comparison."""
import json
from pathlib import Path
import sys
import shapely as sh
sys.path.insert(0,'scripts')
from amherst_2009 import read
d=Path(__file__).parent
fit=json.loads((d/'stops.json').read_text())
marks=json.loads((d/'crossings.json' if (d/'crossings.json').exists() else Path('scripts/field/junction/crossings.json')).read_text())
window=(515,1599,554,1565)
signs={i:p for i,t,p in read('INFRA',window) if t=='TRAFFIC_SIGN'}
road=sh.union_all([p for i,t,p in read('ROAD',window) if i==5])
walk=sh.union_all([p for i,t,p in read('SWALK',window) if i in [5306,5171,5134,5121]])
assert sh.Point(fit['blade']['former']).within(walk)
blade=sh.Point(fit['blade']['position'])
assert blade.distance(road)>2.7 and blade.distance(walk)>.84
print('Blade to walk, road:',round(blade.distance(walk),4),round(blade.distance(road),4))
for arm,key,endpoints in zip(fit['approaches'],['north','south'],[
 [[534.655533,1569.670223],[536.970312,1569.825777]],
 [[534.948931,1590.852324],[537.262295,1591.027676]]]):
 point=sh.Point(arm['post'])
 if key=='north':
  assert point.distance(signs[arm['supportId']])<.0006
 else:
  assert arm['supportId'] is None and all(point.distance(q)>4 for q in signs.values())
 stripe=sh.LineString(endpoints).buffer(fit['stroke']/2,cap_style='flat')
 crossing=sh.union_all([sh.Polygon(f) for f in marks[key]['faces']])
 gap=stripe.distance(crossing)
 assert point.distance(walk)>.36 and point.distance(road)>.28 and point.distance(crossing)>2.3
 assert stripe.distance(walk)>.9 and gap>1.22
 # The south arm of the current road is offset east of its 2009 footprint.
 # This is an explicit difference check. Native lane containment is separate.
 beyond=stripe.difference(road).area
 assert abs(beyond-({'north':0,'south':.245}[key]))<.002
 print(key,dict(road=point.distance(road),walk=point.distance(walk),crossing=point.distance(crossing),stripeToCrossing=gap,stripeOutside2009Road=beyond))
