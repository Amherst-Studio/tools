"""Build one 3528 provenance and geometry record. Run from repository root:
.cache/alignment/tools/bin/python -B scripts/next-court/3528/measure.py
Reads cached sources only. Requires the recorded pre-3528 building to be present.
"""
from pathlib import Path
import sys, math, json, struct, zlib, hashlib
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
estate=next(q for q in readjson('scripts/next-court/estate.json')['rows'] if q['structure']==3528)
root=Path('Unity/Assets')
base=root/'StreamingAssets/Amherst'
pos,n,size=readjson(base/'index.bin')['1,-4']
with (base/'world.bin').open('rb') as f:
    f.seek(pos)
    cell=zlib.decompress(f.read(n))
assert len(cell)==size
meta=json.loads(cell[4:4+int.from_bytes(cell[:4],'little')])
match=[(j,row) for j,row in enumerate(meta[0]) if row[1:4:2]==[152.4,-461.4]]
assert len(match)==1
instID,inst=match[0]
assert inst[:4]==[41,152.4,12.857,-461.4] and estate['anchor']==inst[1:4:2]
typ,X,H,Z,oldYaw,sx,_,sz=inst
assert abs(ground(X,Z)-95-H)<.00001
match=[(j,row) for j,row in enumerate(meta[1]) if row[:2]==[X,Z]]
assert len(match)==1
colID,body=match[0]
old=rect(body[4],*body[2:4]).intersection(sh.Polygon(np.array(body[5]).reshape(-1,2)))
window=(132,-436,174,-491)
wall=next(g for i,t,g in read('STRUCTURES',window) if i==3528)
points=sh.get_coordinates(wall)[:-1]
edges=np.roll(points,-1,axis=0)-points
yaw=np.angle(np.sum(np.linalg.norm(edges,axis=1)*np.exp(4j*np.arctan2(edges[:,1],edges[:,0]))))/4
R=rot(yaw)
uv=(points-[X,Z])@R
assert len(points)==26 and wall.is_valid and abs(wall.area-253.39612)<.001
assert abs(score(old)['iou']-estate['contactIoU'])<1e-4
state=next(q for q in readjson('.cache/roof-scan/structures/gables-east.geojson')['features'] if q['properties']['STRUCT_ID']=='116584_905344')
assert state['properties']['SOURCEDATE']==20110000
stateGeo=sh.Polygon((np.array(state['geometry']['coordinates'][0])-[-72.515,42.39])*[82350,-111090])
assert score(stateGeo)['iou']>.45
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
top=feature('STRUCTURES',3528,*records['STRUCTURES'][3528][:2])
assert np.allclose(top['xy'],points,atol=.00001)
src=np.load('.cache/entries/district.npy')
assert len(src)==readjson('src/village-tiles.json')['points']
x,z,h=src.T.astype('f8')
sel=(x>131)&(x<175)&(z>-493)&(z<-434)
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
add('A',edge(0,1),edge(24,25),rnd(uv[0,0]),rnd(uv[1,0]))
add('B',edge(24,25),edge(6,7),rnd(uv[24,0]),rnd(uv[6,0]),-.86)
add('C',edge(22,23),edge(20,21),rnd(uv[22,0]),rnd(uv[8,0]))
add('D',edge(20,21),edge(18,19),rnd(uv[20,0]),rnd(uv[11,0]),-4.55)
add('E',edge(18,19),edge(16,17),rnd(uv[18,0]),rnd(uv[16,0]))
p,q=sections[1]['planes'][0],sections[2]['planes'][0]
joint=rnd((q['intercept']-p['intercept'])/(p['slope']-q['slope']))
attached=[]
for layer,ids in [('STRUCTURES',[3858,3856,3854,3852,3851,4450]),('SWALK',[1791,1750,1745]),('SWALK_CL',[3242,3243,3244])]:
    for i in ids:
        t,b,g=records[layer][i]
        assert g.distance(wall)<.001
        entry=feature(layer,i,t,b)
        entry['geometry']=json.loads(sh.to_geojson(sh.set_precision(g,.00001)))
        if layer=='SWALK_CL':
            entry['estimatedEntranceUV']=entry['uv'][-1]
            entry['oldOverlapM']=rnd(g.intersection(old).length)
            entry['observedOverlapM']=rnd(g.intersection(wall).length)
            assert entry['observedOverlapM']<.001
        else:
            entry['oldOverlapM2']=rnd(g.intersection(old).area)
            entry['observedOverlapM2']=rnd(g.intersection(wall).area)
            assert entry['observedOverlapM2']<.001
        if t=='DECK':
            entry['estimatedDeckAccessUV']=rnd([max(a[0] for a in entry['uv']),np.mean([a[1] for a in entry['uv']])])
            low=h[sh.contains_xy(g,x,z)&(h<2)]
            entry['lowLidarReturnsBelow2M']=rnd(np.sort(low),3)
        attached.append(entry)
assert len(attached)==12
common=records['SWALK'][1733][2]
commonWindow=sh.box(151,-480,164,-438)
clipped=common.intersection(commonWindow)
through=[]
for i in [2801,3773,3772,3771]:
    t,b,g=records['SWALK_CL'][i]
    e=feature('SWALK_CL',i,t,b)
    e.update(oldOverlapM=rnd(old.intersection(g).length),townClearanceM=rnd(wall.distance(g)))
    through.append(e)
nearby=[]
for i in [3892,3893]:
    t,b,g=records['INFRA'][i]
    e=feature('INFRA',i,t,b)
    e.update(oldCovered=bool(old.covers(g)),townClearanceM=rnd(wall.distance(g)),walkClearanceM=rnd(common.distance(g)))
    nearby.append(e)
public=[]
for i,(k,rs)in enumerate(readjson('src/public-walks.json')):
    xs=[p[0] for p in rs[0]]
    if min(xs)>196 or max(xs)<106:continue
    shape=sh.Polygon(rs[0],rs[1:]).buffer(0)
    if shape.distance(wall)<40:public.append(dict(id=i,townClearanceM=rnd(shape.distance(wall))))
public.sort(key=lambda e:e['townClearanceM'])
assert public and public[0]['id']==771 and abs(public[0]['townClearanceM']-14.98068)<.0001
# Preserve measured ring across the 144 m streaming-cell seam. The broad phase
# must remain centered on the recorded anchor, which lies off the ring centroid.
bounds=2*np.max(np.abs(uv),axis=0)+.004
west=sh.box(100,-493,144,-430)
decks=[records['STRUCTURES'][e['id']][2] for e in attached[:6]]
assert abs(sum(g.area for g in decks)-sh.union_all(decks).area)<.0001
assert rect(yaw,*bounds).covers(wall)
assert all(shape.distance(wall)>.9 for shape in [common])
assert abs(old.intersection(common).area-12.38656)<.0001
assert [e['id'] for e in through if e['oldOverlapM']>.01]==[2801,3773]
assert all(0.31<abs(s['slope'])<.36 for row in sections for s in row['planes'])
def roof_height(section,u):
    return min(p['slope']*u+p['intercept'] for p in section['planes'])
projection=[]
for i,j in [(3,4),(9,10),(13,14)]:
    edgeU=np.mean(uv[[i,j],0])
    l,r=uv[i,1],uv[j,1]
    m=(u>edgeU-1.15)&(u<edgeU+.35)&(v>l)&(v<r)
    a=h[m&(h<5)]
    b=h[m&(h>=5)&(h<6)]
    projection.append(dict(edgeU=rnd(edgeU),along=rnd([l,r]),sampleCountBelow5=int(len(a)),sampleCountBetween2_9And5=int(sum(a>2.9)),
                           roofSamples5to6=int(len(b)),median5to6=rnd(np.median(b)) if len(b) else None))
p1,p2=sections[1],sections[2]
overlap=(v>p2['along'][0])&(v<p1['along'][1])&(u>p1['across'][0])&(u<p2['across'][1])&(h>4)&(h<9)
seamSamples=[dict(uvh=rnd([uu,vv,hh],3),predicted=rnd(max(roof_height(p1,uu),roof_height(p2,uu)),3)) for uu,vv,hh in zip(u[overlap],v[overlap],h[overlap])]
packet={
  'structure':3528,'osm':217241365,'massgis':'116584_905344','anchor':[X,H,Z],
  'yaw':rnd(yaw,9),'centroid':rnd(wall.centroid.coords[0]),'area_m2':rnd(wall.area),'groundMetres':95+H,
  'worldRing':rnd(points),'localRing':rnd(uv),'transverse':'u','longitudinal':'v',
  'sections':sections,'attached':attached,'ringZRelativeM':top['rawZRelativeM'],
  'dimensions':dict(frame='metres east, up, south. Map x=152.4+u*cos(yaw)-v*sin(yaw), z=-461.4+u*sin(yaw)+v*cos(yaw). Unity Z=-z. Add 12.857 to slopes and local height estimates. u runs toward the entrance side and v south.',
     recipe='Use worldRing or localRing, never recenter on the centroid. For each section height = slope*u+intercept, taking lower plane of each gable. The across range excludes projecting eaves. Carry the east plane over all three projections, clipped to localRing.',
     transition='B and C overlap in v by 0.20265 m. Within the overlap use the higher roof of B and C where their footprints overlap. This is a proposed seam, with sparse returns. Keep western B/C step at -3.67772 and eastern step at -3.47507. Do not mirror 3531.',
     overlapU=joint,observationsBC=seamSamples,projectionSamples=projection,
     uncertainty='The 26 vertices follow the stepped roof outline. Thin cladding setbacks, gutters, doors, window layouts, exact decks and stair heights require inference. Preserve 6 deck footprints and 3 private walk heads. Opening counts are unverified.',
     elevations='Town Z values are survey feet converted to metres with 1200/3937 and offset by -107.857. Deck Z values do not identify finished floor levels. Filtered 2015 low returns cluster near 0.5 to 0.65 m above anchor at the decks. About 0.56 m is a visual estimate only. Ground estimates sample the existing project terrain grid.'),
  'alignment':dict(source='Unity/Assets/StreamingAssets/Amherst and Unity/Assets/Resources, before replacing 3528. Resolve moving row IDs again at integration.',
     mapIndex=estate['mapIndex'],cell=[1,-4],instanceIndex=instID,instance=inst,colliderIndex=colID,collider=body,
     storeRow=locate(shop,1,3),skyRow=locate(sky,0,2),
     legacyCollider=score(old),legacyVisibleMesh=score(visible),massGIS=score(stateGeo),osmTownIoU=estate['matched'][0][1],
     proposedCollider=[X,Z,*rnd(bounds),rnd(yaw,9),rnd(points.ravel())],
     seam=dict(westCell=[0,-4],eastCell=[1,-4],eastMin=rnd(wall.bounds[0]),westAreaM2=rnd(wall.intersection(west).area),
               westAttachedM2=rnd(sh.union_all(decks).intersection(west).area),westernmostDeckEdge=rnd(sh.union_all(decks).bounds[0]),
               splitDeckIds=[e['id'] for e,g in zip(attached[:6],decks) if g.intersects(west) and not west.contains(g)],
               westDeckIds=[e['id'] for e,g in zip(attached[:6],decks) if west.contains(g)],
               note='Retain one owner keyed to the existing east-cell anchor, with geometry and collision coverage into cell 0,-4. Check both directions, far skyline and storefront duplication.')),
  'walk':dict(layer='SWALK',id=1733,type='BITUMINOUS',excerptBoundsEastSouth=list(commonWindow.bounds),
     excerpt=json.loads(sh.to_geojson(sh.set_precision(clipped,.00001))),throughLines=through,
     oldOverlapM2=rnd(common.intersection(old).area),townClearanceM=rnd(common.distance(wall)),publicWalks=public,
     note='Internal asphalt walk and three private spurs. The clipped geometry is for checking continuation, not surveyed termini. Through lines run south to north in source orientation ordered 3771, 3772, 3773, 2801. 3892 and 3893 identify historical sign locations only. Sign content and present status unverified.',
     historicalInfrastructure=nearby),
  'sources':[
     dict(dataset='Town of Amherst 2009 landbase',url='https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39',
          attribution='Town of Amherst, University of Massachusetts Amherst and Infotech Enterprises Ltd.',license='https://creativecommons.org/licenses/by/4.0/',
          use='TOA09 STRUCTURES, SWALK, SWALK_CL, INFRA. Clipped and reprojected to local metric coordinates. Source LPK SHA-256 verified in scripts/amherst_2009.py.'),
     dict(dataset='USGS 2015 QL1',url=readjson('src/village-tiles.json')['url']+'ept.json',
          use='Cached class 1 last returns in .cache/entries/district.npy. Slope fits use repeated 0.2 m rejection on training subsamples. Roughly 25 percent withheld by local coordinate. Check residuals measure fit within this dataset only. No survey-grade accuracy claimed.'),
     dict(dataset='MassGIS 2011 roofprint cross-reference',url='https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0',use='2011 ROLTA roofprint, ID only. Poor footprint agreement with town.'),
     dict(dataset='OpenStreetMap',url='https://www.openstreetmap.org/way/217241365',attribution='© OpenStreetMap contributors',license='https://www.openstreetmap.org/copyright',use='Identity and original anchor via src/map.json. Two levels tagged.'),
     dict(dataset='MassGIS spring 2025',url='https://www.mass.gov/info-details/massgis-data-2025-aerial-imagery',use='Northern portion visible in output/park-property/registered.png. No facade claims from aerial imagery.'),
     dict(dataset='Amherst FY2007-00024',url='https://www.amherstma.gov/ArchiveCenter/ViewFile/Item/843#page=7',use='Approval for Clay main siding. Country Beige limited to one-storey projections. Bronze windows and matching trim described on pages 2–5. Current finishes and exact openings uncertain.'),
     dict(dataset='Amherst FY2013-00031',url='https://www.amherstma.gov/ArchiveCenter/ViewFile/Item/6051#page=1',use='Compatible finishes and landscaping for additions. No direct association with this structure verified.')]
}
(out/'packet.json').write_text(json.dumps(packet,indent=1,ensure_ascii=False,allow_nan=False)+'\n')
print('3528',score(visible),score(old))
print('Tracking',packet['alignment']['seam'])
print('B/C seam',seamSamples)
print('Projections',projection)
print('Attached and common',len(attached),packet['walk']['oldOverlapM2'],packet['walk']['townClearanceM'])
