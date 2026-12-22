"""Fit the four residential streets to the 2009 Amherst landbase.
Local units are east/south metres. The entrance to each lot comes from the
pavement records. A nearby road center can be on the wrong street.
"""
from amherst_2009 import *
import math,json,subprocess,os
from shapely.affinity import affine_transform,translate
from shapely.ops import nearest_points
from math import sin,cos,hypot
folder=Path('.cache/frontages')
folder.mkdir(exist_ok=True,parents=True)
bounds=(-130,-830,655,-1760)
homes=json.loads(Path('src/neighborhood-roofs.json').read_bytes())['homes']
# Indices in the roof survey. The Sheerman connector (988) continues
# the driveway from East Pleasant. 58 and 59 use the same apron on Emily.
ids=[979,991,1144,987,990,1155,980,1008,1019,1005,985,1027,1047,978,
     1003,984,1146,1045,975,1002,1010,1023,1034,981,1000,972,982,954,
     968,964,1018,998,1033,1134,953,983,959,969,1012,1032,1135,977,
     947,971,952,1158,854,976,945,994,951,997,967,974,950,944,986,
     943,949,949,992,942,970,989,956,1089]
assert len(ids)==len(homes)==66
drives={i:g for i,t,g in read('DRIVEWAY',bounds) if t in ('DRIVE-PAV','DRIVE-UNP')}
private={i:g for i,t,g in read('SWALK',bounds) if t=='PWALK'}
def toWorld(h,g,side=0,angle=0):
    yaw=h['yaw']-side*math.pi/2+angle
    return affine_transform(g,[cos(yaw),-sin(yaw),sin(yaw),cos(yaw),h['x'],h['z']])
def toWall(h,g,side):
    yaw=h['yaw']-side*math.pi/2
    return affine_transform(translate(g,-h['x'],-h['z']),[cos(yaw),sin(yaw),-sin(yaw),cos(yaw),0,0])
from maple_plans import shape as lots
foot=[toWorld(h,lots(h)) for h in homes]
buildings=s.union_all(foot)
def roads():
    data=json.loads(subprocess.check_output(['node','scripts/valley-boundaries.mjs']))
    portions=[]
    for lane in data['lanes']:
        for (x,z,r),(a,b,d) in zip(lane,lane[1:]):
            portions.append(s.union(s.Point(x,z).buffer(r,32),s.Point(a,b).buffer(d,32)).convex_hull)
    return s.union_all(portions+[s.Polygon(np.array(q).reshape(-1,2)).buffer(0)for q in data['corners']])
street=roads()
# Trim with a small lap at both ends to avoid grass seams at raster edges.
cut=street.buffer(-.042)
def ring(p):
    assert p.is_valid and not p.interiors and p.geom_type=='Polygon'
    return s.get_coordinates(p.exterior)[:-1].round(4).tolist()
def largest(g):
    return max(s.get_parts(g),key=lambda q:q.area)
def shell(g):
    p=largest(g)
    return s.Polygon(p.exterior)
def neaten(g,tol=.035):
    return shell(g.buffer(.055).buffer(-.054)).simplify(tol)
def pack(p):
    # Keep the triangulation within 3m cells so the height function can
    # split individual triangles on the terrain diagonal without scars.
    out=[]
    l,t,r,b=p.bounds
    for x in range(math.floor(l/3)*3,math.ceil(r/3)*3,3):
        for z in range(math.floor(t/3)*3,math.ceil(b/3)*3,3):
            g=p.intersection(s.box(x,z,x+3,z+3))
            if g.area<.0001:continue
            for q in s.get_parts(s.constrained_delaunay_triangles(g)):
                if q.area>.0001:out.append(ring(q))
    return dict(ring=ring(p),triangles=out)
def joinRoad(g,near):
    # Extend the end cross section, preserving oblique approaches. The
    # short, flared apron tapers back to the mapped sides within two metres.
    d=g.distance(near)
    assert d<2.5,d
    band=largest(g.intersection(near.buffer(d+1.25)))
    mid=band.centroid
    face=nearest_points(mid,near.boundary)[1]
    vx,vz=face.x-mid.x,face.y-mid.y
    # An apron sometimes extends more than a metre into the fitted
    # carriageway. Its contact band can be centered inside the road.
    if near.contains(mid):vx,vz=-vx,-vz
    scale=hypot(vx,vz)
    assert scale>.001
    nx,nz=vx/scale,vz/scale
    sweep=np.array([nz,-nx])
    offsets=(s.get_coordinates(band)-np.array(mid.coords[0]))@sweep
    a=max(-4.3,min(-1.56,offsets.min()))
    b=min(4.3,max(1.56,offsets.max()))
    center=np.array(face.coords[0])-scale*np.array([nx,nz])
    normal=np.array([nx,nz])
    flare=s.Polygon([center+o*sweep+t*normal for o,t in
      [(a+.17,-.48),(b-.17,-.48),(b+.19,scale+.35),(a-.19,scale+.35)]])
    return g.union(flare),list(face.coords[0]),[nx,nz]
def garage(n,p):
    if 'annex' in homes[n]:
        g=homes[n]['annex']
        l,t,r,b=g['part'][:4]
        return dict(wing=-1,side=0,angle=g['angle'],width=5.62,u=(l+r)/2,v=b)
    # Only cut a bay where a clear exterior face borders a broad paved
    # approach. Search every exposed span, including side-entry garages.
    h=homes[n]
    if n in (0,2,59):return None
    best=None
    for side in (0,3,1,2):
        walls=[toWall(h,toWorld(h,s.box(*q[:4])),side).bounds for q in h['parts']]
        surf=toWall(h,p,side)
        other=toWall(h,foot[n],side)
        for i,(l,t,r,b) in enumerate(walls):
            if b-t<3 or r-l<3.28:continue
            visible=s.LineString([(l,b+.052),(r,b+.052)]).difference(other)
            for seg in s.get_parts(visible):
                if seg.length<3.3:continue
                left,_,right,_=seg.bounds
                for w in (4.9,3.02):
                    lo,hi=left+w*.5+.14,right-w*.5-.14
                    if hi<lo:continue
                    u=np.linspace(lo,hi,1+math.ceil((hi-lo)/.24))
                    apron=s.box(u-w*.5,b+.14,u+w*.5,b+4.74)
                    clear=s.area(s.intersection(apron,other))<.06
                    contact=s.area(s.intersection(apron,surf))/(w*4.6)
                    long=s.area(s.intersection(s.box(u-1.39,b+.4,u+1.39,b+6.5),surf))/(2.78*6.1)
                    score=contact+.21*long+.085*(w>4)+.025*(i!=0)+.022*(side==0)-.014*abs(u-(left+right)*.5)
                    score[~clear]=-2
                    j=score.argmax()
                    if contact[j]<.62 or long[j]<.51 or score[j]<.76:continue
                    if best and score[j]<=best[0]:continue
                    best=score[j],dict(side=side,wing=i,width=w,u=float(u[j]),v=b)
    return best[1] if best else None
def bayTie(h,bay):
    u,v,w=bay['u'],bay['v'],bay['width']/2
    return toWorld(h,s.Polygon([(u-w-.18,v-.17),(u+w+.18,v-.17),(u+w+.12,v+1.3),
      (u+w*.81,v+3.2),(u-w*.81,v+3.2),(u-w-.12,v+1.3)]),bay['side'],bay.get('angle',0))
def roundfloat(o):
    if isinstance(o,float):return round(o,5)
    if isinstance(o,list):return list(map(roundfloat,o))
    if isinstance(o,dict):return {k:roundfloat(v) for k,v in o.items()}
    return o
ridge=json.loads(Path('scripts/field/ridge/plan.json').read_bytes())
assert homes[63]['record']==ridge['record']['record']=='116928_906223' and homes[63]['townStructure']==4623
sites={}
shapes={}
for n,(fid,h) in enumerate(zip(ids,homes)):
    if n==63:
        assert fid==989
        sites[n]=ridge['lot']
        shapes[n]=s.Polygon(sites[n]['ring'])
        continue
    raw=drives[fid]
    assert raw.distance(foot[n])<4,(n,fid,raw.distance(foot[n]))
    if n==0:raw=raw.union(drives[988])
    if n==59:
        sites[n]={**sites[58],'shared':58,'bay':None,'id':fid}
        shapes[n]=shapes[58]
        continue
    piece,lip,axis=joinRoad(raw,street)
    if n==0:
        piece,_,_=joinRoad(piece,street.intersection(s.box(-80,-1350,-12,-1250)))
    bay=garage(n,raw)
    if bay:piece=piece.union(bayTie(h,bay))
    p=neaten(piece.difference(buildings.buffer(-.15))).difference(cut)
    p=shell(p).simplify(.015)
    assert p.distance(street)<.005 and p.area>raw.area*.85,(n,p.area,raw.area,p.distance(street))
    shapes[n]=p
    sites[n]=dict(id=fid,bay=bay,lip=lip,axis=axis,ring=ring(p))
# Walks are from PWALK. Four connect to the public right of way,
# separately from the driveway on the same lot. Remaining paths without
# a mapped approach use an inferred route from the drive to the stoop.
paths=[2032,2058,2601,2036,2052,2605,2027,2089,2103,2080,2044,2122,
       2161,2022,2076,2042,0,2156,0,2073,0,2108,2133,2039,0,2021,2035,
       2001,2017,2010,2093,2066,2118,2157,1996,2031,2005,2019,2094,2132,
       2159,2028,0,2016,1999,2622,0,2026,1985,0,2167,2077,2014,2023,
       1995,2168,2050,0,0,2166,2055,1980,2024,2047,1998,2444]
assert len(paths)==66
for i,j in enumerate(paths):
    if i==63:
        assert j==2047
        continue
    if j:
        tip=nearest_points(private[j],foot[i])[0]
        sites[i]['anchor']=list(tip.coords[0])
print('Garage faces:',[(i,d['bay']['side']) for i,d in sites.items() if d['bay'] and d['bay']['side']])
print('Open drives:',[i for i,d in sites.items() if not d['bay']])
print('Coverage',round(sum(p.intersection(drives[ids[n]]).area for n,p in shapes.items())/sum(drives[k].area for k in ids),4))
(folder/'context.json').write_text(json.dumps(roundfloat(sites)))
subprocess.run(['node','scripts/valley-entries.mjs'],env={**os.environ,'AMHERST_LOT_CONTEXT':str(folder/'context.json')},check=True)
entries={int(k):v for k,v in json.loads((folder/'entries.json').read_text()).items()}
for i,e in entries.items():
    p=s.Point(e['step'])
    if p.distance(shapes[i])<.8 or p.distance(buildings)<1:
        print('landing',i,e['side'],p.distance(shapes[i]),p.distance(buildings))
import heapq
def route(a,b,clear):
    # Visibility graph on a local polygon. This keeps a footpath around
    # a projecting garage and keeps apron sampling inside winding paving.
    line=s.LineString([a,b])
    if line.length<.02 or clear.covers(line):return line
    nodes=np.vstack([a.coords[0],b.coords[0],s.get_coordinates(clear)])
    assert len(nodes)<450,len(nodes)
    clear=clear.buffer(.003)
    s.prepare(clear)
    visited=set()
    queue=[(0,0,[0])]
    best=np.full(len(nodes),np.inf)
    best[0]=0
    while queue:
        d,i,path=heapq.heappop(queue)
        if i in visited:continue
        visited.add(i)
        if i==1:return s.LineString(nodes[path])
        costs=d+np.linalg.norm(nodes-nodes[i],axis=1)
        targets=np.where(costs<best-1e-6)[0]
        if len(targets)==0:continue
        rays=s.linestrings(np.stack([np.broadcast_to(nodes[i],(len(targets),2)),nodes[targets]],axis=1))
        for j in targets[s.covers(clear,rays)]:
            best[j]=costs[j]
            heapq.heappush(queue,(costs[j],int(j),path+[int(j)]))
    raise ValueError((a,b,clear.distance(a),clear.distance(b)))
def walkPath(n):
    entry=entries[n]
    drive=shapes[n]
    fid=paths[n]
    public=n in [31,38,39,62]
    step=s.Point(entry['step'])
    bed=step.buffer(34).envelope
    yard=bed.difference(buildings.intersection(bed.buffer(2)).buffer(.84,join_style=2))
    room=next(q for q in s.get_parts(yard) if q.contains(step))
    if fid:
        old=private[fid]
        path=old.difference(buildings)
        # The landbase may show a walk under an estimated stoop. Join the
        # step on its free side with a clear metre-wide connection.
        core=path.buffer(-.35).intersection(room)
        if core.is_empty:core=path.intersection(room)
        if core.is_empty:core=nearest_points(room,old)[0]
        link=route(step,nearest_points(step,core)[1],room)
        path=path.union(link.buffer(.65))
    else:
        path=step.buffer(.74)
    if not public and path.intersection(drive.buffer(-.06)).area<.12:
        a=path.buffer(-.28).intersection(room)
        b=drive.buffer(-.53).intersection(room)
        # A small segment near the edge can be disconnected. Use the
        # component that contains the actual step.
        a=next((p for p in s.get_parts(a) if p.distance(step)<.03),a)
        if a.is_empty:a=step
        if b.is_empty:b=drive.intersection(room)
        p,q=nearest_points(a,b)
        path=path.union(route(p,q,room).buffer(.625))
    path=path.union(step.buffer(.76)).difference(buildings)
    path=neaten(path.difference(drive.buffer(-.057)))
    assert path.distance(step)<.011 and (public or path.intersection(drive).area>.014),(n,fid,path.distance(step),path.intersection(drive).area)
    return dict(source=fid,step=entry['step'],public=public,**pack(path))
def centerline(n):
    area=shapes[n]
    site=sites[n]
    bay=site['bay']
    if bay:
        start=toWorld(homes[n],s.Point(bay['u'],bay['v']+.47),bay['side'],bay.get('angle',0))
    else:start=s.Point(entries[n]['step'])
    end=s.Point(site['lip'])
    for width in [1.24,1,.72,.44,.18,.06]:
        core=area.buffer(-width).simplify(.037)
        q=max(s.get_parts(core),key=lambda a:a.area)
        if q.distance(end)<width+1.7 and q.distance(start)<area.distance(start)+width+2.1:break
    pts=route(nearest_points(start,q)[1],nearest_points(end,q)[1],q)
    line=s.LineString(list(pts.coords)+[end.coords[0]])
    return [[round(p.x,4),round(p.y,4),round(max(.53,min(3.4,area.boundary.distance(p))),3)] for p in s.line_interpolate_point(line,np.linspace(0,1,33),normalized=True)]
for i in sites:
    site=sites[i]
    if i==63:
        assert s.Point(entries[i]['step']).distance(s.Point(site['walk']['step']))<.001
        continue
    if i!=59:site.update(pack(shapes[i]))
    else:del site['ring']
    site['walk']=walkPath(i)
    site['line']=centerline(i)
    site['source']=[ids[i],988] if i==0 else [ids[i]]
    site['record']=homes[i]['record']
dest=Path('src/valley-lots.json')
sites=roundfloat(sites)
sites[63]=ridge['lot'] # Preserve shared survey vertices at source precision.
dest.write_text(json.dumps(sites,separators=(',',':'))+'\n')
print('Wrote',dest,dest.stat().st_size,'bytes')
