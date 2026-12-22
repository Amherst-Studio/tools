"""Run from the repository root with alignment Python and Node 22 on PATH.
Optional argument gives the path to another copy of MiddleArrows.cs. Reads
the cached municipal GIS and 2025 ortho tile. Does not build or write assets.
"""
from pathlib import Path as P
import json,math
R=P('Unity/Assets/Resources'); S=P('Unity/Assets/StreamingAssets/Amherst')
J=lambda p:json.loads(P(p).read_bytes())
rules=J(R/'RoadRules.json');roads=J(S/'routes.bin');survey=J('src/road-survey.json')
import shapely as s
rd=roads['roads']
corridor=s.box(260,589,315,608)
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
pages={k:cell(*k)for k in [(1,4),(2,4)]}
import subprocess
def tile(i,j):
 code="""import{loadImage,createCanvas}from'@napi-rs/canvas'
 const t=createCanvas(256,256).getContext('2d'); t.drawImage(await loadImage(process.argv.at(-1)),0,0)
 process.stdout.write(Buffer.from(t.getImageData(0,0,256,256).data))
 """
 return np.frombuffer(subprocess.check_output(['node','--input-type=module','-e',code,f'.cache/road-survey/{i}-{j}.jpg']),dtype='u1').reshape(256,256,4)[:,:,:3].astype(float)

T=tile(156541,193868)
L=T.mean(2)
def pixel(x,z):
 u,v=ortho(x,z)
 return (u-156541)*256,(v-193868)*256
arrows={f:s.Polygon(list(g.geoms[0].coords)) for f,t,g in layer("PAVE_MARK")if f in (20246,20247,20248)}

def raster(g):
 q=np.array([pixel(*u)for u in g.exterior.coords],float)
 return s.Polygon(q)
def register(g):
 poly=raster(g);x,z,r,b=poly.bounds
 X,Z=np.meshgrid(np.arange(math.floor(x*4),math.ceil(r*4),1)/4+.125,np.arange(math.floor(z*4),math.ceil(b*4),1)/4+.125)
 pts=s.contains_xy(poly,X,Z)
 xi,zi=X[pts],Z[pts]
 dx,dz=np.meshgrid(np.arange(-6,9,.25),np.arange(-10,2,.25))
 sx=np.floor(xi[None,:]+dx.flatten()[:,None]).astype(int)
 sz=np.floor(zi[None,:]+dz.flatten()[:,None]).astype(int)
 lum=L[sz,sx]
 means=lum.mean(axis=1).reshape(dx.shape)
 point=np.unravel_index(means.argmax(),means.shape)
 return means,dx,dz,point
fits={i:register(g)for i,g in arrows.items()}
M=sum((v-v.min())/(v.max()-v.min())for v,u,w,q in fits.values())
global_pt=np.unravel_index(M.argmax(),M.shape)
_,u,w,_=fits[20246]
from shapely.affinity import translate
def shift(g,p):
 x,z=xy(u[p],w[p],j=193868)
 a,b=xy(0,0,j=193868)
 return translate(g,x-a,z-b)

targets={i:shift(g,global_pt)for i,g in arrows.items()}
def clearance(pos,g):
 x,z,a,b=g.bounds
 keep=(pos[:,:,0].max(1)>x-8)&(pos[:,:,0].min(1)<a+8)&(pos[:,:,2].max(1)>z-8)&(pos[:,:,2].min(1)<b+8)
 q=pos[keep]
 return round(min([s.Polygon(t[:,[0,2]]).distance(g)for t in q]+[8]),3)
places=[]
with (R/'Places.bytes').open('rb')as fh:
 while n:=int.from_bytes(fh.read(4),'little'):
  p,c=np.frombuffer(fh.read(n),'<f4').reshape(2,-1,3,3)
  places.append(p)

from hashlib import sha256
import json
dst=P(__file__).resolve().parent
def texels(h):
 x,z,a,b=h.bounds
 for i in np.arange(math.floor(x)-.75,a+1,.5):
  for j in np.arange(math.floor(z)-.75,b+1,.5):
   if s.box(i-.5,j-.5,i+.5,j+.5).intersects(h):yield tuple(map(int,rgb(i,j)))
def stats(g,X,T):
 points=np.array(X,'f4').astype(float)
 tri=points[np.array(T)].reshape((-1,3,2))
 areas=np.linalg.det((tri[:,1:3]-tri[:,0:1]))/2
 assert areas.min()>0
 fill=s.union_all(s.polygons(tri))
 difference=fill.symmetric_difference(g).area
 assert difference<.001 and abs(areas.sum()-fill.area)<.00001
 assert fill.geom_type=='Polygon' and not len(fill.interiors)
 for row in tri:
  for axis in [row[:,0],row[:,1],row.sum(1)]:
   for side in range(math.floor(min(axis)/3)*3,math.ceil(max(axis)/3)*3+1,3):
    assert not min(axis)+.00015<side<max(axis)-.00015
 q=list(texels(fill))
 assert set(q)=={(89,86,101,2)}
 world=min(clearance(p[2][0],fill)for p in pages.values())
 campus=min(clearance(p,fill)for p in places)
 x,z=g.centroid.coords[0]
 road=min([g.distance(p)for k,p in paint(x,z)]+[8])
 assert min(world,campus,road)>2.9
 return dict(vertices=len(X),triangles=len(tri),min_triangle_m2=round(areas.min(),7),mask_count=len(q),world_clearance_to_8m=world,campus_clearance_to_8m=campus,paint_clearance_to_8m=round(road,3),packed_area_m2=round(fill.area,7),symmetric_difference_m2=round(difference,7))
def route(fid,g):
 links={20246:[2643,2645],20247:[2643],20248:[2644]}
 contacts=[]
 for key in links[fid]:
  coords=list(zip(rd[key][2][0::2],rd[key][2][1::2]))
  assert rules['profile'][key][0]==1
  closest=min((s.LineString([a,b]).distance(g),a,b)for a,b in zip(coords,coords[1:]))
  contacts.append(dict(road=key,from_xz=closest[1],to_xz=closest[2],distance=round(closest[0],4)))
 return contacts
import re,sys
def components(g):
 fid=next(i for i,h in targets.items()if g is h)
 text=(P(sys.argv[1])if len(sys.argv)>1 else dst/'MiddleArrows.cs').read_text()
 assert text.count('Place(')==4
 body=re.search(r'// Town feature '+str(fid)+r'\s+Place\((\d+),new float\[\]\{([^}]+)\},new int\[\]\{([^}]+)\}\);',text)
 assert body and int(body[1])=={20246:24,20247:26,20248:20}[fid]
 q=np.array([float(x)for x in re.findall(r'([\d.]+)f',body[2])]).reshape(-1,2)
 T=[int(n) for n in re.findall(r'\d+',body[3])]
 assert set(T)==set(range(len(q)))
 return q,T
def evidence():
 sha=lambda p:sha256(P(p).read_bytes()).hexdigest()
 assert sha(base)=='dbdfffcfd5fcc1ce58caefc97fc2507ff32768a7c45d53a5861395543f1a68ff'
 currentTile=P('.cache/road-survey/156541-193868.jpg')
 doc=dict(description='Amherst Regional Middle School bus turning loop, three surviving directional arrow outlines',reference_paint='Town of Amherst 2009 landbase TOA09_PAVE_MARK TYPE=DIRECTIONAL, original rings',crs='EPSG 2249 to 4326, local east and south metres',reference_registration='MassGIS Massachusetts 2025 Aerial Imagery 19/156541/193868. Coordinates measured relative to north-west tile corner, east right and south down.',item=J('.cache/mass-ortho.json')['id'],corridor='OpenStreetMap contributors, ODbL. '+survey['controlsDate'],inputs={str(p):sha(p)for p in [base,currentTile,R/'RoadRules.json',S/'routes.bin',R/'Places.bytes',S/'index.bin']},translation_pixel=[u[global_pt],w[global_pt]],translation_m=[.2761,-.93537],qualification='One shared translation across all outlines. 0.22 m/px. Width, exact pigment, edge wear and residual sub-pixel registration are uncertain. Rendering only. No new travel direction or legal rule is inferred.',marks=[])
 for fid,g in targets.items():
  v,du,dv,q=fits[fid]
  X,T=components(g)
  doc['marks'].append(dict(id=fid,road=route(fid,g),before=np.round(arrows[fid].exterior.coords,5).tolist(),center_xz=np.round(g.centroid.coords[0],4).tolist(),individual_response_pixel=[du[q],dv[q]],mean_rgb_unregistered=round(v[40,24],1),mean_rgb_registered=round(v[global_pt],1),mean_rgb_individual=round(v[q],1),**stats(g,X,T)))
 return doc

assert __debug__ and global_pt is not None
record=J(dst/'evidence.json')
actual=json.loads(json.dumps(evidence()))
assert record==actual,'changed registration, municipal features, terrain, assets or surface triangles'
assert sum(v['triangles'] for v in actual['marks'])==76
for row in actual['marks']:
 print('TOA09',row['id'],row['center_xz'],row['triangles'],'faces',row['mask_count'],'support texels')
