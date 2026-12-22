"""Local roof plans. Fit axis-aligned wings to state polygons, then robustly
fit ridge orientation, height and pitch to returns from the 2015 USGS survey.
Only geometry crosses into the game. No postal / owner records are queried.
"""
from pathlib import Path
import json,math,runpy,struct,sys
is_loop="--loop" in sys.argv
is_north="--north" in sys.argv
if is_north and is_loop:raise ValueError("Choose one survey district")
outdir=Path(".cache/north-fits" if is_north else ".cache/orchard")
from collections import Counter
import numpy as np
from shapely import Point,LineString,box,union_all,contains_xy
from shapely.affinity import affine_transform
from shapely.geometry import shape
state=runpy.run_path('scripts/neighborhood-records.py')
structures=[]
for row in state['rows']:
    props=row['properties']
    assert 'GOOGLE' not in props['SOURCEDATA'].upper()
    poly=affine_transform(shape(row['geometry']),[82350,0,0,-111090,72.515*82350,42.39*111090])
    structures.append((poly.buffer(0),props))
M=json.loads(Path('src/map.json').read_text())
roads=[(name,LineString(np.array(p).reshape(-1,2))) for name,t,p in M['roads'] if name in ['Cherry Lane','Emily Lane','Weaver Circle','Sheerman Lane']]
if is_north:
    roads=[(name,LineString(np.array(p).reshape(-1,2))) for name,t,p in M['roads']
           if name in ['East Pleasant Street','Pine Street','Sand Hill Road'] and t>=0 and min(p[1::2])< -1550]
    previous={(h["x"],h["z"]) for h in json.loads(Path("src/neighborhood-roofs.json").read_text())["homes"]}
loop=set()
with open('Unity/Assets/Resources/Cherry.bytes','rb') as f:
    for i in range(struct.unpack('<I',f.read(4))[0]):
        loop.add(tuple(round(v,1) for v in struct.unpack('<ff',f.read(8))))
assert len(loop)==9
project='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
source=Path('.cache/roof-scan')/project
data=np.load(source/'orchard.npy',mmap_mode='r')
if is_north:
    # Keep a single copy of returns where the two districts overlap.
    other=np.load(source/'woodland.npy',mmap_mode='r')
    data=np.concatenate((data[(data[:,1]>=-1728)&(data[:,1]< -1472)&(data[:,0]<235)],
                         other[(other[:,1]< -1728)&(other[:,1]> -2835)]))
I=(data[:,3]==1)&(data[:,4]==1)
cloud=data[I,:3].astype('f8')
idx=np.argsort(cloud[:,0])
cloud=cloud[idx]
from roof_fit import ground,round2,decompose,fit
# Independently visible changes of ridge or storey within a continuous
# footprint. Local X, in metres. These are interpretations of the sections.
breaks={83.5:[-3,3,9],125.5:[-1.6],131:[1.4],142:[-2.7],154.1:[-4],
    170.9:[1.2],174:[2.4],254.8:[1.3],256.4:[1.55],332.9:[-5.0],
    334.7:[2.4],369.1:[1.2],371.4:[-7,-.8,5.5],404.3:[4.8],
    483.6:[4.1],485.9:[.05],520.9:[-3.9]}
# Sections interpreted from the state outline and changes of roof plane.
# Separate low garages, covered decks and the two connected hipped roofs.
sections={
 586.6:[[-5.3,-3.39,9.2,6.72],[-9.26,-4.47,-5.3,4.85],[-1.07,-6.75,3.26,-3.39],[-5.3,-4.47,-1.07,-3.39]],
 609.9:[[-2.48,-4.56,10.0,4.79],[-9.75,-3.96,-2.48,4.71]],
 616.1:[[-3.49,-6.21,11.7,6.11],[-11.67,-4.61,-3.49,4.59]],
 651.4:[[-.93,-6.74,8.43,2.60],[-8.28,-6.74,-.93,6.67],[-.93,2.60,.53,4.54]],
 662:[[-6.36,-4.26,11.77,4.68],[-11.78,-7.02,-3.64,1.30],[-6.36,4.68,11.77,7.02]],
 687.9:[[-2.88,-4.08,10.3,3.93],[-10.15,-4.08,-2.88,3.93]],
 705.4:[[-9.6,-4.33,3.26,4.35],[3.26,-4.33,9.7,4.35]],
 723.7:[[-4.2,-7.44,10.75,7.39],[-10.7,-7.44,-4.2,3.37]],
 742.5:[[-2.76,-4.62,10.74,3.62],[-10.81,-6.27,-2.76,3.62],[-2.76,3.62,10.74,6.18]]
}
def divide(rects,x):
    if x not in breaks:return rects
    l,t,r,b=rects[0]
    cuts=[l]+breaks[x]+[r]
    assert min(np.diff(cuts))>3.4
    return sorted([[a,t,b1,b] for a,b1 in zip(cuts,cuts[1:])]+rects[1:],
         key=lambda p:(p[2]-p[0])*(p[3]-p[1]),reverse=True)
homes=[]
for x,z,w,d,a,levels,name,coords in sorted(M['buildings']):
    if is_loop:
        if (x,z) not in loop:continue
    elif is_north:
        if (x,z) in previous or name or not (-350<x<219 and -2800<z< -1550 and 70<w*d<494):continue
    elif not 0<x<850 or not -1750<z< -1040 or (x,z) in loop or w*d<73:continue
    location=Point(x,z)
    dist,street,_,line=min((road.distance(location),n,i,road) for i,(n,road) in enumerate(roads))
    if dist>48:continue
    front=line.interpolate(line.project(location))
    poly,info=min(structures,key=lambda r:r[0].centroid.distance(location))
    if poly.centroid.distance(location)>5.5 or poly.area<65:continue
    # Average wall directions modulo a right angle, weighted by edge length.
    dx,dz=np.diff(np.array(poly.exterior.coords).T)
    angle=np.angle(np.sum(np.hypot(dx,dz)*np.exp(4j*np.arctan2(dz,dx))))/4
    heading=math.atan2(x-front.x,front.y-z)
    angle=round(float(angle+round((heading-angle)*2/math.pi)*math.pi/2),5)
    if is_loop and x==651.4:angle=round(angle+math.pi/2,5)
    c,s=math.cos(angle),math.sin(angle)
    local=affine_transform(poly,[c,s,-s,c,-x*c-z*s,x*s-z*c])
    wings=sections[x] if is_loop else decompose(local) if is_north else divide(decompose(local),x)
    geom=union_all([box(*p) for p in wings])
    def iou(b):return round(local.intersection(b).area/local.union(b).area,4)
    old=affine_transform(box(-w/2,-d/2,w/2,d/2),[math.cos(a-angle),-math.sin(a-angle),math.sin(a-angle),math.cos(a-angle),0,0])
    if coords:old=affine_transform(shape({'type':'Polygon','coordinates':[np.array(coords).reshape(-1,2).tolist()]}),[c,s,-s,c,-x*c-z*s,x*s-z*c]).buffer(0)
    lo,hi=np.searchsorted(cloud[:,0],[x-32,x+32])
    xx,zz,h=cloud[lo:hi].T
    near=abs(zz-z)<32
    u=(xx[near]-x)*c+(zz[near]-z)*s
    v=(zz[near]-z)*c-(xx[near]-x)*s
    base=ground(x,z)
    pts=np.stack([u,v,h[near]-base],axis=1)
    # Leave one in five points out of the numeric plane fits. The sample
    # checks reconstruction, not historical accuracy or survey error.
    train=(np.arange(len(pts))%5)!=0
    parts=[]
    for rect in wings:
        roof=fit(rect,pts,train,3.28 if parts else 4.9)
        if is_loop and x==616.1:
            l,t,r,b=rect
            main=l>-4
            d=np.maximum.reduce([abs(v-(b+t)*.5),u-(r-(b-t)*.5),l+(b-t)*.5-u])
            if not main:d=np.maximum(abs(v-(b+t)*.5),l+(b-t)*.5-u)
            mask=train&(u>l+.16)&(u<r-.16)&(v>t+.16)&(v<b-.16)&(pts[:,2]>4)&(pts[:,2]<12)
            values=pts[mask,2]+np.arange(.36,1.01,.01)[:,None]*d[mask]
            peaks=np.median(values,axis=1)
            residuals=np.abs(values-peaks[:,None])
            k=np.argmin(np.minimum(.74,residuals).mean(axis=1))
            roof=[0,round2((b+t)*.5),round2(peaks[k]),round2(.36+.01*k),int(sum(mask)),round2(np.median(residuals[k]))]
        parts.append(rect+roof)
    check=pts[(~train)&contains_xy(local.buffer(-.36),u,v)&(pts[:,2]>1.5)&(pts[:,2]<14)]
    outdir.mkdir(exist_ok=True,parents=True)
    np.save(outdir/('check-'+str(x)+('-'+str(z) if is_north else '')+'.npy'),check)
    homes.append(dict(x=x,z=z,road=street,yaw=angle,near=[round2(front.x),round2(front.y)],
         base=round2(base-95),record=info['STRUCT_ID'],imagery=info['SOURCEDATA'],
         outline=[[round2(u),round2(v)]for u,v in local.exterior.coords[:-1]],
         oldFit=iou(old),newFit=iou(geom),parts=parts))
if is_loop:
    from bay_plan import refit_bay
    np.save(outdir/'check-687.9.npy',refit_bay(homes,cloud))
    east=json.loads(Path('scripts/field/east/record.json').read_bytes())['record']
    assert homes[6]['record']==east['record']=='117144_905893'
    assert all(homes[6][k]==east[k] for k in ('x','z','base'))
    homes[6]=east
if not is_loop and not is_north:
    from maple_plans import refit
    refit(homes,cloud)
    # Preserve the surveyed multi-plane house instead of redividing its state outline.
    site63=json.loads(Path('scripts/field/ridge/plan.json').read_bytes())['record']
    assert homes[63]['record']==site63['record']=='116928_906223'
    assert all(homes[63][k]==site63[k]for k in ('x','z','base'))
    homes[63]=site63
assert len(set(h['record'] for h in homes))==len(homes)
print('parcels',len(homes),Counter(h['road']for h in homes))
for k in ['oldFit','newFit']:print(k,np.percentile([h[k]for h in homes],[0,10,50,90,100]))
print('unfitted main planes',[(i,h['parts'][0])for i,h in enumerate(homes) if h['parts'][0][-1] is None])
print('wings',sum(len(h['parts'])for h in homes),'fits',sum(p[-1]!=None for h in homes for p in h['parts']))
if is_loop:assert len(homes)==9
out=Path('src/loop-roofs.json' if is_loop else 'output/north-study/roof-survey.json' if is_north else 'src/neighborhood-roofs.json')
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(dict(query=state['query'],project=project,homes=homes),indent=1)+'\n')
if not is_loop and not is_north:Path('src/neighborhood-tiles.json').write_bytes((source/'orchard.json').read_bytes())
