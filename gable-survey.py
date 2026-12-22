"""Reconcile the built map, MassGIS outlines and USGS first and last returns.
Run gable-records.py and roof-points.py for each of the two infill areas first.
The source map remains untouched. Reference selection is by geometric overlap.
"""
import json, math, runpy, zlib,sys
from collections import Counter
from pathlib import Path
import numpy as np
import shapely as sh
from shapely.affinity import affine_transform
from roof_fit import fit,ground,round2,decompose,paired
from shapely.geometry import shape,Point,box,LineString
records=runpy.run_path('scripts/gable-records.py')
district='--district' in sys.argv or '--sites' in sys.argv
site=Path('.cache/cushman' if district else '.cache/gables')
out=Path('output/cushman-study' if district else 'output/gable-study')
site.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
project='USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018'
source=Path('.cache/roof-scan')/project
pack=Path('native/data')
graph=json.loads((pack/'routes.bin').read_bytes())
world=open(pack/'world.bin','rb')
blocks=json.loads((pack/'index.bin').read_text())
cache={}
def catalog(x,z):
    key=f'{math.floor(x/144)},{math.floor(z/144)}'
    if key not in cache:
        offset,n,_=blocks[key]
        world.seek(offset)
        buf=zlib.decompress(world.read(n))
        items,boxes,*_=json.loads(buf[4:4+int.from_bytes(buf[:4],'little')])
        collision={tuple(b[:2]) for b in boxes}
        cache[key]={(a,b):t for t,a,_,b,*_ in items if 24<=t<=43 and (a,b) in collision}
    return cache[key].get((x,z))
existing=set()
used=set()
for k in ['neighborhood','north','loop']+(['gable'] if district else []):
    for h in json.loads(Path('src/'+k+'-roofs.json').read_text())['homes']:
        existing.add((h['x'],h['z']))
        used.add(h['record'])
streets={'Pine Street','Sand Hill Road','Puffer Circle','East Pleasant Street','State Street','Mill Street','Pine Hollow','Strong Street','Chestnut Street','High Street','Triangle Street','Eastman Lane','Henry Street','Bridge Street','North Pleasant Street','Cherry Lane','Weaver Circle','Sheerman Lane','Emily Lane'}
ways=[(n,LineString(np.array(p).reshape(-1,2))) for n,t,p in graph['roads'] if n and t>=1]
lines=[w[1] for w in ways]
network=sh.STRtree(lines)
structures={}
links=[]
for region in ([] if '--sites' in sys.argv else records['district' if district else 'bounds']):
    url,rows=records['features'](region);links.append(url)
    for r in rows:
        props=r['properties']
        key=props['STRUCT_ID']
        if key in used or key in structures:continue
        assert 'GOOGLE' not in props['SOURCEDATA'].upper()
        p=affine_transform(shape(r['geometry']),[82350,0,0,-111090,72.515*82350,42.39*111090]).buffer(0)
        if p.geom_type=='Polygon' and 45<p.area<625:structures[key]=(p,props)
allinfo=list(structures.values())
index=sh.STRtree([p for p,_ in allinfo])
M=json.loads(Path('src/map.json').read_bytes())
issues=[]
choices=[];anchors=[]
for x,z,w,d,a,levels,label,p in sorted(M['buildings']):
    if label or (x,z) in existing or not 51<w*d<790 or levels>3:continue
    if district:
        if not (-1370<x<1100 and -3230<z<1005):continue
    elif not ((-1300<x<771 and -2830<z< -2180) or (-280<x<660 and -1500<z<908)):continue
    point=Point(x,z)
    k=network.nearest(point);road,path=ways[k]
    if (not district and road not in streets) or path.distance(point)>54 or catalog(x,z) is None:continue
    if '--sites' in sys.argv:
        anchors.append((road,x,z,round(path.distance(point))))
        continue
    c,s=math.cos(a),math.sin(a)
    footprint=sh.Polygon(np.array(p).reshape(-1,2)).buffer(0) if p else affine_transform(box(-w/2,-d/2,w/2,d/2),[c,-s,s,c,x,z])
    matches=[]
    for k in index.query(footprint):
        q,props=allinfo[k]
        gap=q.centroid.distance(point)
        if gap>6:continue
        overlap=footprint.intersection(q).area/footprint.union(q).area
        if overlap>.45 and (gap<4.8 or overlap>.67):matches.append((overlap,k))
    if not matches:issues.append([x,z,road,'unmatched']);continue
    overlap,k=max(matches)
    choices.append((overlap,k,x,z,road,path,footprint))
if '--sites' in sys.argv:
    (site/'candidates.json').write_text(json.dumps(anchors))
    print(len(anchors),'eligible building sites')
    sys.exit()
def area_cloud(name):
    raw=np.load(source/(name+'.npy'),mmap_mode='r')
    return raw
class Returns:
    def __init__(self,areas):
        self.tiles={}
        for area in areas:
            if area=='district':
                p=np.load(site/'district.npy',mmap_mode='r')
            else:
                a=area_cloud(area)
                keep=(a[:,3]==1)&(a[:,4]==1)
                if area=='woodland':keep&=a[:,1]<-2110
                if area=='avenues':keep&=(a[:,0]<-195)|(a[:,1]<-1115)
                if area=='orchard':keep&=(a[:,0]<260)&(a[:,1]>-1560)
                p=a[keep,:3]
            cells=np.floor(p[:,0]/48).astype(int)+np.floor(p[:,1]/48).astype(int)*1024
            order=np.argsort(cells)
            ids,starts=np.unique(cells[order],return_index=True)
            for key,start,end in zip(ids,starts,[*starts[1:],len(p)]):
                self.tiles.setdefault(key,[]).append(p[order[start:end]])
    def around(self,x,z):
        key=math.floor(x/48)+1024*math.floor(z/48)
        items=[t for i in [-1,0,1] for j in [-1024,0,1024] for t in self.tiles.get(key+i+j,[])]
        if not items:return np.zeros((0,3))
        p=np.concatenate(items)
        p=p[(abs(p[:,0]-x)<37)&(abs(p[:,1]-z)<37)]
        return np.unique(p,axis=0).astype('f8')
homes=[];scores=[];holdouts={};details=[]
for north,areas in ([(None,['district'])] if district else [(True,['pineyards','woodland']),(False,['schoolyards','schoolstreets','avenues','orchard'])]):
    print('Point sources',areas,flush=True)
    cloud=Returns(areas)
    for overlap,k,x,z,road,path,footprint in sorted(choices,reverse=True):
        if north is not None and north!=(z< -2100):continue
        poly,info=allinfo[k]
        def issue(reason):issues.append([x,z,road,reason])
        if district and catalog(x,z)>=40:issue('other building type');continue
        if info['STRUCT_ID'] in used:issue('duplicate');continue
        center=Point(x,z);front=path.interpolate(path.project(center))
        dx,dz=np.diff(np.array(poly.exterior.coords).T)
        yaw=np.angle(np.sum(np.hypot(dx,dz)*np.exp(4j*np.arctan2(dz,dx))))/4
        heading=math.atan2(x-front.x,front.y-z)
        yaw=round(float(yaw+round((heading-yaw)*2/math.pi)*math.pi/2),5)
        c,s=math.cos(yaw),math.sin(yaw)
        local=affine_transform(poly,[c,s,-s,c,-x*c-z*s,x*s-z*c])
        if len(local.exterior.coords)>58:issue('complex');continue
        wings=[p for p in decompose(local) if min(p[2]-p[0],p[3]-p[1])>=1.06 and (p[2]-p[0])*(p[3]-p[1])>3.2]
        # At the Henry Street bend the automatic long rectangle bridges two
        # ridge lines. Separate the measured wings at their step. The low
        # extension on the street side leaves a recess in front of the house.
        bend=district and info['STRUCT_ID']=='117115_907593'
        if bend:
            wings=[[-11.73,-7.09,1,-.39],[1,-4.76,9.34,2.85],
                   [2.07,-10.08,11.72,-4.76],[-11.73,-.39,-3.33,2.66],
                   [1,-7.09,2.07,-4.76],[9.34,-4.76,11.72,4.27],
                   [1,2.85,9.34,5.92],[-.93,5.92,9.34,10.15]]
        if not wings or min(wings[0][2]-wings[0][0],wings[0][3]-wings[0][1])<4:issue('fragment');continue
        geom=sh.union_all([box(*p) for p in wings])
        score=round(local.intersection(geom).area/local.union(geom).area,4)
        if score<.86:issue('irregular outline');continue
        if district and score+0.02<overlap:issue('prior outline closer');continue
        xx,zz,h=cloud.around(x,z).T
        base=ground(x,z)
        u=(xx-x)*c+(zz-z)*s;v=(zz-z)*c-(xx-x)*s
        pts=np.stack([u,v,h-base],axis=1)
        # A return is assigned to the same set regardless of scan ordering.
        rand=np.random.default_rng(6231+int((x+(1600 if district else 1330))*10)*90000+int((z+(3600 if district else 3050))*10))
        train=rand.random(len(pts))>=.2
        parts=[];residuals=[];main=[]
        joint=bool(bend)
        if district and not bend:
            first=fit(wings[0],pts,train,4.9)
            if first[-1] is None or first[-1]>.36:
                joint=paired(wings[0],pts,train)
                if joint:wings=joint+wings[1:]
        panels=[]
        for j,rect in enumerate(wings):
            l,t,r,b=rect
            roof=fit(rect,pts,train,3.1 if parts else 4.9)
            axis,mid,peak,pitch,num,error=roof
            parts.append(rect+roof)
            if error is None:continue
            mask=(~train)&(u>l+.36)&(u<r-.36)&(v>t+.36)&(v<b-.36)&(pts[:,2]>1.5)&(pts[:,2]<14)
            err=np.abs(peak-pitch*abs((u if axis else v)[mask]-mid)-pts[mask,2])
            if j==0 or (joint and j==1):
                panels.append((err,np.round(np.stack([xx[mask],zz[mask],h[mask]-95],axis=1),4).tolist()))
                if j==0:main,sample=panels[0]
            residuals.extend(err)
        details.append([x,z,road,parts[0],len(main),round2(np.median(main)) if len(main) else None])
        if parts[0][-1] is None or parts[0][-1]>.36:issue('missing or weak main plane');continue
        if len(main)<12 or np.median(main)>.4:issue('main holdout');continue
        if joint:
            if len(panels)!=2 or len(panels[1][0])<12 or np.median(panels[1][0])>.4:
                issue('second ridge holdout');continue
            main=np.concatenate([main,panels[1][0]])
            sample+=panels[1][1]
        holdouts[info['STRUCT_ID']]=sample
        used.add(info['STRUCT_ID'])
        homes.append(dict(x=x,z=z,road=road,base=round2(base-95),yaw=yaw,near=[round2(front.x),round2(front.y)],
          **(dict(joint=len(panels[0][0])) if joint else {}),
          parts=parts,record=info['STRUCT_ID'],imagery=info['SOURCEDATA'],date=info['SOURCEDATE'],oldFit=round(overlap,4),newFit=score,
          outline=[[round2(a),round2(b)]for a,b in local.exterior.coords[:-1]],held=len(main),median=round2(np.median(main))))
        scores.append([x,z,len(residuals),round2(np.median(residuals)),round2(np.percentile(residuals,95))])
    del cloud
homes.sort(key=lambda h:(h['record']=='117115_907593',h['x'],h['z']))
print(len(homes),'buildings',Counter(h['road'] for h in homes))
print(len(issues),'issues',Counter(a[-1] for a in issues))
for field in ['oldFit','newFit','median']:
    print(field,np.percentile([q[field] for q in homes],[0,5,50,95,100]))
if district:(site/'details.json').write_text(json.dumps(details))
output=site/'fitted.json' if district else Path('src/gable-roofs.json')
output.write_text(json.dumps(dict(project=project,queries=links,homes=homes),separators=(',',':'))+'\n')
(site/'points.json').write_text(json.dumps(holdouts,separators=(',',':'))+'\n')
(out/'matches.json').write_text(json.dumps(dict(issues=issues,holdoutBySite=scores),indent=1)+'\n')
