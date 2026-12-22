"""Bake still-water polygons, inset bands, terrain and contact masks.
Run in the local Shapely 2.2 environment after streets and elevation.
The signed shore lattice belongs to the world, including across tile edges.
"""
import json, math, gzip, struct, shutil, hashlib
from pathlib import Path
from collections import defaultdict
import numpy as np
import shapely as s

root=Path('Unity/Assets/StreamingAssets/Amherst')
src=Path('src/reservoirs.json')
out=Path('output/waters-study')
out.mkdir(parents=True,exist_ok=True)
bounds=s.box(-10368,-8496,21024,13104)
# Continuous open water with a flat interior in the USGS grid. Exclude
# rivers and separately reconstructed Puffer's Pond and Campus Pond.
selected=[2877975,236940636,236940633,236940644,280128,118792839,118792840,
 236940631,236940681,236940760,236940765,236940498,1486102117,21194330,
 3348626,3188133,9905575,173936977,173936980,173936981,3352806,236940748,
 1113705554,483221348]
def coords(a):
    return [((p['lon']+72.515)*82350,(42.39-p['lat'])*111090) for p in a]
def rings(row):
    if row['type']=='way':
        assert row['geometry'][0]==row['geometry'][-1]
        return s.Polygon(coords(row['geometry']))
    def close(role):
        lines=[s.LineString(coords(m['geometry'])) for m in row['members'] if m['type']=='way' and m['role']==role]
        faces,left,dangle,invalid=s.polygonize_full(lines)
        assert left.is_empty and dangle.is_empty and invalid.is_empty,row['id']
        return s.union_all(s.get_parts(faces))
    return close('outer').difference(close('inner'))
def save_source():
    source=json.loads(Path('.cache/lakes.json').read_bytes())
    rows={r['id']:r for r in source['elements']}
    records=[]
    for key in selected:
        rec=rows[key]
        g=rings(rec)
        assert g.is_valid and g.geom_type=='Polygon',key
        records.append(dict(id=key,type=rec['type'],name=rec['tags'].get('name','Pelham pond'),
            loops=[s.get_coordinates(q).round(3).tolist() for q in (g.exterior,*g.interiors)]))
    src.write_text(json.dumps(dict(date=source['osm3s']['timestamp_osm_base'],credit='© OpenStreetMap contributors, ODbL 1.0',waters=records),separators=(',',':'))+'\n')
if not src.exists():save_source()
sources=json.loads(src.read_bytes())['waters']
assert [r['id'] for r in sources]==selected
survey=np.memmap(root/'survey.bin',mode='r',dtype='<i2',shape=(3900,5500))
def reference(p):
    # A 12 m inward cut rejects banks and most mixed shoreline DEM pixels.
    step=36 if p.area>1e7 else 6
    x,z,X,Z=map(round,p.bounds)
    zz,xx=np.mgrid[z:Z:step,x:X:step]
    mask=s.contains_xy(p.buffer(-12),xx,zz)
    h=survey[np.rint((zz[mask]+9300)/6).astype(int),np.rint((xx[mask]+10800)/6).astype(int)]
    assert len(h)>10,(p.bounds,len(h))
    level=int(np.median(h))
    agreement=round(float((abs(h-level)<=2).mean()),4)
    assert agreement>.70,(level,agreement)
    return round(level*.05-95,3),len(h),agreement

routes=json.loads((root/'routes.bin').read_bytes())['roads']
profiles=json.loads(Path('Unity/Assets/Resources/RoadRules.json').read_bytes())['profile']
roads=[s.LineString(np.array(r[2]).reshape(-1,2)) for r in routes]
roadsIndex=s.STRtree(roads)
def street_mask(box):
    keep=[]
    for i in roadsIndex.query(box,predicate='intersects'):
        widths=profiles[i][3] if len(profiles[i])>3 else None
        gap=max(widths)/2 if widths else [2.85,4.3,5,5.9,7][routes[i][1]]
        # A 3 m triangle may reach a road from beyond the pavement edge.
        keep.append(roads[i].intersection(box).buffer(gap+4.35))
    return s.union_all(keep) if keep else None

# Dense coast tiles contain one byte each for the body index, decimeters
# of signed distance, and terrain blend. Empty tiles need no storage.
# Entire deep-water tiles require just the body index.
cells=defaultdict(list)
geos=[None]
report=[]
batches=[]
def sheet(body,p):
    # Give fragments an actual distance-to-bank approximation. Cutting the
    # three bands before subdividing sectors avoids false seams at 1152 m.
    cuts=[p,p.buffer(-1.05,quad_segs=2),p.buffer(-4.5,quad_segs=2)]
    rings=[cuts[0]-cuts[1],cuts[1]-cuts[2],cuts[2]]
    x,z,X,Z=p.bounds
    area=0
    for a in range(math.floor(x/1152),math.ceil(X/1152)):
        for b in range(math.floor(z/1152),math.ceil(Z/1152)):
            tile=s.box(a*1152,b*1152,(a+1)*1152,(b+1)*1152)
            if not tile.intersects(p):continue
            poly=[]
            for band in rings:
                clipped=s.intersection(band,tile,grid_size=.002)
                faces=s.get_parts(s.constrained_delaunay_triangles(clipped))
                if len(faces):poly.append(s.get_coordinates(faces).reshape((-1,4,2))[:,:3,:].reshape((-1,2)))
            if not poly:continue
            xy,idx=np.unique(np.concatenate(poly),axis=0,return_inverse=True)
            idx=idx.reshape(-1)
            pts=xy[idx].reshape(-1,3,2)
            u,v=pts[:,1]-pts[:,0],pts[:,2]-pts[:,0]
            area+=.5*np.abs(u[:,0]*v[:,1]-u[:,1]*v[:,0]).sum()
            bank=p.boundary.intersection(tile.buffer(6))
            d=np.minimum(s.distance(s.points(xy),bank),4.5) if not bank.is_empty else np.full(len(xy),4.5)
            assert len(xy)<65535 and np.isfinite(d).all()
            batches.append((body,np.column_stack((xy,d)).astype('<f4'),idx.astype('<u2')))
    assert abs(area-p.area)<max(1,p.area*.0001),(area,p.area)
    return round(float(area),2)

for key,r in enumerate(sources,1):
    p=s.Polygon(r['loops'][0],r['loops'][1:]).intersection(bounds)
    assert p.is_valid and p.area>1000
    level,n,fit=reference(p)
    geos.append(p)
    for prev in geos[1:-1]:assert not prev.intersects(p),r['name']
    s.prepare(p)
    x,z,X,Z=p.bounds
    rr=range(math.floor((x-16)/144),math.ceil((X+16)/144))
    cc=range(math.floor((z-16)/144),math.ceil((Z+16)/144))
    for a in rr:
        for b in cc:
            if not (-72<=a<146 and -59<=b<91):continue
            q=s.box(a*144-16,b*144-16,a*144+160,b*144+160)
            if not p.intersects(q):continue
            cells[a,b].append(-key if p.contains(q) else key)
    area=sheet(key,p)
    entry=dict(id=r['id'],name=r['name'],level=level,stations=n,agreement=fit,area=round(p.area,2),rendered=area,
        islands=sum(len(g.interiors) for g in s.get_parts(p)),nodes=s.get_num_coordinates(p).item())
    print(key,entry,flush=True)
    report.append(entry)
print(len(cells),'lattice tiles',len(batches),'sectors',flush=True)
grid_z,grid_x=np.mgrid[0:144:3,0:144:3]
def coast(a,b,ids):
    x,z=a*144,b*144
    box=s.box(x-23,z-23,x+167,z+167)
    xx,zz=grid_x+x,grid_z+z
    points=None
    nearest=np.full((48,48),-12.7)
    raw=np.zeros((48,48,3),dtype=np.uint8)
    raw[:,:,2]=255
    for body in ids:
        poly=geos[body].intersection(box)
        if poly.is_empty:continue
        bank=poly.boundary
        if points is None:points=s.points(xx,zz)
        dist=np.minimum(12.7,s.distance(points,bank))
        dist=np.where(s.contains_xy(poly,xx,zz),dist,-dist)
        new=dist>nearest
        nearest[new]=dist[new]
        raw[new,0]=body
    raw[:,:,1]=np.rint(nearest*10).astype('i1').view('u1')
    keep=street_mask(box)
    if keep is not None:
        influence=np.clip(s.distance(points,keep)/3.5,0,1)
        raw[:,:,2]=np.rint(255*influence*influence*(3-2*influence)).astype('u1')
    return raw.tobytes()
binary=Path('native/data/reservoirs.bin')
with gzip.GzipFile(filename=str(binary),mode='wb',mtime=0,compresslevel=5) as fp:
    def put(fmt,*items):fp.write(struct.pack('<'+fmt,*items))
    put('4siii',b'LAK1',len(report),len(cells),len(batches))
    for row in report:put('f',row['level'])
    for (a,b),ids in sorted(cells.items()):
        assert len(ids)==1 or min(ids)>0
        put('hhB',a,b,max(0,-ids[0]))
        if ids[0]>0:fp.write(coast(a,b,ids))
    for body,verts,ix in batches:
        put('Bii',body,len(verts),len(ix))
        fp.write(verts.tobytes())
        fp.write(ix.tobytes())
shutil.copyfile(binary,root/binary.name)
(out/'water.json').write_text(json.dumps(dict(waters=report,tiles=len(cells),coast=sum(min(ids)>0 for ids in cells.values()),sectors=len(batches),
    triangles=sum(len(t)//3 for _,_,t in batches),sha256=hashlib.sha256(binary.read_bytes()).hexdigest()),indent=2)+'\n')
print('Water bytes',binary.stat().st_size)
