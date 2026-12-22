"""Evaluate shipped triangle surfaces against a reserved fifth of returns.
Run neighborhood-survey.py first. Base kit comparison uses the same ground
as the detailed build. This is model fit, not an independent field survey.
"""
import json,zlib,struct,math,sys
north="--north" in sys.argv
from pathlib import Path
import numpy as np
from shapely import Polygon,box,union_all
from shapely.affinity import affine_transform
world=Path('Unity/Assets/StreamingAssets/Amherst')
base=Path('native/data')
survey=json.loads(Path('src/north-roofs.json' if north else 'src/neighborhood-roofs.json').read_text())
def unpack(b):return np.frombuffer(b,dtype='<f4',count=len(b)//8).reshape(-1,3,3).astype('f8')
kit=[]
with (base/'kit.bin').open('rb') as f:
    while n:=f.read(4):kit.append(unpack(f.read(struct.unpack('<I',n)[0])))
def read(src,key):
    at,n,_=json.loads((src/'index.bin').read_bytes())[key]
    with (src/'world.bin').open('rb') as f:
        f.seek(at)
        b=zlib.decompress(f.read(n))
    i=4+struct.unpack_from('<I',b)[0]
    return json.loads(b[4:i]),unpack(b[i+288*288*4:])
from runpy import run_path
cast=run_path('scripts/roof-test.py')['cast']
result=[];sets=[];cache={}
for i,h in enumerate(survey['homes']):
    x,z,yaw,ground=[h[k] for k in ('x','z','yaw','base')]
    c,s=math.cos(yaw),math.sin(yaw)
    m=np.array([[c,0,-s],[0,1,0],[s,0,c]])
    key=f'{x//144:.0f},{z//144:.0f}'
    if key not in cache:
        cache[key]=read(world,key),read(base,key)
    ((tags,mesh),(original,_))=cache[key]
    # Rotate the old unit model the same way as the player instance.
    index,_,y,_,a,w,sy,d=next(row for row in original[0] if row[1]==x and row[3]==z)
    co,si=math.cos(a-yaw),math.sin(a-yaw)
    old=(kit[index]*[w,sy,d])@np.array([[co,0,si],[0,1,0],[-si,0,co]])+[0,y-ground,0]
    block=(mesh-[x,ground,z])@m
    outline=Polygon(h['outline']).buffer(0)
    # Town corrections move some real garage centers beyond the bounds
    # of the older MassGIS ring. Include the whole model in the search.
    search=outline
    if 'townStructure' in h:
        from maple_plans import shape
        search=outline.union(shape(h))
    u,v,r,b=search.bounds
    mx=block.mean(axis=1)
    keep=(mx[:,0]>u-.9)&(mx[:,0]<r+.9)&(mx[:,2]>v-.9)&(mx[:,2]<b+.9)
    pts=np.load(f'.cache/north-fits/check-{float(x)}-{float(z)}.npy' if north else f'.cache/orchard/check-{x}.npy')
    # These reserved samples were saved in the pre-refit house frame.
    if 'townStructure' in h:
        from maple_plans import plans,turn
        pts[:,:2]=turn(pts[:,:2],yaw-plans[h['record']][1])
    before=cast(old,pts);after=cast(block[keep],pts)
    ok=np.isfinite(after)&np.isfinite(before)
    good=np.isfinite(after)
    values=np.stack([before[ok]-pts[ok,2],after[ok]-pts[ok,2]],axis=1)
    sets.append(values)
    # Independently measure collision rectangles stored in world.bin.
    shapes=[]
    for bx,bz,bw,bd,a,p in tags[1]:
        xx,zz=(bx-x)*c+(bz-z)*s,(bz-z)*c-(bx-x)*s
        if abs(a-yaw)<.00001 and not p and u<xx<r and v<zz<b:
            shapes.append(box(xx-bw*.5,zz-bd*.5,xx+bw*.5,zz+bd*.5))
    assert len(shapes)==len(h['parts']),i
    if 'annex' in h:
        from shapely.affinity import rotate
        angle=h['annex']['angle']
        for bx,bz,bw,bd,a,p in tags[1]:
            if p or abs(a-yaw-angle)>.00001:continue
            xx,zz=(bx-x)*c+(bz-z)*s,(bz-z)*c-(bx-x)*s
            if u<xx<r and v<zz<b:
                shapes.append(rotate(box(xx-bw*.5,zz-bd*.5,xx+bw*.5,zz+bd*.5),angle,use_radians=True))
        assert len(shapes)==len(h['parts'])+1,i
    plan=union_all(shapes)
    overlap=plan.intersection(outline).area/plan.union(outline).area
    assert abs(h['newFit']-overlap)<.003
    def errors(d):
        return [round(float(n),3)for n in np.percentile(abs(d),[50,90])]
    result.append(dict(site=i,source=h['record'],road=h['road'],samples=len(pts),paired=len(values),misses=int((~good).sum()),
        old_plan=h['oldFit'],new_plan=round(overlap,4),old_height_m=errors(values[:,0]),new_height_m=errors(values[:,1])))
p=np.concatenate(sets)
report=dict(sites=len(result),samples=sum(r['samples'] for r in result),paired=len(p),misses=sum(r['misses'] for r in result),
    old_plan_median=round(float(np.median([r['old_plan'] for r in result])),4),
    new_plan_median=round(float(np.median([r['new_plan'] for r in result])),4),
    old_height_m=errors(p[:,0]),new_height_m=errors(p[:,1]),
    better=sum(r['old_height_m'][0]>r['new_height_m'][0] for r in result))
print(report)
print('Largest remaining median differences',[(r['site'],r['new_height_m'])for r in sorted(result,key=lambda a:-a['new_height_m'][0])[:8]])
out=Path('output/north-study' if north else ('output/maple-study' if any('townStructure' in h for h in survey['homes']) else 'output/orchard-study'))
out.mkdir(exist_ok=True,parents=True)
(out/'fit.json').write_text(json.dumps(dict(measure='Height errors are median and 90th percentile absolute error in metres for paired points. Plan fit uses intersection over union. Survey selected for model fitting. Not field verification.',summary=report,sites=result),indent=2)+'\n')
