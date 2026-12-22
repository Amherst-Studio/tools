"""Illustrative furnishings along surveyed residential driveways.
Use actual native obstacles and street profiles. No placement claims that
these particular vehicles or letterboxes exist at these locations.
"""
from amherst_2009 import *
from collections import defaultdict
import json,subprocess,zlib,struct,math
from shapely.affinity import rotate
base=Path("Unity/Assets/StreamingAssets/Amherst")
out=Path("output/apron-study")
drives=defaultdict(list)
obstacles=[]
def box(x,z,w,d,a):return rotate(s.box(x-w/2,z-d/2,x+w/2,z+d/2),a,origin=(x,z),use_radians=True)
for t,i,paths in json.loads(Path('src/aprons.json').read_bytes()):
    g=s.Polygon(paths[0],holes=paths[1:])
    if t in ('drive','gravel'):drives[i].append(g)
    elif t!='island':obstacles.append(g)
    else:obstacles.append(g.buffer(1))
with (base/'world.bin').open('rb') as f:
    for key,(pos,n,_) in json.loads((base/'index.bin').read_bytes()).items():
        ix,iz=map(int,key.split(','))
        if not(-22<=ix<=32 and -37<=iz<=71):continue
        f.seek(pos)
        d=zlib.decompressobj().decompress(f.read(n),1048576)
        a,homes,_,_=json.loads(d[4:4+struct.unpack('<I',d[:4])[0]])
        for x,z,w,l,yaw,outline in homes:
            obstacles.append(box(x,z,w+.56,l+.56,yaw))
        for item in a:
            k,x,_,z,yaw,*rest=item
            if 44<=k<50:obstacles.append(box(x,z,2.46,5.98,yaw))
            if 6<=k<24:obstacles.append(s.Point(x,z).buffer(.63,5))
# The road graph and walking strips take priority over decorative props.
roads=json.loads(subprocess.check_output(['node','scripts/apron-roads.mjs']))
lineages={}
for i,n,t,pr,rows in roads:
    if len(rows)<2:continue
    line=s.LineString([r[:2]for r in rows])
    if t<0:
        obstacles.append(line.buffer(1.36,5))
    else:
        lineages[i]=(n,t,line)
        for a,b in zip(rows,rows[1:]):
            obstacles.append(s.LineString([a[:2],b[:2]]).buffer(max(a[2],b[2])+.4,5))
for i,t,g in read('SWALK',(-3200,10110,4410,-5090)):
    if t not in ('PWALK','CONC_PAD','BRICK_PAD'):obstacles.append(g)
tree=s.STRtree(obstacles)
drive_tree=s.STRtree([g for gs in drives.values()for g in gs])
placed=[];used=set();spots=[]
def can(p,r):
    if len(tree.query(p,'dwithin',distance=r)):return False
    return not any(p.distance(g)<r for u,v,g in local)
for fid,idx,name,x,z,gap,lip in json.loads((out/'joins.json').read_bytes()):
    if fid in used or not 2.35<lip<11 or idx not in lineages:continue
    _,t,line=lineages[idx]
    if t>2:continue
    origin=s.Point(x,z)
    if not drives[fid]:continue
    g=min(drives[fid],key=lambda a:a.distance(origin))
    if g.distance(origin)>.32 or not 22<g.area<650:continue
    used.add(fid)
    q=line.interpolate(line.project(origin))
    a=math.atan2(z-q.y,x-q.x)
    u,v=math.cos(a),math.sin(a)
    rng=np.random.default_rng(377*fid)
    local=[row for row in placed if abs(row[0]-x)<64 and abs(row[1]-z)<64]
    def at(d,j):return x+u*d-v*j,z+v*d+u*j
    def add(k,h,b,yaw,p):
        spots.append([k,round(h,3),round(b,3),round(yaw,6),fid,idx])
        placed.append((h,b,p))
        local.append((h,b,p))
    if rng.random()<.54:
        # The WHOLE vehicle, including its clearance allowance, must fit.
        s.prepare(g)
        accepted=False
        for distance in [12,9.5,15,7.25,19,22]:
            if distance+gap<6.3:continue
            for shift in [0,.63,-.63,1.48,-1.48,2.9,-2.9]:
                h,b=at(distance,shift)
                if not g.contains(s.Point(h,b)):continue
                for bend in (0,.21,-.21,.42,-.42):
                    yaw=a+math.pi/2+bend
                    shell=box(h,b,2.26,5.54,yaw)
                    if not g.contains(shell) or not can(shell,.55):continue
                    if rng.random()<.43:yaw+=math.pi
                    add(int(rng.integers(44,50)),h,b,yaw,shell)
                    accepted=True
                    break
                if accepted:break
            if accepted:break
    if rng.random()<.76:
        sign=-1 if rng.random()<.5 else 1
        for d in (1.93,2.57,3.47):
            found=False
            for side in [sign,-sign]:
                h,b=at(d-gap,side*(lip*.5+.97))
                p=s.Point(h,b)
                if not can(p,.83) or len(drive_tree.query(p,'dwithin',distance=.58)):continue
                if any(p.distance(s.Point(u,v))<3 for u,v,g in local):continue
                add(int(rng.integers(0,3)),h,b,a+math.pi/2,p.buffer(.48,5))
                found=True
                break
            if found:break
print('furniture candidates',len(used),'lots',len(spots),'props',sum(k>=44 for k,*_ in spots),'cars')
Path('src/apron-sites.json').write_text(json.dumps(spots,separators=(',',':')))
