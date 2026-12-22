"""Find candidate mismatches on school and pond routes, without moving them.

Cross-check the shipped graph against historic road polygons. A large
difference can indicate a real change since 2009, a divided road, old
georeferencing, a turn lane or a geometry error. Never auto-correct it.
"""
from pathlib import Path
import hashlib,json,sys
import numpy as np
import pyogrio as o
import shapely as s
import pyproj

def inspect():
    path=Path('.cache/alignment/Amherst_MA_Basemap_2009.lpk')
    if not path.exists():raise FileNotFoundError('Use scripts/register-valley.py to cache the town source.')
    source=json.load(open('src/cherry-registration.json'))
    assert hashlib.sha256(path.read_bytes()).hexdigest()==source['sha256']
    file='/vsizip/{'+str(path.absolute())+'}/data/TOA_2009_Landbase.gdb'
    proj=pyproj.Transformer.from_crs(2249,4326,always_xy=True)
    def world(points):
        lon,lat=proj.transform(*points.T)
        return np.column_stack(((lon+72.515)*82350,(42.39-lat)*111090))
    def feet(x,z):
        return proj.transform(x/82350-72.515,42.39-z/111090,direction='INVERSE')
    rect=(-1750,-3630,1580,2320)
    left,top,right,bottom=rect
    bounds=(*feet(left-150,bottom+150),*feet(right+150,top-150))
    meta,_,wkb,(kind,)=o.raw.read(file,layer='TOA09_ROAD',columns=['TYPE'],bbox=bounds,force_2d=True)
    assert 'Massachusetts Mainland (ftUS)' in meta['crs']
    shapes=s.transform(s.from_wkb(wkb[kind=='RD-PAV']),world)
    shapes=s.intersection(s.buffer(shapes,0),s.box(*rect))
    # Union per 150 m tile to avoid repeatedly intersecting the town polygon.
    cache={}
    tree=s.STRtree(shapes)
    def nearby(key):
        if key not in cache:
            x,z=key
            clip=s.box(x*150-20,z*150-20,x*150+170,z*150+170)
            cache[key]=s.union_all(s.intersection(shapes[tree.query(clip)],clip))
        return cache[key]

    pack=Path('Amherst.app/Contents/Resources/Data/StreamingAssets/Amherst')
    routes=json.loads((pack/'routes.bin').read_bytes())
    streets=['Cherry Lane','Emily Lane','Sheerman Lane','Weaver Circle','East Pleasant Street','Strong Street','Chestnut Street','Regional High School Drive','Triangle Street','North Pleasant Street','Pine Street','Mill Street','State Street','Sand Hill Road']
    roads=routes['roads']
    # Mark intersections by incident segments, counting shared way endpoints.
    degree={}
    for name,t,p in roads:
        for k,pt in enumerate(zip(p[::2],p[1::2])):
            degree[pt]=degree.get(pt,0)+(1 if k==0 or k==len(p)//2-1 else 2)
    junction=s.STRtree([s.Point(pt)for pt,d in degree.items()if d>2])
    result=[];flags=[]
    for name in streets:
        candidates=omitted=ambiguous=0
        samples=[]
        for i,(street,t,pts) in enumerate(roads):
            if street!=name or t<1:continue
            shape=s.LineString(np.reshape(pts,(-1,2)))
            if not shape.intersects(s.box(*rect)):continue
            for k in np.arange(4.5,shape.length-4,3.0):
                center=shape.interpolate(k);x,z=center.coords[0]
                if not left+18<x<right-18 or not top+18<z<bottom-18:continue
                candidates+=1
                if junction.query(center,predicate='dwithin',distance=17).size:
                    omitted+=1;continue
                a=np.array(shape.interpolate(k-4).coords[0])
                b=np.array(shape.interpolate(k+4).coords[0])
                u=b-a;d=np.linalg.norm(u)
                if d<7.85:omitted+=1;continue
                n=u[[1,0]]*[-1,1]/d
                p=np.array([x,z])
                cut=s.LineString([p-n*14,p+n*14])
                span=nearby((int(x//150),int(z//150))).intersection(cut)
                if span.geom_type!='LineString' or not 4.8<span.length<13.5 or span.distance(center)>.001:
                    ambiguous+=1;continue
                mid=np.array(span.interpolate(.5,normalized=True).coords[0])
                error=float((mid-p)@n)
                samples.append((i,float(k),x,z,error,span.length))
        if not samples:continue
        err=np.abs(np.array(samples)[:,4])
        med,p95,peak=np.quantile(err,[.5,.95,1])
        assert candidates==len(samples)+omitted+ambiguous
        result.append(dict(street=name,stations=candidates,junction_or_bend=omitted,ambiguous=ambiguous,used=len(samples),
                           above_1m=int((err>1).sum()),median=round(med,3),p95=round(p95,3),max=round(peak,3)))
        # Flag groups with persistent offsets over at least 30 m. Require
        # consecutive samples and the same side, then keep the middle station.
        group=[]
        def flush():
            if len(group)<11:return
            i,k,x,z,e,w=group[len(group)//2]
            flags.append(dict(street=name,id=i,start=round(group[0][1],1),end=round(group[-1][1],1),
                              length=round(group[-1][1]-group[0][1],1),x=round(x,2),z=round(z,2),
                              median=round(float(np.median([abs(a[4])for a in group])),3)))
        for a in samples:
            if group and (a[0]!=group[-1][0] or a[1]-group[-1][1]>3.01 or a[4]*group[-1][4]<=0 or abs(a[4])<=1):
                flush();group=[]
            if abs(a[4])>1:group.append(a)
        flush()
    flags.sort(key=lambda f:-f['length']*f['median'])
    report={'area':rect,'units':'meters east and south, local origin 42.39 N 72.515 W',
            'source':source['source'],'routes_sha256':hashlib.sha256((pack/'routes.bin').read_bytes()).hexdigest(),
            'description':'Historical cross-section screening only. Not surveyed present-day accuracy or an instruction to relocate roads.',
            'streets':result,'review':flags}
    out=Path('output/pine-study' if '--pine' in sys.argv else 'output/chestnut-study' if '--schoolway' in sys.argv else 'output/alignment-study');out.mkdir(exist_ok=True,parents=True)
    (out/'road-baseline.json').write_text(json.dumps(report,indent=2)+'\n')
    print(len(result),'road names,',sum(a['used'] for a in result),'eligible samples,',len(flags),'review areas')
    for x in flags[:6]:print(x)
if __name__=='__main__':inspect()
