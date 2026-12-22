"""Audit shipped building colliders and roof triangles against town surveys.
The old pack is the control. Validation bands were withheld before the fit.
"""
import json,math,struct,zlib,sys,hashlib,os
from runpy import run_path
from amherst_2009 import np,s,read,Path
from shapely.affinity import translate,rotate
from maple_plans import turn
cast=run_path('scripts/roof-test.py')['cast']
def packet(root,key):
    pos,n,_=json.loads((root/'index.bin').read_bytes())[key]
    with (root/'world.bin').open('rb') as f:
        f.seek(pos)
        b=zlib.decompress(f.read(n))
    end=struct.unpack_from('<I',b)[0]+4
    meta=json.loads(b[4:end])
    f=np.frombuffer(b,dtype='<f4',offset=end+288*288*4).reshape(2,-1,3,3)
    # Both wall and roof triangles use -1. Barycentric casting ignores
    # vertical facets. Do not include cars, appendages or trees.
    return meta[1],f[0,f[1,:,0,0]==-1].astype('f8')
def game(name):
    return Path(name)/'Contents/Resources/Data/StreamingAssets/Amherst'
previous=game('Amherst Cedar.app')
stage=Path('Unity/Assets/StreamingAssets/Amherst')
now=game(sys.argv[1]) if len(sys.argv)>1 else stage
if len(sys.argv)>1:
    for file in ['world.bin','index.bin','surface.bin','routes.bin','grading.bin','paint.bin']:
        def digest(f):
            with (f/file).open('rb') as stream:return hashlib.file_digest(stream,'sha256').digest()
        assert digest(now)==digest(stage),file
out=Path(os.environ.get('AMHERST_LOT_REPORT','output/maple-study'))
out.mkdir(exist_ok=True,parents=True)
source=json.loads(Path('src/neighborhood-roofs.json').read_bytes())
raw=np.load(Path('.cache/roof-scan')/source['project']/'orchard.npy',mmap_mode='r')
x,z,y,c,n=raw.T
pts=raw[(x>190)&(x<530)&(z>-1368)&(z<-1070)&(n==1)&(c==1),:3].astype('f8')
original=json.loads(Path('output/cedar-study/footprints.json').read_bytes())
records={r['massgis']:r for r in original}
walls={i:g for i,t,g in read('STRUCTURES',(190,-1069,523,-1374)) if t=='BLDG'}
def sample(root,h,town,q):
    x,z,b=h['x'],h['z'],h['base']
    key=f'{math.floor(x/144)},{math.floor(z/144)}'
    boxes,tri=packet(root,key)
    # No source plan used to construct the game boundary.
    blocks=[]
    candidates=[]
    for u,v,w,d,yaw,p in boxes:
        if p or w<.95 or d<.95 or w*d<2 or math.hypot(u-x,v-z)>20:continue
        poly=translate(rotate(s.box(-w/2,-d/2,w/2,d/2),yaw,origin=(0,0),use_radians=True),u,v)
        if town.intersection(poly).area>.17*poly.area:blocks.append(poly)
        else:candidates.append(poly)
    # Keep attached wings even when a misplaced wing misses the survey.
    # Select by actual connectivity, not by expected overlap.
    while candidates:
        joined=[g for g in candidates if any(g.distance(p)<.002 for p in blocks)]
        if not joined:break
        blocks.extend(joined)
        candidates=[g for g in candidates if g not in joined]
    footprint=s.union_all(blocks,grid_size=.0001)
    assert blocks
    mask=np.max(np.abs(tri[:,:,[0,2]]-[x,z]),axis=(1,2))<26
    tri=tri[mask]-[x,b,z]
    model=cast(tri,q-[x,z,95+b],area=.02)
    valid=np.isfinite(model)
    delta=np.abs(model-(q[:,2]-95-b))
    row=dict(rectangles=len(blocks),center_m=round(town.centroid.distance(footprint.centroid),3),
        overlap=round(footprint.intersection(town).area/footprint.union(town).area,4),
        covered=int(sum(valid)),within_50cm=int(sum(delta<=.5)),median_error_m=round(float(np.median(delta[valid])),3))
    return row,[s.get_coordinates(a).round(4).tolist() for a in blocks]
rows=[]
for h in source['homes']:
    if 'townStructure' not in h:continue
    fid=h['townStructure']
    ref=records[h['record']]
    assert ref['town']==fid
    g=walls[fid]
    q=pts[s.contains_xy(g.buffer(-.38),*pts[:,:2].T)]
    u=turn(q[:,:2]-[h['x'],h['z']],h['yaw'])[:,0]
    y=q[:,2]-95-h['base']
    q=q[(np.floor(2*u).astype(int)%5==0)&(y>2)&(y<12)]
    assert len(q)>50
    old,_=sample(previous,h,g,q)
    new,rects=sample(now,h,g,q)
    print(fid,h['road'],len(q),old,new,flush=True)
    assert abs(old['overlap']-ref['rawIoU'])<.001
    assert new['overlap']>.88 and new['center_m']<.65
    assert new['covered']>=.94*len(q)
    assert new['within_50cm']>old['within_50cm']
    rows.append(dict(fid=fid,road=h['road'],returns=len(q),before=old,after=new,boxes=rects))
assert len(rows)==4
n=sum(r['returns'] for r in rows)
for col in ['before','after']:
    print(col,'within 50 cm',sum(r[col]['within_50cm'] for r in rows),'of',n)
(out/('installed.json' if len(sys.argv)>1 else 'stage.json')).write_text(json.dumps(rows,indent=2)+'\n')
