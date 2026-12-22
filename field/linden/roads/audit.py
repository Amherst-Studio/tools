"""Read-only evidence check from repo root with alignment Python and Node 22.
Only stdout is written. Local GIS/aerial references are used for analysis only.
x east and z south in game meters. No signed inputs are changed.
"""
from pathlib import Path as P
import json,math
project=P('.source-versions/linden-pond-01')
R=project/'Unity/Assets/Resources'
S=project/'Unity/Assets/StreamingAssets/Amherst'
J=lambda p:json.loads(P(p).read_bytes())
rules=J(R/'RoadRules.json');roads=J(S/'routes.bin');survey=J('src/road-survey.json')
from heapq import heappop,heappush
from itertools import groupby
from collections import Counter
import shapely as s
nd=roads['nodes'];rd=roads['roads'];lookup={tuple(x[:2]):i for i,x in enumerate(nd)};edge={};banned=set()
for i,(name,t,pts)in enumerate(rd):
 xy=[*zip(pts[::2],pts[1::2])]
 for p,q in zip(xy,xy[1:]):
  if p not in lookup or q not in lookup:continue
  a,b=lookup[p],lookup[q];edge[a,b]=edge[b,a]=i
  if rules['profile'][i][0]==1:banned.add((b,a))
  if rules['profile'][i][0]==-1:banned.add((a,b))
def path(f,t):
 a,z=roads['stops'][f],roads['stops'][t]
 H=[];best={};parent={}
 def push(i,j,d):
  if d>=best.get(j,1e9):return
  parent[j]=i;best[j]=d
  heappush(H,(d+math.dist(nd[j][:2],z[:2]),j))
 for i,j in (a[-2:],a[-2:][::-1]):
  if (j,i) not in banned:push(-1,i,math.dist(nd[i][:2],a[:2]))
 while H:
  d,i=heappop(H)
  if i in z[-2:] and (i,sum(z[-2:])-i)not in banned:break
  for j in nd[i][2:]:
   if (i,j)not in banned:push(i,j,best[i]+math.dist(nd[i][:2],nd[j][:2]))
 seq=[i]
 while parent[seq[-1]]!=-1:seq.append(parent[seq[-1]])
 seq=seq[::-1]
 station=s.LineString([a[:2]]+[nd[i][:2] for i in seq]+[z[:2]])
 legs=[]
 for id,group in groupby(zip(seq,seq[1:]),lambda k:edge.get(k,-1)):
  segment=list(group);x,y=nd[segment[0][0]][:2],nd[segment[-1][1]][:2]
  legs.append((id,rd[id][0],x,y))
 return station,legs
trips=[(0,2),(2,3),(3,4),(0,3),(0,4)]
paths={e:path(*e) for e in trips}
corridor=s.union_all([v[0]for v in paths.values()])
import numpy as np,pyogrio,pyproj
base=P('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
db='/vsizip/{'+str(base.absolute())+'}/data/TOA_2009_Landbase.gdb'
def layer(name):
 info=pyogrio.read_info(db,layer='TOA09_'+name)
 crs=pyproj.CRS(info['crs']).sub_crs_list[0]
 to=pyproj.Transformer.from_crs(4326,crs,always_xy=True)
 fr=pyproj.Transformer.from_crs(crs,4326,always_xy=True)
 pad=60
 x,z,a,b=corridor.bounds
 bounds=to.transform_bounds(-72.515+(x-pad)/82350,42.39-(b+pad)/111090,-72.515+(a+pad)/82350,42.39-(z-pad)/111090)
 info,ids,raw,(tags,)=pyogrio.raw.read(db,layer='TOA09_'+name,return_fids=True,force_2d=True,columns=['TYPE'],bbox=bounds)
 def world(x,z):
  lon,lat=fr.transform(x,z)
  return (lon+72.515)*82350,(42.39-lat)*111090
 for fid,tag,geom in zip(ids,tags,s.transform(s.from_wkb(raw),world,interleaved=False)):
  if geom.distance(corridor)<23:yield int(fid),str(tag),geom
def ortho(x,z):
 n=2**19;lat=math.radians(42.39-z/111090);lon=x/82350-72.515
 return (lon+180)/360*n,(1-math.asinh(math.tan(lat))/math.pi)/2*n

def paint(x,z,r=13):
 hit=[]
 with (S/'paint.bin').open('rb') as f:
  for cx,cz,off,n in rules['index']:
   if abs(x-(cx+.5)*144)>76+r or abs(z-(cz+.5)*144)>76+r:continue
   f.seek(off); a=np.frombuffer(f.read(n),dtype=[('tag','u1'),('p','<u2',(3,2))])
   pts=a['p'].astype(float)/400+[cx*144-4,cz*144-4]
   keep=(abs(pts.mean(axis=1)-[x,z]).max(axis=1)<r+3)
   for t,p in zip(a['tag'][keep],pts[keep]):hit.append((int(t),s.Polygon(p)))
 return hit

import zlib
idx=J(S/'index.bin')
def cell(cx,cz):
 start,n,total=idx[f'{cx},{cz}']
 with (S/'world.bin').open('rb')as f:
  f.seek(start);buf=zlib.decompress(f.read(n))
 assert len(buf)==total
 j=4+int.from_bytes(buf[:4],'little')
 k=j+288*288*4
 return json.loads(buf[4:j]),np.frombuffer(buf[j:k],'u1').reshape(288,288,4),np.frombuffer(buf[k:],'<f4').reshape(2,-1,3,3)
def rgb(x,z):
 i,j=math.floor(x/144),math.floor(z/144)
 return pages[i,j][1][math.floor((z-144*j)*2),math.floor((x-144*i)*2)]

def xy(u,v,i=156541,j=193875):
 a,b=(u+i*256)/2**27,(v+j*256)/2**27
 return (a*360-180+72.515)*82350, (42.39-math.degrees(math.atan(math.sinh(math.pi*(1-2*b)))))*111090
pages={k:cell(*k)for k in [(1,6),(2,6)]}
import subprocess
def tile(i,j):
 code="""import{loadImage,createCanvas}from'@napi-rs/canvas'
 const t=createCanvas(256,256).getContext('2d'); t.drawImage(await loadImage(process.argv.at(-1)),0,0)
 process.stdout.write(Buffer.from(t.getImageData(0,0,256,256).data))
 """
 return np.frombuffer(subprocess.check_output(['node','--input-type=module','-e',code,f'.cache/road-survey/{i}-{j}.jpg']),dtype='u1').reshape(256,256,4)[:,:,:3].astype(float)

from hashlib import sha256
def sha(p):return sha256(P(p).read_bytes()).hexdigest()
assert sha(base)=='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff'
def nearby(x,z):return s.Point(x,z).distance(corridor)<18
route=[{'from':roads['stops'][a][3],'to':roads['stops'][b][3],'length':round(line.length,1),
         'roads':[i for i,name,p,q in legs]} for (a,b),(line,legs) in paths.items()]
posts=[r for r in J('src/traffic-posts.json')if nearby(*r[1:])]
blades=[r[:2]+r[6:] for r in rules['signs']if nearby(*r[:2])]
speed=[]
for x,z,h,m,i in J('src/town-speeds.json')['signs']:
 if not nearby(x,z):continue
 r,=[row for row in rules['marker']if len(row)>5 and row[5]==i]
 assert r[4]==m
 speed.append({'inspection':i,'mph':m,'source':[x,z],'pack':r[:2],'offset':round(math.dist([x,z],r[:2]),2)})
points=[p for p in survey['points'] if nearby(*p[1:3])]
bars=[b for b in rules['bars'] if nearby(*b[:2])]
cross=[];controls={};bumps=[]
for i,x,z,t in points:
 h=t.get('highway')
 if h=='crossing':
  d=s.Point(x,z).buffer(4)
  overlay=sum(p.intersection(d).area for j,p in paint(x,z,5)if j==0)
  cross.append(dict(id=i,xz=[x,z],white_m2_in_4m=round(overlay,2)))
 elif h in ('traffic_signals','stop','give_way'):
  found=[b for b in bars if b[9]==i]
  assert found and all(b[5]==dict(traffic_signals=3,stop=1,give_way=2)[h]for b in found)
  controls[i]=dict(kind=h,xz=[x,z],approach_roads=[b[8]for b in found],group=found[0][6])
 if t.get('traffic_calming')=='bump':bumps.append([i,x,z])
assert len(cross)==11 and [p['id']for p in cross if p['white_m2_in_4m']==0]==[6304679661]
assert len(controls[66764005]['approach_roads'])==len(controls[66734549]['approach_roads'])==4
assert [6300399597,289.4,974.2]in bumps and rd[555][2][14:16]==[289.4,974.2]
historical=[[fid,*[round(v,2) for v in g.centroid.coords[0]]]for fid,tag,g in layer("PAVE_MARK") if tag=='CROSSWALK']
assert len(historical)==42
# Relative brightness instead of pigment classification. Pixel (0,0) is top left.
# Avoid reading the tree shadow as paint between both visible returns.
T=tile(156541,193875)
L=T.mean(2)
def response(u):
 v=round(72.25+(u-112)*.092)
 return float(L[v-1:v+2,u].max()-np.mean(L[[v-3,v+3],u]))
sample_groups=[(112,131),(136,142)]
contrasts=[[round(response(u),1) for u in range(a,b)] for a,b in sample_groups]
assert all(np.median(q)>20 and min(q)>8 for q in contrasts),contrasts
# Tentative display widths only. No recommendation of legal controls, grade or collision changes.
ends=[[(111.5,72.5),(130.5,74)],[(135.5,74.95),(142.,75.7)]]
segments=[[[round(v,3) for v in xy(*p)]for p in part]for part in ends]
proposed=s.union_all([s.LineString(q).buffer(.14,cap_style='flat')for q in segments])
node=s.Point(289.4,974.2)
assert proposed.distance(node)<.5
assert not any(row[:2]in ([1,6],[2,6]) for row in rules['index'])
assert not any(proposed.intersects(poly)for t,poly in paint(*node.coords[0]))
# Confirm terrain classification and all four bilinear neighbors including 144 m cell boundary.
surface=Counter();visible_triangles=0;clearance=math.inf
for i in range(568,589):
 for j in range(1944,1956):
  x,z=i*.5+.25,j*.5+.25
  if s.box(x-.5,z-.5,x+.5,z+.5).intersects(proposed):
   surface[tuple(map(int,rgb(x,z)))]+=1
for meta,rgba,(pos,col)in pages.values():
 for t in pos:
  xz=t[:,[0,2]]
  if xz[:,0].max()<260 or xz[:,0].min()>320 or xz[:,1].max()<945 or xz[:,1].min()>1002:continue
  q=s.Polygon(xz)
  clearance=min(clearance,q.distance(proposed))
  if q.intersects(proposed):visible_triangles+=1
assert set(surface)=={(89,86,101,2)} and not visible_triangles
places=0
with (R/'Places.bytes').open('rb')as f:
 while n:=int.from_bytes(f.read(4),'little'):
  p,c=np.frombuffer(f.read(n),'<f4').reshape(2,-1,3,3)
  x,y,z=p.mean(1).T
  mask=np.hypot(x-113,z-269.2)<4
  if mask.any():
   # Surface colors from scripts/wildwood/paint.mjs linearized by model kit.
   colors=np.round(c[mask,0].astype(float),3)
   assert Counter(map(tuple,colors))==Counter({(.723,.701,.617):91,(.546,.533,.474):16})
   places+=int(mask.sum())
  if (p[:,:,0].max()<280 or p[:,:,0].min()>300 or p[:,:,2].max()<965 or p[:,:,2].min()>985):continue
  for row in p:
   assert not s.Polygon(row[:,[0,2]]).intersects(proposed)
assert places==107
evidence={
 'source':{'survey':survey['controlsDate'],'ortho':J('.cache/mass-ortho.json')['title'],'item':J('.cache/mass-ortho.json')['id'],
  'projection':'X east / Z south, metres relative to -72.515,42.39; OSM road observations and road graph © OpenStreetMap contributors (ODbL). Town of Amherst TOA09; assessment imagery credited to MassGIS. No imagery embedded.',
  'sha256':{str(p).removeprefix(str(project)+'/'):sha(p) for p in [R/'RoadRules.json',S/'routes.bin',S/'index.bin',R/'Places.bytes','src/traffic-posts.json','src/town-speeds.json','src/road-survey.json',base,'.cache/road-survey/156541-193875.jpg']}},
 'route_note':'A* over directed graph for surveyed stop endpoints. No lane offsets or steering. 18 m corridor for markers/observations. 23 m for 2009 CROSSWALK features. Nearby triangles indicate coverage only.',
 'routes':route,'unique_metres':round(corridor.length,1),
 'controls':controls,'manual_stops':[r for r in bars if r[9]<0],
 'campus_crossing_white_or_faded_faces_in_4m':{6304679661:places},'crossings':cross,'speed_signs':speed,'street_blades':blades,
 'unspecified_signposts_TOA09':posts,'crosswalk_lines_TOA09':historical,
 'osm_bumps':bumps,
 'south_band':{'osm':6300399597,'road':555,'tile':[19,156541,193875],'pixel_ends':ends,'world_ends':segments,'estimated_width_m':.28,
 'band_contrast_rgb_units':contrasts,'apron_samples':sum(surface.values()),'apron_RGBA':[89,86,101,2],
 'min_roadside_mesh_clearance_m':round(clearance,2),'material':'pale, pigment and wear uncertain','new_paint_pages':[[1,6],[2,6]],
 'recommendation':'If approved, add surface detail only. Do not infer a stop bar, traffic order or bump elevation from these data.'}
}
print(json.dumps(evidence,indent=2,allow_nan=False))
