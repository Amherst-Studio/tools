"""Compare the currently packed contacts with the official historic footprints.
Keep the pre-3528 study in this directory unchanged. Report to output.
The town outline establishes no present-day facade details."""
import sys,math,json,struct,xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np
import shapely as sh
from shapely.affinity import affine_transform
sys.path[:0]=['scripts','scripts/park']
from packed import Pack,readjson
from amherst_2009 import read
folder=Path('output/east-report')
folder.mkdir(parents=True,exist_ok=True)
def xy(node):return ((float(node.get('lon'))+72.515)*82350,(42.39-float(node.get('lat')))*111090)
raw=ET.parse('.cache/east.osm').getroot()
nodes={n.get('id'):xy(n) for n in raw.iter('node')}
def coords(way):return np.array([nodes[q.get('ref')]for q in way.iter('nd')])
zone=sh.Polygon(coords(raw.find("way[@id='708154947']")))
window=(50,-242,430,-570)
town={i:g for i,t,g in read('STRUCTURES',window)if t=='BLDG'}
walks={i:(t,g.buffer(0))for i,t,g in read('SWALK',window)}
lines={i:(t,g)for i,t,g in read('SWALK_CL',window)}
pack=Pack(Path('Unity/Assets'))
cells={(x,z):pack.cell((x,z))[0]for x in range(3)for z in range(-4,-1)}
data=readjson(Path('src/map.json'))
m={i:b for i,b in enumerate(data['buildings'])if 50<b[0]<430 and -570<b[1]<-242}
plans={q['structure']:q for q in readjson(Path('src/village-plan.json'))['homes']}
store=(pack.res/'Storefronts.bytes').read_bytes();n=struct.unpack_from('<I',store,4)[0]
def addr(x,z):return round(float(x)*10),round(float(z)*10)
shops={addr(x,z):i for i,(code,x,y,z,*_)in enumerate(np.frombuffer(store,dtype='<f4',offset=len(store)-n*32).reshape(-1,8))}
sky={addr(x,z):i for i,(x,y,z,*_)in enumerate(np.fromfile(pack.res/'Skyline.bytes',dtype='<f4').reshape(-1,8))}
def rect(x,z,t,w,d):
 c,s=math.cos(t),math.sin(t)
 return affine_transform(sh.box(-w/2,-d/2,w/2,d/2),[c,-s,s,c,x,z])
def cover(row):
 x,z,w,d,t,p=row
 b=rect(x,z,t,w,d)
 return b if not p else b.intersection(sh.Polygon(np.array(p).reshape(-1,2)))
def iou(a,b):return a.intersection(b).area/a.union(b).area
def assess(pos,townGeo):
 out={}
 for name,items in [('lines',lines),('paths',walks)]:
  hits=[]
  for id,(kind,g)in items.items():
   if g.distance(pos)>.005:continue
   delta=pos.intersection(g).difference(townGeo.buffer(.02))
   magnitude=delta.length if name=='lines'else delta.area
   if magnitude>.05:hits.append([id,kind,round(magnitude,3)])
  out[name]=hits
 return out
rows=[];extra=[]
for w in raw.iter('way'):
 t={v.get('k'):v.get('v')for v in w.iter('tag')}
 if not t.get('building'):continue
 pt=coords(w);f=sh.Polygon(pt).buffer(0)
 if not zone.covers(f.centroid):continue
 if t.get('addr:housenumber')!='497' or t.get('addr:street')!='East Pleasant Street' or not t.get('addr:unit'):
  extra.append(int(w.get('id')));continue
 geom=sh.Polygon(np.round(pt,1)).buffer(0).simplify(.38)
 a,b=geom.minimum_rotated_rectangle.centroid.coords[0]
 id=min(m,key=lambda i:math.hypot(m[i][0]-a,m[i][1]-b))
 x,z,width,depth,yaw,*_=m[id]
 assert math.hypot(x-a,z-b)<.2,(id,x,z,a,b)
 key=addr(x,z);tile=(math.floor(x/144),math.floor(z/144));meta=cells[tile]
 matches=[(i,iou(f,q))for i,q in town.items()if f.intersects(q)]
 assert matches,(id,x,z)
 tid,mapped=max(matches,key=lambda r:r[1])
 townGeo=town[tid]
 inst=[(j,r)for j,r in enumerate(meta[0])if key==addr(r[1],r[3])]
 hits=[(j,r)for j,r in enumerate(meta[1])if key==addr(*r[:2])]
 item=dict(osm=int(w.get('id')),units=len(t['addr:unit'].split(';')),levels=t.get('building:levels'),mapIndex=id,anchor=[x,z],cell=tile,structure=tid,matched=[(i,round(v,4))for i,v in matches],
           shopRow=shops.get(key),skyRow=sky.get(key),instanceRow=inst[0][0]if inst else None,objectId=inst[0][1][0]if inst else None,
           boxIds=[k for k,r in hits],nearestTo3531=round(townGeo.distance(town[3531]),2))
 if inst:
  j,r=inst[0]
  kind='shop'if 40<=r[0]<=43 else'home'
  assert (kind=='shop')==(item['shopRow'] is not None)
  assert len(hits)==1,(tid,inst,hits)
  pos=cover(hits[0][1])
 elif tid in plans:
  kind='village'
  used=[(j,r)for j,r in enumerate(meta[1])if cover(r).intersection(townGeo).area>10]
  pos=sh.union_all([cover(r)for j,r in used])
  item['boxIds']=[j for j,r in used]
 elif tid in (3531,3528) and not inst:
  kind='court'
  pos=cover(hits[0][1])
 else:
  kind='fixed'
  used=[(j,r)for j,r in enumerate(meta[1])if cover(r).intersection(townGeo).area>10]
  pos=sh.union_all([cover(r)for j,r in used])
  item['boxIds']=[j for j,r in used]
 item.update(kind=kind,contactIoU=round(iou(pos,townGeo),5),**assess(pos,townGeo))
 rows.append(item)
rows.sort(key=lambda x:x['nearestTo3531'])
print('site',len(rows),'extras',extra)
for r in rows:
 print(r['structure'],r['anchor'],r['kind'],r['objectId'],r['contactIoU'],len(r['paths']),len(r['lines']),r['nearestTo3531'])
(folder/'estate.json').write_text(json.dumps({'unconfirmed':extra,'rows':rows},indent=2)+'\n')
