"""Read-only Wildwood car geometry check, run from project root.

Use the alignment Python with -IB. Default tests native packed locations, paint
and lane. --trial PATH_TO_FLOAT_XYZ tests proposed placements and supplied
triangles before the next world bake. Results describe geometry, not gameplay.
"""
import argparse, hashlib, json, math, struct, subprocess, sys
from pathlib import Path
import numpy as np
import shapely as sh
from shapely.affinity import affine_transform
sys.path.insert(0,str(Path('scripts/park').resolve()))
from grade import Heights
from packed import readjson, readchunk, unpack

args=argparse.ArgumentParser(description=__doc__)
args.add_argument('--trial',type=Path)
trial=args.parse_args().trial
assets=Path('Unity/Assets')
world=assets/'StreamingAssets/Amherst'
packet=readjson(Path('src/wildwood-parking.json'))
x,z,a=packet['axes']['origin']
C,S=math.cos(a),math.sin(a)
rotation=np.array([[C,-S],[S,C]])
def local(XZ):return (np.asarray(XZ)-[x,z])@rotation
def registered(points):return np.asarray(points)+packet['registration']['offsetUV']
rail={p['id']:registered(p['line'])for p in packet['parking']+packet['crosswalk']}
island=sh.Polygon(registered(packet['median']['ring']))
walk=sh.Polygon(registered(packet['link']['ring']))
hatches=sh.union_all([sh.Polygon(rail[k])for k in [21122,21121,19637]])
symbols=sh.union_all([sh.Polygon(registered(f['line']))for f in packet['directional']if f['id']in [20304,20305,20589,20590,20591]])
def box(pos,yaw,w,d):
    c,s=math.cos(yaw-a),math.sin(yaw-a)
    return affine_transform(sh.box(-w,-d,w,d),[c,-s,s,c,*local(pos)])
index=readjson(world/'index.bin')
cars=[];others=[];trees=[]
for key in ['0,1','1,1','0,2','1,2']:
    offset,count,_=index[key]
    meta,_,_=unpack(readchunk(world/'world.bin',offset,count))
    for row in meta[0]:
        ident,X,_,Z,yaw,sx,sy,sz,*extra=row
        u,v=local([X,Z])
        if 44<=ident<50:
            if -80<u<30 and -54<v<-19:
                if not trial:cars.append(row)
            else:others.append(box([X,Z],yaw,1.18*sx,2.54*sz))
        elif 10<=ident<24:trees.append(sh.Point(u,v))
road=np.asarray(readjson(world/'routes.bin')['roads'][2277][2],float).reshape(-1,2)
for j,(X,Z,E,N)in enumerate(readjson(Path('src/wildwood-registration.json'))['steps'],19):
    if trial and np.allclose(road[j],[X,Z]):road[j]=E,N
    assert np.allclose(road[j],[E,N],atol=.0001,rtol=0)
lane=sh.LineString(local(road))
if trial:
    query="import g from './scripts/school-gardens.mjs';console.log(JSON.stringify([...g.values()].flat().filter(r=>r.length===9&&r[0]>=44&&r[0]<50)))"
    cars=json.loads(subprocess.check_output(['node','--input-type=module','-e',query]))
    points=np.fromfile(trial,'<f4').reshape(-1,3,3)
else:
    blob=(assets/'Resources/Places.bytes').read_bytes()
    size=int.from_bytes(blob[:4],'little')
    pos=np.frombuffer(blob,'<f4',count=size//8,offset=4).reshape(-1,3,3)
    hits=np.flatnonzero(np.linalg.norm(pos[:,0,[0,2]]-[98.06666,248.5746],axis=1)<.00004)
    # Several triangles share the same first corner. Match the entire XZ run.
    start=[j for j in hits if hashlib.sha256(pos[j:j+1654,:,[0,2]].tobytes()).hexdigest()=='f051464f7a32f22d1c04fea2e56edfb79fac64a53036d8460d1c72214bb6ab43']
    assert len(start)==1,start
    points=pos[start[0]:start[0]+1654]
paint=sh.union_all(sh.polygons(local(points[:,:,[0,2]].astype(float))))
assert abs(paint.area-78.140069)<.00005
# Reconstruct each Fleet.cs body, glazing and four wheel assemblies at all LODs.
data=(assets/'Resources/Afterhours/Cars/Traffic.bytes').read_bytes()
version,entries,finishes=struct.unpack_from('<3I',data)
assert version==0x32524143 and finishes==12
start=12+entries*6+finishes*3
models={}
for k in range(44,50):
    _,_,radius,track,front,back=struct.unpack_from('<6f',data,start)
    start+=24
    parts=[]
    for j in range(9):
        n,m=struct.unpack_from('<2I',data,start);start+=8
        P=np.frombuffer(data,'<f4',count=n*8,offset=start).reshape(n,8)[:,:3].astype(float)
        start+=n*32+m*2
        if j%3!=2:parts.append((False,P))
        else:
            for axle in [front,back]:
                for side in [1,-1]:
                    parts.append((True,P*[side,1,side]+[side*track,radius,-axle]))
    models[k]=parts
assert start==len(data)
# Use the native terrain and adjusted lane, with the interpolation window here.
grade=Heights(assets)
grade.x0,grade.z0=75,189
grade.cache=np.array([[grade.vertex(3625+i,3163+j)for i in range(38)]for j in range(38)])
H=grade.height
def norm(v):return v/np.linalg.norm(v)
def mesh(row):
    ident,X,Y,Z,A,sx,sy,sz,finish=row
    c,s=math.cos(A),math.sin(A)
    F=norm(np.array([2*s,H(X+s,Z-c)-H(X-s,Z+c),2*c]))
    R=np.array([2*c,H(X+c,Z+s)-H(X-c,Z-s),-2*s])
    U=norm(np.cross(F,R));R=np.cross(U,F)
    assert abs(Y-H(X,Z)-.013)<.0001
    basis=np.stack([R*sx,U*sy,F*sz])
    shapes=[];contacts=[]
    for wheel,v in models[ident]:
        pts=(v@basis)*[1,1,-1]+[X,H(X,Z)+.012,Z]
        shapes.append(local(pts[:,[0,2]]))
        if wheel:contacts.append(float(np.min(pts[:,1]-H(pts[:,0],pts[:,2]))))
    V=np.concatenate(shapes)
    return sh.MultiPoint(V).convex_hull,len(V),contacts
# Independent historical body + paint assignments. Ordering is west to east.
expected=[(45,7,19653,19652),(49,7,19606,19607),(49,5,19647,19646),
          (44,0,19613,19614),(45,10,19621,19620),(45,7,19640,19639)]
assert len(cars)==6 and all(len(row)==9 for row in cars)
cars.sort(key=lambda row:local([row[1],row[3]])[0])
placed=[];wheel=[];tested=0
for row,(model,color,left,right)in zip(cars,expected):
    ident,X,Y,Z,A,sx,sy,sz,finish=row
    assert (ident,finish,sx,sy,sz)==(model,color,.926,.99,.91)
    bay=sh.Polygon([*rail[left],*rail[right][::-1]])
    axis=np.mean([rail[left],rail[right]],axis=0)
    assert np.linalg.norm(local([X,Z])-axis.mean(axis=0))<.0001
    assert abs(np.dot((axis[1]-axis[0]),[math.cos(A-a),math.sin(A-a)]))<.0001
    hull,n,contact=mesh(row)
    tested+=n;wheel.extend(contact)
    footprint=box([X,Z],A,sx,sz*2.43)
    nominal=box([X,Z],A,1,2.38)
    bound=sh.union_all([hull,footprint,nominal]).convex_hull
    assert bay.contains(bound) and len(contact)==12
    assert not others or min(bound.distance(q)for q in others)>6
    placed.append(bound)
assert len(wheel)==72 and max(map(abs,wheel))<.055,(min(wheel),max(wheel))
spacing=min(p.distance(q)for i,p in enumerate(placed)for q in placed[:i])
assert spacing>6
all_cars=sh.union_all(placed)
obstacles={'paint':(paint,.06),'lane':(lane,3.4),'island':(island,.14),'crossing':(walk,10),
           'historic symbols':(symbols,1.2),'hatching':(hatches,3),'tree origins':(sh.union_all(trees),.45)}
clearance={name:round(all_cars.distance(g),4) for name,(g,_) in obstacles.items()}
for name,(_,limit)in obstacles.items():assert clearance[name]>limit,(name,clearance)
# Test sight lines to the lane crossing from 2 through 20 m in each direction.
# These are conservative 2D car silhouettes, not a camera rendering test.
rays=[]
for line in [(rail[19602]+rail[19854][::-1])*.5,[[-43.27,-28.55],[-43.27,-9.65]]]:
    crossing=sh.LineString(line).intersection(lane)
    assert crossing.geom_type=='Point'
    d=lane.project(crossing)
    for sign in [-1,1]:
        for length in range(2,21):
            eye=lane.interpolate(d+sign*length)
            for shift in [-2,0,2]:
                target=sh.Point(crossing.x,crossing.y+shift)
                rays.append(sh.LineString([eye,target]))
assert all(not r.intersects(all_cars)for r in rays)
print('trial' if trial else 'packed','Wildwood 6 cars at 3 distances, vertices',tested,
      'tire extrema mm',round(min(wheel)*1000,2),round(max(wheel)*1000,2),
      'car separation m',round(spacing,3),'crossing rays clear',len(rays),'gaps m',clearance)
