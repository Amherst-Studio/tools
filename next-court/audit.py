"""Read latest packaged Courtyard world data and 3528 dry geometry. No live writes."""
import sys,math,struct,json,zlib,hashlib
from pathlib import Path
import shapely as sh
import numpy as np
sys.path[:0]=['scripts','scripts/park']
from amherst_2009 import read
from grade import Heights
from shapely.affinity import affine_transform
from shapely.geometry import shape

folder=Path('output/east-report/clearance-3528')
app=Path('Amherst Courtyard.app/Contents/Resources/Data/StreamingAssets/Amherst')
assets=Path('.source-versions/courtyard-release-01/Unity/Assets')
stage=json.loads((folder/'stage.json').read_text())
packet=json.load(open('scripts/next-court/3528/packet.json'))
report={'app':str(app)}
def index(dir):return json.loads((dir/'index.bin').read_bytes())
def readtile(dir,key):
 a,n,size=index(dir)[key]
 with (dir/'world.bin').open('rb')as f:
  f.seek(a);raw=zlib.decompress(f.read(n))
 assert len(raw)==size
 return raw
def unpack(raw):
 m=4+int.from_bytes(raw[:4],'little')
 return json.loads(raw[4:m]),np.frombuffer(raw,dtype='u1',offset=m,count=288*288*4).reshape(288,288,4),np.frombuffer(raw[m+288*288*4:],dtype='<f4').reshape(2,-1,3,3)
def digest(path):
 with path.open('rb')as f:return hashlib.file_digest(f,'sha256').hexdigest()
root=assets/'StreamingAssets/Amherst'
report['verified']={}
for name in ('routes.bin','survey.bin','grading.bin','overpasses.bin','walks.bin'):
 a=digest(app/name);b=digest(root/name)
 assert a==b,name
 report['verified'][name]=a
for k in ['0,-4','1,-4']:
 raw=readtile(app,k)
 assert raw==readtile(root,k)
 report['verified'][k]=hashlib.sha256(raw).hexdigest()
m0,t0,g0=unpack(readtile(app,'0,-4'))
m1,t1,g1=unpack(readtile(app,'1,-4'))
assert m0[1][0][:2]==[124.9,-474.8] and len(m0[1][0][5])==52
assert m1[0][3]==packet['alignment']['instance']and m1[1][8]==packet['alignment']['collider']
def solid(row):
 x,z,w,d,t,p=row;c,s=np.cos(t),np.sin(t)
 el=affine_transform(sh.box(-w/2,-d/2,w/2,d/2),[c,-s,s,c,x,z])
 return el if not p else el.intersection(sh.Polygon(np.array(p).reshape(-1,2)))
def project(p):
 g=sh.polygons(p[:,:,[0,2]].astype('f8'))
 return sh.union_all(g[sh.area(g)>1e-8],grid_size=.0001)
def geom(path):return np.fromfile(path,dtype='<f4').reshape(2,-1,3,3)
def sub(mesh,slots):
 return project(mesh[0][np.isin(mesh[1,:,0,0],slots)])
def trim(m):
 return [round(float(q),5)for q in m]
a=geom(folder/'near.bin');b=geom(folder/'far.bin')
published=g0[:,4717:]
assert len(published[0])==21209
cap3531=sub(published,[-10]);wall3531=solid(m0[1][0]);wall1110=solid(m0[1][-1])
old1733=sub(published,[-32]);old=solid(m1[1][8])
townWest=next(g for i,t,g in read('SWALK',(111,-429,181,-516))if i==1733)
paved=shape(packet['walk']['excerpt'])
street=json.load(open(app/'routes.bin'))['roads'][3438]
line=sh.LineString(np.asarray(street[2]).reshape(-1,2));pts=sh.get_coordinates(line)
widths=json.load(open(assets/'Resources/RoadRules.json'))['profile'][3438][3];assert len(widths)==len(pts)
# Bound a linearly varying width with the envelope of segment endpoint disks.
disks=[sh.Point(p).buffer(w/2,quad_segs=64)for p,w in zip(pts,widths)]
edge=sh.union_all([a.union(b).convex_hull for a,b in zip(disks,disks[1:])])
contact=solid(stage['collider']);guards=sh.union_all([solid(h)for h in stage['solids']])
new=project(a[0]);roof=sub(a,[-10]);walk=sub(a,[-19]);decks=sub(a,[-30]);far=project(b[0])
left=sh.box(0,-576,144,-432)
withoutRoad=project(published[0][~np.isin(published[1,:,0,0],[-32,-14])])
gaps={}
for name,body in [('all',new),('roof',roof),('solid',contact),('rails',guards),('steps',decks),('approach',walk),('far',far),('formerly',old)]:
 d={}
 for name2,target in [('3438-axis',line),('3438-width',edge),('1110',wall1110),('1733-packed',old1733),('3531-shell',cap3531),('3531-full',withoutRoad),('1733-east',paved),('1733-town',townWest)]:
  d[name2]={'gap':round(body.distance(target),5),'overlap':round(body.intersection(target).area,5)}
 d['west_m2']=round(body.intersection(left).area,5);d['bounds']=trim(body.bounds)
 gaps[name]=d
 print(name,'west',d['west_m2'],'gaps',[item['gap'] for key,item in d.items()if type(item)is dict])
report['gaps']=gaps
print('pack gap to eastern excerpt',old1733.distance(paved),'3438 recorded conflict depths',edge.intersection(wall1110).area)
print('new access overlap',gaps['approach']['1733-east'],'old to new',gaps['formerly']['1733-east'])
west=[idx for idx,r in enumerate(stage['solids'])if solid(r).intersects(left)]
report['westGuardCount']=len(west);report['westGuards']=west
print('west guards',len(west));print('existing other footprint clearance',sorted([(solid(r).distance(new),k,i)for k,m in enumerate((m0,m1))for i,r in enumerate(m[1])if k!=1 or i!=8])[:5])
for name,mesh in [('near',a),('far',b)]:
 x=mesh[0,:,:,0]
 print(name,len(x),'touch left',sum(x.min(1)<144),'straddle',sum((x.min(1)<144)&(x.max(1)>144)))
for j,q in enumerate(stage['decks']):
 print('deck',q['id'],q['n'],round(min(solid(r).bounds[0]for r in stage['solids'][j*6:j*6+6]),4))
(folder/'metrics.json').write_text(json.dumps(report,indent=2)+'\n')
def mask(k):
 d=(app/'walks.bin').read_bytes()
 for i in range(struct.unpack_from('<I',d,4)[0]):
  x,z,at,n=struct.unpack_from('<hhII',d,8+12*i)
  if (x,z)==k:return np.frombuffer(zlib.decompress(d[at:at+n],-15),dtype='u1').reshape(290,290,4)
 return np.zeros((290,290,4),dtype='u1')
def rawField(geom,tx):
 pix=mask((tx,-4))
 z,x=np.where(np.max(pix[:,:,2:],axis=-1)>128)
 hits=sh.intersects_xy(geom,tx*144+(x-.5)/2,-576+(z-.5)/2)
 return int(sum(hits))
terrain=Heights(assets)
links=[]
for item in packet['attached']:
 if item['layer']!='SWALK':continue
 polygon=shape(item['geometry'])
 t=a[0][a[1,:,0,0]==-19]
 xy=t[:,:,[0,2]]
 projected=sh.polygons(xy)
 own=sh.distance(projected,polygon)<.001
 geom=project(t[own])
 tip=sh.get_coordinates(polygon.intersection(paved.buffer(.0001)))
 contact=sh.get_coordinates(polygon.intersection(paved))
 q=t[own].reshape(-1,3);d=sh.distance(sh.points(q[:,[0,2]]),paved)
 tip=q[d<.001]
 lifts=tip[:,1]-terrain.height(*tip[:,[0,2]].T)
 links.append(dict(id=item['id'],area=polygon.area,missing=polygon.difference(geom).area,
                   edgeGap=geom.distance(paved),contactMetres=polygon.intersection(paved).length,
                   liftAtToe=trim([lifts.min(),lifts.max()])))
print('concrete',links)
report['links']=links
print('east excerpt',paved.bounds,paved.area,'packed walk blue',rawField(paved,1),'shared path to lane',paved.intersection(edge).area)
print('3528 ext. swalk to 3438',paved.distance(edge),'court to 3438',old1733.intersection(edge).area)
print('1,-4 walk slots',np.unique(g1[1,:,0,0].astype('i'),return_counts=True))
for k,r in enumerate(stage['decks']):
 print('deck',r['id'],'rise',round(r['drop'],4),'x',r['end'])
print('west-edge support',round(min(a[0][a[1,:,0,0]==-30][:,:,0].flatten()),4))
print('far path',np.unique(b[1,:,0,0].astype('i'),return_counts=True))
# Recreate historical substrate claims from raw path record 1733 vs the
# two local fits, limited to the unbuilt strip between their clip edges.
bridgeGap=townWest.intersection(sh.box(138.5,-493,151,-455))
print('gap recorded',round(bridgeGap.area,3),'buffer3438',round(edge.intersection(bridgeGap).area,3),'clear from new',round(bridgeGap.distance(new),3))
print('on 3438',line.intersection(bridgeGap).length,'recorded public field',rawField(bridgeGap,0),rawField(bridgeGap,1))
print('marks overlap',sum(r[0]==41 for r in m1[0]))
report['untreated']={'projectionM2':bridgeGap.area,'on3438M2':bridgeGap.intersection(edge).area,
 'recordedWalkAreaM2':paved.area,'existingPositiveCenters':rawField(paved,1),'easternWalkDistanceFromPacked':paved.distance(old1733)}
(folder/'metrics.json').write_text(json.dumps(report,indent=2)+'\n')
