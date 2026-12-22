"""Compare the modeled building footprints on four roads with the independent town
landbase. Retain absolute misalignment and shape differences separately.
A translation is diagnostic only and is never applied to the game.
"""
from amherst_2009 import read, np, s, Path
from shapely.affinity import translate
import json,math,sys
from collections import Counter
def parse(p):return json.loads(Path(p).read_bytes())
current='--maple' in sys.argv
folder=Path('output/maple-study' if current else 'output/cedar-study')
folder.mkdir(exist_ok=True,parents=True)
homes=sum([parse('src/'+p+'-roofs.json')['homes'] for p in ('neighborhood','loop')],[])
if not current:
    for i,entry in parse('output/maple-study/cedar-plans.json').items():
        assert homes[int(i)]['record']==entry['site']['record']
        homes[int(i)]=entry['site']
buildings={}
kinds={}
decks=[]
town=read('STRUCTURES',(-150,-900,798,-1680))
for fid,kind,geom in town:
    if kind in ('BLDG','OUTBLDG'):
        buildings[fid]=geom
        kinds[fid]=kind
    if kind=='DECK':decks.append((fid,geom))
tree=s.STRtree(list(buildings.values()))
keys=list(buildings)
def iou(p,q):
    intersection=p.intersection(q).area
    return intersection/(p.area+q.area-intersection)
def exterior(h):
    t=h['yaw']
    def footprint(a):
        rot=np.array([[math.cos(t),math.sin(t)],[-math.sin(t),math.cos(t)]])
        return s.Polygon(np.array(a)@rot+[h['x'],h['z']])
    if h['x']==662:return s.Polygon(parse('src/cherry-home.json')['corners'])
    if 'annex' in h:
        from maple_plans import shape
        from shapely.affinity import rotate
        return translate(rotate(shape(h),t,origin=(0,0),use_radians=True),h['x'],h['z'])
    return s.union_all([footprint([(l,t),(r,t),(r,b),(l,b)]) for l,t,r,b,*_ in h['parts']],grid_size=.001)
rows=[]
for h in homes:
    game=exterior(h)
    overlap=sorted([(iou(game,buildings[keys[i]]),keys[i]) for i in tree.query(game)],reverse=True)
    assert overlap and overlap[0][0]>.2,h['record']
    score,key=overlap[0]
    ref=buildings[key]
    dx,dz=np.array(ref.centroid.coords[0])-np.array(game.centroid.coords[0])
    adjacent=[i for i,deck in decks if deck.distance(ref)<.45]
    offset=iou(translate(game,dx,dz),ref)
    rows.append(dict(road=h['road'],xy=[h['x'],h['z']],massgis=h['record'],town=key,kind=kinds[key],
        rawIoU=round(score,4),alignedIoU=round(offset,4),east=round(dx,2),south=round(dz,2),
        centerGap=round(math.hypot(dx,dz),2),townDecks=adjacent))
assert len({r['town'] for r in rows})==len(rows)==75
# The outbuilding belongs to the shared approach, beside the main house (3493).
assert [(r['massgis'],r['town']) for r in rows if r['kind']=='OUTBLDG']==[('116873_906028',3494)]
print(Counter(r['kind'] for r in rows))
print('Median intersection over union %.3f'%np.median([r['rawIoU'] for r in rows]))
for road in sorted({r['road'] for r in rows}):
    matches=[r for r in rows if r['road']==road]
    print(road,len(matches),'median IoU %.2f, median center difference %.2f m, %d linked decks'%(
       np.median([r['rawIoU'] for r in matches]),np.median([r['centerGap'] for r in matches]),
       sum(len(r['townDecks']) for r in matches)))
rows.sort(key=lambda r:r['rawIoU'])
print('Median center gap %.2f m, maximum %.2f m'%(np.median([r['centerGap'] for r in rows]),max(r['centerGap'] for r in rows)))
for r in rows:
    if r['kind']=='OUTBLDG':print(r)
nearby=[[i,t,s.get_coordinates(p).round(3).tolist()] for i,t,p in read('STRUCTURES',(389,-1104,479,-1185))]
(folder/'emily-sources.json').write_text(json.dumps(nearby))
(folder/'footprints.json').write_text(json.dumps(rows,indent=2)+'\n')
