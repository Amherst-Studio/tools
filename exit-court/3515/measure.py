"""Create a repeatable 3515 property record from cached evidence.
Run source-las.py with the roof-scan environment, then view-axis.py
and this file with the alignment environment. Optional argument is a
frozen Unity/Assets directory containing the unconverted storefront.
"""
from pathlib import Path
import sys, math, json, struct, zlib, hashlib
import xml.etree.ElementTree as ET
import numpy as np
import shapely as sh
sys.path[:0]=['scripts']
from amherst_2009 import read, file, feet, local, pyogrio
from roof_fit import ground
out=Path(__file__).parent
def readjson(p): return json.loads(Path(p).read_bytes())
def rnd(a,n=5): return np.round(a,n).tolist()
def score(g):
    return dict(areaM2=rnd(g.area),iou=rnd(g.intersection(wall).area/g.union(wall).area),
        excessM2=rnd(g.difference(wall).area),missM2=rnd(wall.difference(g).area))
def rot(t): return np.array([[math.cos(t),-math.sin(t)],[math.sin(t),math.cos(t)]])
def rect(t,w,d):return sh.Polygon(np.array([[-w,-d],[w,-d],[w,d],[-w,d]])*.5@rot(t).T+[X,Z])
estate=next(q for q in readjson('scripts/next-court/estate.json')['rows'] if q['structure']==3515)
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.source-versions/east-court-release-01/Unity/Assets')
base=root/'StreamingAssets/Amherst'
pos,n,size=readjson(base/'index.bin')['0,-3']
with (base/'world.bin').open('rb') as f:
    f.seek(pos)
    cell=zlib.decompress(f.read(n))
assert len(cell)==size
meta=json.loads(cell[4:4+int.from_bytes(cell[:4],'little')])
match=[(j,row) for j,row in enumerate(meta[0]) if row[1:4:2]==[141.8,-406.5]]
assert len(match)==1
instID,inst=match[0]
assert inst[:4]==[41,141.8,12.897,-406.5] and estate['anchor']==inst[1:4:2]
typ,X,H,Z,oldYaw,sx,_,sz=inst
assert abs(ground(X,Z)-95-H)<=.00051
match=[(j,row) for j,row in enumerate(meta[1]) if row[:2]==[X,Z]]
assert len(match)==1
colID,body=match[0]
old=rect(body[4],*body[2:4]).intersection(sh.Polygon(np.array(body[5]).reshape(-1,2)))
window=(111,-373,174,-446)
wall=next(g for i,t,g in read('STRUCTURES',window) if i==3515)
points=sh.get_coordinates(wall)[:-1]
edges=np.roll(points,-1,axis=0)-points
yaw=np.angle(np.sum(np.linalg.norm(edges,axis=1)*np.exp(4j*np.arctan2(edges[:,1],edges[:,0]))))/4
R=rot(yaw)
uv=(points-[X,Z])@R
buf=(root/'Resources/Storefronts.bytes').read_bytes()
count=struct.unpack_from('<I',buf,4)[0]
shop=np.frombuffer(buf[-32*count:],dtype='<f4').reshape(-1,8)
sky=np.fromfile(root/'Resources/Skyline.bytes',dtype='<f4').reshape(-1,8)
def locate(buf,a,b):
    hits=np.flatnonzero((abs(buf[:,a]-X)<.001)&(abs(buf[:,b]-Z)<.001))
    assert len(hits)==1
    return int(hits[0])
with (base/'kit.bin').open('rb') as f:
    for _ in range(typ):
        k=struct.unpack('<I',f.read(4))[0]
        f.seek(k,1)
    k=struct.unpack('<I',f.read(4))[0]
    mesh=np.frombuffer(f.read(k//2),'<f4').astype('f8').reshape(-1,3,3)
projected=sh.polygons(mesh[:,:,[0,2]]*[sx,sz]@rot(oldYaw).T+[X,Z])
visible=sh.union_all(projected[sh.area(projected)>1e-7],grid_size=.0001)
def slice_layer(name):
    a,b,A,B=window
    _,ids,records,(types,)=pyogrio.raw.read(file,layer='TOA09_'+name,columns=['TYPE'],bbox=(*feet(a,b),*feet(A,B)),return_fids=True)
    for i,t,b in zip(ids,types,sh.from_wkb(records)):
        yield int(i),t,b
def feature(layer,i,t,b):
    p=sh.get_coordinates(b,include_z=True)
    if 'Polygon' in b.geom_type:p=p[:-1]
    xy=local(p[:,:2])
    entry=dict(layer=layer,id=i,type=t,xy=rnd(xy),uv=rnd((xy-[X,Z])@R),estimatedGroundM=rnd([ground(x,z)-95-H for x,z in xy],4))
    if np.isfinite(p[:,2]).all():entry['rawZRelativeM']=rnd(p[:,2]*1200/3937-95-H,4)
    return entry
records={name:{i:(t,b,sh.transform(b,local)) for i,t,b in slice_layer(name)} for name in ['STRUCTURES','SWALK','SWALK_CL','INFRA']}
top=feature('STRUCTURES',3515,*records['STRUCTURES'][3515][:2])
assert np.allclose(top['xy'],points,atol=.00001)
src=np.load(out/'returns.npy')
x,z,h=src.T.astype('f8')
sel=(x>115)&(x<172)&(z>-438)&(z<-378)
x,z,h=x[sel],z[sel],h[sel]-95-H
u,v=(np.column_stack((x-X,z-Z))@R).T
def fit(m):
    a,b=u[m],h[m]
    train=np.floor(a*2+v[m]*3).astype(int)%4!=0
    valid=train.copy()
    for _ in range(4):
        slope,intercept=np.polyfit(a[valid],b[valid],1)
        valid=train&(abs(b-(slope*a+intercept))<.2)
    test=abs(b-(slope*a+intercept))[~train]
    assert len(test)>5 and valid.sum()>28 and np.median(test)<.08
    return dict(slope=rnd(slope,7),intercept=rnd(intercept,7),usable=int(valid.sum()),train=int(train.sum()),
        check=len(test),medianCheckError=rnd(np.median(test)),p90CheckError=rnd(np.percentile(test,90)))
sections=[]
def edge(a,b):return rnd(np.mean(uv[[a,b],1]))
def add(tag,l,r,t,b,m=None):
    sample=(v>l+.16)&(v<r-.16)&(u>t+.12)&(u<b-.12)&(h>4)&(h<10)
    planes=[fit(sample)] if m is None else [fit(sample&(u<m-.14)),fit(sample&(u>m+.14))]
    def at(x):return min(p['slope']*x+p['intercept'] for p in planes)
    row=dict(id=tag,along=[l,r],across=[t,b],profile='shed' if m is None else 'gable',planes=planes,edgeHeights=rnd([at(t),at(b)]))
    if m is not None:
        a,b=planes
        q=(b['intercept']-a['intercept'])/(a['slope']-b['slope'])
        row['ridgeAtAndHeight']=rnd([q,at(q)])
    sections.append(row)
add('A',edge(0,1),edge(22,23),rnd(uv[0,0]),rnd(uv[1,0]))
add('B',edge(22,23),edge(20,21),rnd(uv[22,0]),rnd(uv[6,0]),-2.84)
add('C',edge(10,11),edge(18,19),rnd(uv[19,0]),rnd(uv[11,0]),.94)
add('D',edge(18,19),edge(16,17),rnd(uv[17,0]),rnd(uv[16,0]))
bounds=2*np.max(np.abs(uv),axis=0)+.004
p,q=sections[1]['planes'][1],sections[2]['planes'][0]
joint=rnd((q['intercept']-p['intercept'])/(p['slope']-q['slope']))
packet={'structure':3515,'osm':217241424,'massgis':'116573_905289','anchor':[X,H,Z],
  'yaw':rnd(yaw,9),'centroid':rnd(wall.centroid.coords[0]),'area_m2':rnd(wall.area),'groundMetres':95+H,
  'worldRing':rnd(points),'localRing':rnd(uv),'transverse':'u','longitudinal':'v','sections':sections,'ringZRelativeM':top['rawZRelativeM'],
  'dimensions':dict(overlapU=joint),
  'alignment':dict(proposedCollider=[X,Z,*rnd(bounds),rnd(yaw,9),rnd(points.ravel())])}

print('B/C',joint)
assert inst[:4]==[41,141.8,12.897,-406.5] and len(points)==24 and abs(wall.area-252.1155)<.001
assert abs(score(old)['iou']-estate['contactIoU'])<1e-4
state=next(q for q in readjson('.cache/roof-scan/structures/gables-east.geojson')['features'] if q['properties']['STRUCT_ID']=='116573_905289')
assert state['properties']['SOURCEDATE']==20110000
stateGeo=sh.transform(sh.from_geojson(json.dumps(state['geometry'])),lambda p:(p-[-72.515,42.39])*[82350,-111090])
assert abs(score(stateGeo)['iou']-.64431)<.0001
attached=[]
common=records['SWALK'][1733][2]
commonWindow=sh.box(138,-432,164,-378)
clipped=common.intersection(commonWindow)
def record(layer,i):
 t,b,g=records[layer][i]
 e=feature(layer,i,t,b)
 e['geometry']=json.loads(sh.to_geojson(sh.set_precision(g,.00001)))
 e['townClearanceM']=rnd(g.distance(wall))
 if layer=='SWALK_CL':
  e['oldOverlapM']=rnd(g.intersection(old).length)
  e['observedOverlapM']=rnd(g.intersection(wall).length)
 else:
  e['oldOverlapM2']=rnd(g.intersection(old).area)
  e['observedOverlapM2']=rnd(g.intersection(wall).area)
 return e,g
for layer,ids in [('STRUCTURES',[3835,3833,3831,3828,3824,3820]),('SWALK',[1714,1709,1703]),('SWALK_CL',[3321,3322,3255])]:
 for i in ids:
  e,g=record(layer,i)
  assert g.distance(wall)<.001
  if layer=='SWALK_CL':
   idx=0 if i in [3321,3322]else -1
   e['estimatedEntranceUV']=e['uv'][idx]
   e['wallEndpointIndex']=idx
   e['wallEdge']={3321:[3,4],3322:[7,8],3255:[13,14]}[i]
   e['privateWalk']={3321:1714,3322:1709,3255:1703}[i]
   assert e['observedOverlapM']<.0005 and e['oldOverlapM']>.49
  elif layer=='SWALK':
   # Preserve raw feature arrays, use the edge at the building first
   # in the model polygon so its order matches the previous court.
   ring=e['xy'][2:]+e['xy'][:2]
   e['geometry']={'type':'MultiPolygon','coordinates':[[ring+[ring[0]]]]}
   e['join1733']=rnd(sh.get_coordinates(g.intersection(common)))
   e['jointMetres']=rnd(g.intersection(common).length)
   assert e['jointMetres']>1.2 and e['observedOverlapM2']<.001 and len(ring)==4
  else:
   e['estimatedDeckAccessUV']=rnd([max(a[0] for a in e['uv']),np.mean([a[1] for a in e['uv']])])
   low=h[sh.contains_xy(g,x,z)&(h<2)]
   e['lowLidarReturnsBelow2M']=rnd(np.sort(low),3)
   assert e['observedOverlapM2']<.001
  attached.append(e)
packet['attached']=attached
packet['pad']=record('SWALK',2363)[0]
packet['pad']['note']='Concrete pad against southern edge. Purpose unknown. It does not establish an additional door or drain.'
public=[]
for i,(k,rs)in enumerate(readjson('src/public-walks.json')):
 xs=[p[0]for p in rs[0]]
 if min(xs)>235 or max(xs)<52:continue
 shape=sh.Polygon(rs[0],rs[1:]).buffer(0)
 if shape.distance(wall)<80:public.append(dict(id=i,townClearanceM=rnd(shape.distance(wall))))
public.sort(key=lambda e:e['townClearanceM'])
packet['walk']=dict(layer='SWALK',id=1733,type='BITUMINOUS',excerptBoundsEastSouth=list(commonWindow.bounds),
 excerpt=json.loads(sh.to_geojson(sh.set_precision(clipped,.00001))),
 throughLines=[record('SWALK_CL',i)[0]for i in [2795,2799,3775,3774,2798,3776,2667]],
 oldOverlapM2=rnd(common.intersection(old).area),townClearanceM=rnd(common.distance(wall)),publicWalks=public,
 historicalInfrastructure=[record('INFRA',i)[0]for i in [3828,3835]],
 note='A clipped reference for geometry checks. Keep separate from the southern connector. The centerlines retain their source direction. INFRA 3835 is a light and STRUCTURES 3835 is a deck.')
other=sh.box(144,-432,288,-288)
packet['alignment'].update(source='Direct packed read from Unity world, Storefronts and Skyline before replacing 3515. Resolve mutable row IDs by anchor.',
 mapIndex=estate['mapIndex'],cell=[0,-3],instanceIndex=instID,instance=inst,colliderIndex=colID,collider=body,
 storeRow=locate(shop,1,3),skyRow=locate(sky,0,2),
 legacyCollider=score(old),legacyVisibleMesh=score(visible),massGIS=score(stateGeo),osmTownIoU=estate['matched'][0][1],
 seam=dict(westCell=[0,-3],eastCell=[1,-3],eastMax=rnd(wall.bounds[2]),eastAreaM2=rnd(wall.intersection(other).area),
   eastAttachedM2=rnd(sum(records[e['layer']][e['id']][2].intersection(other).area for e in attached[:9])),
   note='Keep 0,-3 as owner. Parts of three private walks lie in 1,-3. Check 1714 at the outermost corner x=151.03598, z=-415.67044. Beyond x=151 the 7 m walk lookup skips 0,-3.'))

# Parse the one matched OSM way independently of the generated collider.
raw=ET.parse('.cache/east.osm').getroot()
way=raw.find("way[@id='217241424']")
tags={row.get('k'):row.get('v')for row in way.iter('tag')}
assert tags['addr:housenumber']=='497' and tags['addr:street']=='East Pleasant Street'
assert tags['building:levels']=='2' and len(tags['addr:unit'].split(';'))==6
nodes={n.get('id'):((float(n.get('lon'))+72.515)*82350,(42.39-float(n.get('lat')))*111090) for n in raw.iter('node')}
osm=sh.Polygon([nodes[e.get('ref')]for e in way.iter('nd')])
assert abs(score(osm)['iou']-estate['matched'][0][1])<.0001
anchor=readjson('src/map.json')['buildings'][estate['mapIndex']]
assert anchor[:2]==[X,Z] and anchor[5]==2
packet['alignment']['osmTownIoU']=score(osm)['iou']
packet['alignment']['structureMatch']=dict(osmLevels=2,osmUnitCount=6,street='East Pleasant Street',number=497,
  note='Building identity comes from largest spatial overlap of the 497 East Pleasant address with a single TOA09 structure. Neither doors nor siding were inferred from a street address.')
packet['alignment']['surfaces']=dict(legacyBroadPhase=body[:5],mapFrameYaw=oldYaw,
  correctedLongAxisRad=rnd(yaw+math.pi/2,9),broadPhasePaddingMetres=.004,
  oldAnchorHeightDeltaM=rnd(H+95-ground(X,Z),7),
  note='The yaw stored for the replacement rotates +u. +v runs along the length. The legacy record aligns its long side to local x. Do not preserve a width-axis swap.')
packet['alignment']['sightlines']=readjson(out/'sightlines.json')
packet['alignment']['sightlineNote']='Predicted unclipped bounds from source walk reproduction, 1920×1080 with 58 degree vertical lens. Compare fork.png and approach.png in output/east-final-east. The rendered 3515 left edge and roofline are within roughly five pixels of the predictions. The distant smaller shop left of this one is 3500. Swapped models change the visible occlusion.'
def roof_height(row,q):return np.min([p['slope']*q+p['intercept']for p in row['planes']],axis=0)
def cover(q,vv):
 return np.max([np.where((t['along'][0]<=vv)&(vv<=t['along'][1]),roof_height(t,q),-np.inf)for t in sections],axis=0)
a,b,c,d=sections
mask=sh.contains_xy(wall,x,z)
overlap=mask&(v>c['along'][0])&(v<b['along'][1])&(u>c['across'][0])&(u<b['across'][1])&(h>4)&(h<9)
observation=[]
for q,t,w in zip(u[overlap],v[overlap],h[overlap]):
 expected=cover(q,t)
 observation.append(dict(uvh=rnd([q,t,w]),predicted=rnd(expected),residualM=rnd(expected-w),
      planeB=rnd(roof_height(b,q)),planeC=rnd(roof_height(c,q))))
assert len(observation)==3
projections=[]
for i,j,inside in [(3,4,1.183),(7,8,1.183),(13,14,5.035)]:
 edgeU=np.mean(uv[[i,j],0]);l,t=uv[i,1],uv[j,1]
 sample=mask&(u>inside)&(u<edgeU)&(v>l)&(v<t)
 upper=sample&(h>4)&(h<9)
 err=np.abs(cover(u[upper],v[upper])-h[upper])
 projections.append(dict(edgeU=rnd(edgeU),along=rnd([l,t]),sampleCountBelow5=int(sum(sample&(h<5))),
     roofSamples=int(upper.sum()),medianPlaneErrorM=rnd(np.median(err)),p90PlaneErrorM=rnd(np.percentile(err,90))))
assert all(p['medianPlaneErrorM']<.05 for p in projections)
las=readjson(out/'laser.json')
allfits=[p for q in sections for p in q['planes']]
assert len(allfits)==6 and len(src)==las['points']and int(mask.sum())==1185
inBand=mask&(h>4)&(h<9)&(v>a['along'][0])&(v<d['along'][1])
dev=np.abs(cover(u[inBand],v[inBand])-h[inBand])
packet['laser']=dict(manifest='laser.json',cacheProject=las['project'],blocks=len(las['blocks']),
  filteredPoints=len(src),insideRing=int(mask.sum()),heightBand4To9=int(inBand.sum()),
  untrimmedBandErrorsM=dict(median=rnd(np.median(dev)),p90=rnd(np.percentile(dev,90)),p95=rnd(np.percentile(dev,95)),worst=rnd(dev.max())),
  training=sum(j['train']for j in allfits),retainedTraining=sum(j['usable']for j in allfits),check=sum(j['check']for j in allfits),
  method='Fit each plane using points in the core section, excluding 120 mm from side edges, 160 mm near transitions, and 140 mm on each side of the initial ridge. Withhold floor(2u+3v) mod 4 = 0. Four iterations reject training residuals over 0.2 m. Check errors refer to withheld points within the 2015 scan. The full 4–9 m band includes edge effects, eave projections, overlap, and outliers.')
packet['dimensions'].update(
 frame='Meters east, up, south. Map x=141.8+u*cos(yaw)-v*sin(yaw), z=-406.5+u*sin(yaw)+v*cos(yaw). Unity Z=-z. Add 12.897 to local heights for the native y coordinate. The entrance side is +u, six decks face −u, and v increases southward.',
 recipe='Clip the four runs A–D to the measured ring. A and D are single slopes. B and C are gables, taking the lower plane per u. Extend the easterly slopes to the three projecting entry walls. The source heights support these extensions.',
 transition='The 0.22169 m B/C overlap spans local v=5.22574..5.44743. Their opposing planes meet at u=−0.94126. The proposed high envelope agrees with the two outside shoulder elevations, but the first of three returns is much closer to C. Survey evidence does not resolve flashings or the exact valley.',
 observationsBC=observation,projectionSamples=projections,
 uncertainty='24 surveyed exterior vertices. The 2009 layer may include roof overhangs. Use surveyed outlines for contact only as a project convention. Entrances use SWALK_CL endpoints. The six deck access centers are inferred. No source confirms actual doors, glazing, interior layout, stair counts or the use of concrete pad 2363.',
 elevations='Town Z in US survey feet converted by 1200/3937, then reduced by 107.897 m. The current surface at the stored anchor differs by 0.5 mm from the unrounded terrain sample. Low deck returns vary, including rails and obstructions. The proposed 0.42 m landing height is an art estimate, not a measurement.')
sources=readjson('scripts/next-court/3528/packet.json')['sources']
sources[1]['use']='Restricted local clip of 11 previously cached USGS source blocks. SHA-256 checked against src/village-tiles.json and src/cushman-tiles.json. Non-withheld class 1 last returns. See laser.json for exact hashes. No new remote data.'
sources[2]['use']='2011 ROLTA roofprint 116573_905289. Cross-reference by proximity and overlap only. The more detailed 2009 town outline supplies the wall geometry.'
sources[3]['url']='https://www.openstreetmap.org/way/217241424'
sources[3]['use']='Identity, anchor and reported level count. Map row 22212.'
sources[4]['use']='Context in .cache/exit-ref/registered.png. No facade claims from overhead imagery.'
packet['sources']=sources
(out/'packet.json').write_text(json.dumps(packet,indent=1,ensure_ascii=False,allow_nan=False)+'\n')
print('Laser',packet['laser'])
print('B/C',observation)
print('Projection',projections)
