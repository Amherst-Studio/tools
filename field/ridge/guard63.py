"""Parcel guard for 116928_906223. Run from project root with the GIS Python (-IB).
No writes, imports of game code or bakes. See GUARD.md. All lengths in metres.
"""
import argparse, hashlib, json, math, struct, zlib
from pathlib import Path
from functools import lru_cache
import numpy as np
import shapely as sh
from shapely.ops import substring

HERE=Path(__file__).resolve().parent
ASSETS=Path("Unity/Assets")
S=ASSETS/"StreamingAssets/Amherst"
R=ASSETS/"Resources"
CELL="3,-10"
SITE="116928_906223"
HOME=Path("src/neighborhood-roofs.json")
LOTS=Path("src/valley-lots.json")
FILES={S/"world.bin",S/"index.bin",S/"walks.bin",R/"Roofscape.bytes",R/"CurbMargins.bytes"}
read=lambda p:json.loads(p.read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
def filehash(p):
    with p.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def require(ok,why):
    if not ok:raise ValueError(why)
def same(a,b,why):
    require(a==b,why)
def close(a,b,tol,why):
    require(np.max(abs(np.array(a)-np.array(b)))<=tol,f"{why}: {a} vs {b}")
def exact(a,b,why):
    require(a.shape==b.shape and a.tobytes()==b.tobytes(),why)
def footprint(g,h,tol,label):
    require(g.is_valid and h.is_valid and g.area and h.area,f"{label}: invalid or empty")
    error=g.symmetric_difference(h).area
    require(error<=tol,f"{label}: {error:.6f} square metres differ")
def order(p):return sh.Polygon(p["xz"])
def tri_union(rows):
    polys=sh.polygons(rows)
    return sh.union_all(polys[sh.area(polys)>1e-10])
def tile(a):
    return np.frombuffer(a,dtype="<f4").reshape(2,-1,3,3)
def xz(points):return points[...,::2].astype(float)
def survey(path):
    require(filehash(path)=="a8132a12d7a60ecdd8619f0f9fb4a7980639d17b5bb9d8ed3cb0427832bbf9b2","survey digest")
    return read(path)

class Site:
    def __init__(self,packet,old):
        self.packet=packet
        frame=packet["frame"]
        same((frame["site"],frame["record"],frame["tile"]),(63,SITE,CELL),"identity")
        self.yaw=frame["yawRad"]
        c,s=math.cos(self.yaw),math.sin(self.yaw)
        self.rot=np.array([[c,-s],[s,c]])
        self.origin=np.array(frame["originXZ"])
        self.base=frame["base"]
        self.p=p=packet["plan"]
        self.env=order(p["surveyEnvelope4623"])
        self.walk=order(p["walk2047"])
        self.path=sh.LineString(p["center2893"]["xz"])
        self.approach=substring(self.path,.30,self.path.length-.30)
        self.entrance=sh.LineString([p["endpoint"]["xz"],self.world([2.7270586,7.1])])
        self.old=old
        self.wedge=order(p["garage"]["restoreOnly"])
        self.drive=sh.snap(sh.Polygon(old["ring"]),self.wedge,.000001).union(self.wedge)
        self.sill=sh.LineString(p["garage"]["check23cmOut"]["xz"])
        # Strip only the inferred recessed entrance from the historical outer envelope.
        opening=sh.Polygon(self.world([[1.1,6.77],[4.4,6.77],[4.4,8.54],[1.1,8.54]]))
        self.floor=self.env.difference(opening)
        self.limit=self.env.buffer(3.2).union(self.drive.buffer(2.2)).union(self.walk.buffer(.15))
        self.rear=sh.union_all([order(k) for k in [p["retain"]["rearDeck6032"],*p["retain"]["rearStairs"]]])
        self.limit=self.limit.union(self.rear.buffer(.5))
    def world(self,uv):return np.array(uv)@self.rot.T+self.origin
    def local(self,points):return (np.asarray(points)-self.origin)@self.rot
    def check_source(self,h,d):
        same([h[k] for k in ("record","road","x","z","base","townStructure")],[SITE,"Cherry Lane",*self.origin,self.base,4623],"house anchor")
        close(h["yaw"],self.yaw,1e-6,"yaw")
        footprint(sh.Polygon(self.world(h["outline"])),self.env,.002,"upper 4623")
        footprint(sh.Polygon(self.world(h["floor4623"])),self.floor,.002,"lower 4623")
        same([d[k] for k in ("record","id","source","lip","line","axis")],[self.old[k] for k in ("record","id","source","lip","line","axis")],"989 identity or street tie")
        same([d["walk"]["source"],d["walk"]["public"],d["bay"]["side"]],[2047,False,3],"walk and bay")
        close(d["anchor"],self.p["endpoint"]["xz"],.001,"2893 endpoint")
        close(d["walk"]["step"],self.p["candidateLowStepToe"]["xz"],.001,"entry step")
        same(d["triangles"][:len(self.old["triangles"])],self.old["triangles"],"lost source driveway")
        for label,row,g in [("2047",d["walk"],self.walk),("989",d,self.drive)]:
            footprint(sh.Polygon(row["ring"]),g,.003,label+" source")
            footprint(tri_union(np.array(row["triangles"])),g,.004,label+" triangles")
    def check_floor(self,polygon,other):
        footprint(polygon,self.floor,.008,"collision outline")
        require(self.floor.hausdorff_distance(polygon)<.003,"collision perimeter or bay misplaced")
        wall=sh.union_all([polygon,*other])
        require(wall.intersection(self.walk).area<.002 and wall.intersection(self.path).length<.001,"collision walks over 2047")
        gap=min(wall.distance(self.approach),wall.distance(self.entrance))
        require(gap>=.24,f"body radius blocked at {gap:.4f}")
        require(self.walk.boundary.distance(self.approach)>.29,"centerline edge clearance")
        require(self.sill.difference(self.drive.buffer(.001)).length<.001,"989 garage gap")
        return round(gap,4)

def polygon(row):
    x,z,w,d,yaw,poly=row
    co,si=math.cos(yaw),math.sin(yaw)
    R=np.array([[co,-si],[si,co]])
    require(w>0 and d>0,"invalid solid")
    box=np.array([w,d])*[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]]@R.T+[x,z]
    if not poly:return sh.Polygon(box)
    a=np.array(poly).reshape(-1,2)
    require(np.all(abs((a-[x,z])@R)<=[w/2+1e-5,d/2+1e-5]),"collider outside broadphase")
    return sh.Polygon(a)

def catalog(old,new,site,proposal,full):
    for name in (HOME,LOTS):
        a=read(old/name)
        b=read(new/name) if (new/name).exists() else a
        if a==b:
            require(not full,f"{name} missing installed 63 override")
            continue
        if name==HOME:
            b["homes"][63],h=a["homes"][63],b["homes"][63]
            same(h,proposal["record"],"unreviewed house record")
        else:
            b["63"],d=a["63"],b["63"]
            same(d,proposal["lot"],"unreviewed driveway record")
        same(a,b,f"{name} modified outside site 63")
    site.check_source(proposal["record"],proposal["lot"])

def world(root):
    idx=read(root/S/"index.bin")
    offset=0
    h=hashlib.sha256()
    valid=[]
    with (root/S/"world.bin").open("rb") as f:
        for key,(start,n,size) in idx.items():
            require(start==offset and n>0 and size>0,"world index")
            if key!=CELL:valid.append((key,n,size))
            offset+=n
        start,n,size=idx[CELL]
        require(f.seek(0,2)==offset,"world file size")
        f.seek(0)
        for i,length in enumerate([start,offset-start-n]):
            if i:
                body=zlib.decompress(f.read(n))
                same(len(body),size,"world inflate")
            for k in range(0,length,1<<20):h.update(f.read(min(length-k,1<<20)))
        valid.append(list(idx).index(CELL))
    at=4+int.from_bytes(body[:4],"little")
    meta=json.loads(body[4:at])
    end=at+288*288*4
    return (h.digest(),valid),meta,body[at:end],tile(body[end:])

def distant(root):
    b=(root/R/"Roofscape.bytes").read_bytes()
    at=4+8*int.from_bytes(b[:4],"little")
    found=None
    while at<len(b):
        i,j,n=struct.unpack_from("<iiI",b,at)
        if (i,j)==(3,-10):
            require(found is None,"duplicate silhouette")
            found=(sha(b[:at]+b[at+12+n:]),tile(b[at+12:at+12+n]))
        at+=12+n
    require(at==len(b) and found is not None,"silhouette file")
    return found

def pages(root):
    # Both the raw packed curb runs and the actual runtime mask are tested.
    a=(root/R/"CurbMargins.bytes").read_bytes()
    same(a[:4],b"VGE1","margin header")
    at=4;rg=None
    while at<len(a):
        i,j,n=struct.unpack_from("<hhI",a,at)
        if (i,j)==(3,-10):
            require(rg is None,"duplicate curb")
            other=sha(a[:at]+a[at+8+n:])
            rg=np.zeros((290*290,2),dtype=np.uint8)
            pos=at+8;last=0
            while pos<at+8+n:
                start,num=struct.unpack_from("<IH",a,pos)
                require(start>=last and num>0,"curb run")
                last=start+num;pos+=6
                rg[start:last]=np.frombuffer(a,dtype="u1",offset=pos,count=2*num).reshape(-1,2)
                pos+=2*num
            same(pos,at+8+n,"curb end")
        at+=8+n
    require(at==len(a) and rg is not None,"missing curb")
    b=(root/S/"walks.bin").read_bytes()
    same(b[:4],b"WKS1","walk header")
    end=8+12*int.from_bytes(b[4:8],"little")
    start=end;here=None;rest=hashlib.sha256()
    for off in range(8,end,12):
        i,j,at,n=struct.unpack_from("<hhII",b,off)
        require(at==start and n>0,"walk directory")
        start+=n
        if (i,j)==(3,-10):
            require(here is None,"duplicate walk page")
            here=np.frombuffer(zlib.decompress(b[at:start],-15),dtype="u1").reshape(290,290,4)
            rest.update(struct.pack("<I",off))
        else:
            rest.update(struct.pack("<hhI",i,j,n))
            rest.update(b[at:start])
    require(start==len(b) and here is not None,"walk directory end")
    exact(here[:,:,:2],rg.reshape(290,290,2),"walk and curb channels disagree")
    return (other,rest.digest()),here

def check_mask(site,before,after):
    # These measured surfaces have no other protected paths within their isolated
    # change area. Permit only the exact three old G low bits to be released.
    # Compute the coverage geometrically, independent of the producer's per-triangle stamp.
    expected=before.copy()
    row,col=np.indices((290,290))
    x=432+col/2-.25;z=-1440+row/2-.25
    region=site.drive.union(site.walk)
    ix=(x>455)&(x<493)&(z>-1368)&(z<-1330)
    pts=sh.points(x[ix],z[ix])
    near=sh.distance(region,pts)
    old_zone=sh.Polygon(site.old["walk"]["ring"]).union(sh.Polygon(site.old["ring"]))
    released=(sh.distance(old_zone,pts)<.74)&(near>=.74)
    exact(sh.get_coordinates(pts[released]),np.array([[478.25,z] for z in (-1352.25,-1351.75,-1351.25)]),"old path release")
    channel=expected[:,:,1][ix]
    channel[released]&=254
    channel[near<.74]|=1
    expected[:,:,1][ix]=channel
    same(int(np.count_nonzero(expected!=before)),98,"95 additions + 3 releases")
    exact(after,expected,"unexpected mask, curb, public sidewalk or missing private protection")
    return {"added":95,"released":3}

# This owner is the single 18-segment retaining wall in the signed field.
# Control geometry has an independent interval, after paths but before neighbors.
W0,W1=27132,28848
WALL_SHA="b5cce912b5c830bce55ec5c7958f18905b9a0f4ae973b9570795a16f17bfcdf5"
BORDER_SHA="7b3245478e7d1d6d9719f4203d555fc5f46600afbea8a079cff1c54d285e4dde"

def old_wall(before,site):
    _,meta,_,mesh=before
    same(sha(mesh[:,W0:W1].tobytes()),WALL_SHA,"original wall 1014")
    historic=sh.LineString(site.p["retain"]["wall1014"]["xz"])
    runs=meta[1][12:30]
    require(len(runs)==18 and all(abs(b[3]-.412)<.0001 and not b[5] for b in runs),"wall contact widths")
    reach=sh.union_all([polygon(row) for row in runs])
    require(reach.buffer(.001).covers(historic),"1014 centerline no longer protected")
    require(np.max(sh.distance(sh.points(xz(mesh[0,W0:W1]).reshape(-1,2)),historic))<.269,"wrong 1014 interval")

def detail_mesh(root,piece):
    import subprocess
    module=root/(piece+".mjs")
    require(module.is_file(),"missing surveyed "+piece)
    return tile(subprocess.check_output(["node",str(HERE/"emit63.mjs"),"--"+piece,str(module)]))

def check_border(near,border,site):
    same(border.shape,(2,1490,3,3),"border count")
    same(sha(border.tobytes()),BORDER_SHA,"review border emitter")
    exact(near[:,-1490:],border,"border registration or placement")
    p=sh.points(xz(border[0]).reshape(-1,2))
    for g,name in [(site.walk,"2047"),(site.drive,"989"),(site.floor,"4623")]:
        require(np.min(sh.distance(p,g))>.001,"border intrudes "+name)
    return near[:,:-1490]

def wall_checks(m,site,old):
    # Reconstruct the two offsets directly from all 34 raw TOA09 vertices.
    # Sampling all cap joins and buried footings catches clipped turns, floating
    # corners and end gaps even if the display and replay emitters share a bug.
    center=np.asarray(site.p["retain"]["wall1014"]["xz"])
    same(len(center),34,"survey 1014 vertices")
    line=sh.LineString(center)
    tri=m[0].astype(float)
    require(np.isfinite(m).all() and np.all(m[1]>=0),"1014 invalid material")
    points=tri.reshape(-1,3)
    coords=xz(points)
    grade=projected_heights(old)
    levels=np.array([grade(x,z) for x,z in center])
    crest=np.maximum(levels+.068,site.base+1.056+.058*np.linspace(0,1,34))
    top=[];foot=[]
    for side in (1,-1):
        for half in (.209,.155):
            curve=np.asarray(line.offset_curve(side*half,join_style="mitre").coords)
            same(curve.shape,center.shape,"1014 miter count")
            for i,p in enumerate(curve):
                sel=np.linalg.norm(coords-p,axis=1)<.0002
                require(np.any(sel),"1014 missing measured miter")
                y=points[sel,1]
                soil=grade(*p)
                if half==.209:
                    close(y.max(),crest[i]-.012,.00015,"wall grade at cap")
                    top.append(y.max()-soil)
                else:
                    foot.append(soil-y.min())
    require(min(top)>.024 and min(foot)>.045,"wall grade at support")
    planar=xz(tri)
    normals=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    require(np.all(np.linalg.norm(normals,axis=1)>1e-9),"1014 degenerate faces")
    env=line.buffer(.209,cap_style="flat",join_style="mitre")
    footprint(tri_union(planar),env,.001,"1014 projected envelope")
    # Width .386 m distinguishes polished caps from recessed mortar and sides.
    cap=abs(normals[:,1])>.04
    side_distance=sh.distance(sh.points(planar),line)
    cap&=np.all((side_distance>.187)&(side_distance<.201),axis=1)
    same(int(cap.sum()),66,"1014 cap coverage")
    require(np.all(normals[cap,1]>0),"1014 inverted polished surface")
    require(line.distance(site.walk)>4 and line.distance(site.drive)>13,"1014 lot axis")
    same(sha(m.tobytes()),"0d3ae8bb70567f813068049e2ae53eacb580e4de94e4b323e771fab2e2e0c2a6","review measured 1014 emitter")
    return {"faces":len(tri),"lengthM":round(line.length,5),"surveyNodes":34,
            "minimumCapAboveGradeM":round(min(top),5),"minimumFootBurialM":round(min(foot),5)}

def check_neighborhood(old,far,site):
    # Immutably identified by the Daybreak owner signature, not by a moving bbox.
    _,meta,_,mesh=old
    same(mesh.shape,(2,32460,3,3),"baseline cell")
    same(sha(mesh[:,9235:14690].tobytes()),"a99a0acbcaa1ae608761e62e7b787e589632f7b1c9e866fe79c6b711b517e350","baseline owner faces")
    same(sha(mesh[:,24751:24843].transpose(1,0,2,3).tobytes()),"728c42a907f18bc217347cadb050a967fb924f3dafb1028b1dd435886345f70f","baseline private path")
    exact(far[1][0],mesh[0,mesh[1,:,0,0]==-1],"baseline distant order")
    same(far[1].shape[1],192,"baseline far count")
    same(len(meta[1]),52,"baseline solids")
    old_wall(old,site)
    wall=sh.union_all([polygon(k) for k in meta[1][:5]])
    close(site.path.intersection(wall).length,5.217,.001,"old 2893 penetration")
    close(site.walk.intersection(wall).area,14.577,.001,"old 2047 under wall")
    return {"oldBlockedM":round(site.path.intersection(wall).length,4),
            "oldUnderWallM2":round(site.walk.intersection(wall).area,4)}

def extract(before,after,far0,far1,site,replay):
    same(before[0],after[0],"other world chunk, order, or directory changed")
    _,orig,ground,old=before
    _,meta,ground2,new=after
    same(ground2,ground,"world ground changed, preserve the old yard RGB override")
    same(orig[0],meta[0],"prop or parked vehicle")
    same(orig[2:],meta[2:],"signs or routes")
    change=len(meta[1])-len(orig[1])+5
    require(change>=1,"missing floor")
    same(meta[1][change:],orig[1][5:],"unrelated solid, wall or deck")
    same(far0[0],far1[0],"other distant geometry or house xz")
    exact(far0[1][:,:112],far1[1],"neighbor distant mirror")
    # The owner walk is the last private strip before the first public -28 face.
    # The preceding walk also uses -17. Resolve the join with actual world XZ.
    count=replay.shape[1]
    require(count>0,"wall 1014 absent")
    end=new.shape[1]-(32460-24843)-(count-(W1-W0))
    start1014=end+W0-24843
    exact(new[:,start1014:start1014+count],replay,"wall 1014 emitter mismatch")
    old_wall(before,site)
    idx=np.arange(max(0,end-2000),end)
    i=sh.contains_xy(site.walk.buffer(.0002),*xz(new[0,idx]).mean(axis=1).T)
    mask=(new[1,idx,0,0]==-17)&i
    require(mask[-1] and not mask.all(),"missing 2047 or geometry outside fixed slot")
    start=int(idx[np.flatnonzero(~mask)[-1]]+1)
    b=start-(24751-14690)
    require(b>9235 and end>start,"owner missing")
    for old_slice,new_slice,label in [
        (slice(0,9235),slice(0,9235),"pre-owner"),
        (slice(14690,24751),slice(b,start),"curb and neighboring walks"),
        (slice(24843,W0),slice(end,start1014),"public paths and neighbors"),
        (slice(W1,None),slice(start1014+count,None),"public paths and neighbors after 1014")]:
        exact(old[:,old_slice],new[:,new_slice],label)
    return meta[1][:change],new[:,9235:b],new[:,start:end]

def ridge(root):
    b=(root/R/"RidgeRoof.bytes").read_bytes()
    same(struct.unpack_from("<iiiI",b,0),(0,3,-10,len(b)-16),"RidgeRoof layout")
    return tile(b[16:])

def projected_heights(root):
    sv=np.memmap(root/S/"survey.bin",dtype="<i2",mode="r",shape=(3900,5500))
    raw=(root/S/"grading.bin").read_bytes()
    # Grade patch keys depend on survey origin and do not match the world cell.
    grades={struct.unpack_from("<I",raw,at)[0]:at+4 for at in range(0,len(raw),4612)}
    @lru_cache(None)
    def vertex(i,j):
        u=i//2;v=j//2
        a=float(sv[v,u])+float(sv[v,u+i%2]);b=float(sv[v+1,u])+float(sv[v+1,u+i%2])
        base=((a+b) if j%2 else a*2)*.0125-95
        k=i//48+(j//48)*256
        return base+(struct.unpack_from("<h",raw,grades[k]+2*(i%48+48*(j%48)))[0]*.001 if k in grades else 0)
    def sample(x,z):
        u=(x+10800)/3;v=(z+9300)/3
        i=int(u);j=int(v);u-=i;v-=j
        a=vertex(i+1,j);b=vertex(i,j+1)
        return vertex(i,j)*(1-u-v)+a*u+b*v if u+v<=1 else vertex(i+1,j+1)*(u+v-1)+a*(1-v)+b*(1-u)
    return sample

def area2(x):
    ab=x[:,1,:]-x[:,0,:];ac=x[:,2,:]-x[:,0,:]
    return ab[:,1]*ac[:,0]-ab[:,0]*ac[:,1]

def projected_surface(points,target,label,tol):
    p=xz(points)
    require(len(p) and np.all(area2(p)>0),label+" upside down or degenerate")
    g=tri_union(p)
    footprint(g,target,tol,label)
    close(area2(p).sum()/2,g.area,.001,label+" duplicated triangles")
    return g

def roof_check(site,near,far):
    roof=near[0,near[1,:,0,0]==-10]
    projected_surface(roof,site.env,"upper 4623 roof",.012)
    # Every -10 vertex has to survive the distance switch with its exact XYZ.
    require(len(far[0])>=len(roof),"missing far structure")
    remote=far[0,far[1,:,0,0]==-10]
    exact(remote if len(remote) else far[0,:len(roof)],roof,"roof lost, moved or flattened across LOD")
    uv=site.local(xz(roof))
    y=roof[:,:,1].astype(float)-site.base
    # No dependence on the generator's mesh indices or reported number of roofs.
    areas=area2(uv)/2
    fits={}
    for key,obs in site.packet["elevations"]["fitWindows"].items():
        axis=int(obs["slopeAxis"]=="v")
        err=np.abs(y-obs["slope"]*uv[:,:,axis]-obs["intercept"])
        fits[key]=round(float(areas[np.max(err,axis=1)<.025].sum()),3)
        require(fits[key]>.75,"missing measured roof "+key)
    for key,obs in site.packet["elevations"]["ridges"].items():
        axis=int(obs["axis"]=="v")
        sel=np.logical_and(abs(y-obs["peak"])<.025,abs(uv[:,:,axis]-obs["station"])<.025)
        require(sel.any() and np.ptp(uv[:,:,1-axis][sel])>4,"incomplete ridge "+key)
    return fits

def shell_probes(site,positions,label):
    # Intersect horizontal sections at three heights with the exterior wall.
    # Reversed triangles, gaps hidden by trims, and mass-only LOD boxes fail.
    ring=np.array(sh.orient_polygons(site.floor,exterior_cw=True).exterior.coords)
    tri=positions.astype(float)
    normals=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    length=np.linalg.norm(normals,axis=1)
    require(np.all(length>1e-9),f"{label} degenerate triangle")
    count=0
    for h in (1.043,1.917,2.684):
        sel=np.logical_and(tri[:,:,1].min(axis=1)<=site.base+h,tri[:,:,1].max(axis=1)>site.base+h)
        n=normals[sel][:,::2]/length[sel,None]
        t=tri[sel]
        nxt=np.roll(t,-1,axis=1)
        hit=(t[:,:,1]<=site.base+h)!=(nxt[:,:,1]<=site.base+h)
        p,q=t[hit],nxt[hit]
        cuts=xz(p)+(xz(q)-xz(p))*((site.base+h-p[:,1])/(q[:,1]-p[:,1]))[:,None]
        cuts=cuts.reshape(-1,2,2)
        for a,b in zip(ring,ring[1:]):
            distance=np.linalg.norm(b-a)
            if distance<.1:continue
            v=(b-a)/distance
            normal=np.array([-v[1],v[0]])
            spans=(cuts-a)@v
            for where in (.241,.537,.827):
                inside=np.logical_and(spans.max(axis=1)>=where*distance,spans.min(axis=1)<=where*distance)
                idx=np.where(inside & (n@normal>.98))[0]
                dx=spans[idx,1]-spans[idx,0]
                ratio=(where*distance-spans[idx,0])/dx
                points=cuts[idx,0]+(cuts[idx,1]-cuts[idx,0])*ratio[:,None]
                require(np.any(abs((points-a)@normal)<.017),f"{label} wall missing at UV {site.local(a+(b-a)*where).round(3)} height {h}")
                count+=1
    return count

def rear_checks(site,rows,rail,grade):
    require(len(rail)==9 and len(rows)==59,"rear cap or guard count")
    # Validate the actual level split, tread direction and the transitions down
    # to grade. The town supplied planimetric rings, not measured tread heights.
    z=rows[:,:,1].astype(float)-site.base
    centers=xz(rows).mean(axis=1)
    require(np.max(np.ptp(z,axis=1))<.0001,"sloped tread")
    u=site.local(centers)[:,0]
    groups=[site.p["retain"]["rearDeck6032"],*site.p["retain"]["rearStairs"]]
    for i,region in enumerate(groups):
        g=order(region)
        mask=sh.contains_xy(g,*centers.T)
        projected_surface(rows[mask],g,"rear footprint "+str(i),.001)
        y=z[mask,0]
        if i==0:
            close(y,np.where(u[mask]<7.98,.83,.70),.0001,"6032 level split")
            continue
        count,peak,toe,v=(12,.70,12.3983562,-11.0823068) if i==1 else (11,.83,1.6486543,-11.092285)
        entry=grade(*site.world([toe,v]))-site.base
        rise=(peak-entry)/(count+1)
        require(.15<rise<.19,"rear rise out of range")
        values=np.unique(y)
        close(values,entry+rise*np.arange(1,count+1),.0002,"rear tread elevations")
        direction=-1 if i==1 else 1
        require(np.all(np.diff(y[np.argsort(u[mask]*direction)])>=0),"rear tread orientation")
    line=sh.LineString(site.world([[1.32,-11.087],[12.75,-11.087]]))
    for x,z,w,d,a,poly in rail:
        require(not poly and abs(d-.098)<.0001,"guard profile")
        require(not polygon([x,z,w+.48,d+.48,a,poly]).intersects(line),"guard blocks stair center")
    return {"guardCount":len(rail),"surfaces":25,"treads":[12,11]}

def check_site(root,old,site,solids,near,far,walk,*,packed=False):
    for buf in (near,far,walk):
        require(np.isfinite(buf).all() and buf.shape[1]>0,"empty or non-finite geometry")
    require(len(solids)>=1 and len(solids[0][5])==60,"expected one 30-point floor collision")
    row=solids[0]
    close(row[:2],[486.00638383,-1344.317180835],.0005,"radius-aware anchor")
    close(row[4],site.yaw,.000001,"box angle")
    wall=polygon(row)
    rail=[polygon(q) for q in solids[1:]]
    radius=site.check_floor(wall,[polygon(x) for x in old[1][1][5:]]+rail)
    for b in rail:
        require(site.rear.buffer(.18).covers(b),"new solid outside rear perimeter")
    if packed:
        require(len(rail)>=2,"missing rail contacts")
        for slot in (-10,-8,-30):
            local=near[:,near[1,:,0,0]==slot]
            remote=far[:,far[1,:,0,0]==slot]
            require(local.shape[1]>0,f"absent material {slot}")
            exact(local,remote,f"distant vertex or UV drift or omitted feature {slot}")
    oldD=old[3][:,12925:13098]
    newD=near[:,near[1,:,0,0]==-2]
    exact(newD[:,:173],oldD,"989 original asphalt or UV drift")
    require(np.all(walk[1,:,:,0]==-17),"2047 slot")
    footprint(tri_union(xz(newD[0,173:])),site.wedge,.006,"new asphalt outside authorized wedge")
    D=projected_surface(newD[0],site.drive,"989",.01)
    W=projected_surface(walk[0],site.walk,"2047",.009)
    require(D.intersection(W).area<.061,"driveway laps walk")
    require(site.path.difference(W.buffer(.0002)).length<.001,"2893 discontinuity")
    require(site.sill.difference(D.buffer(.0002)).length<.001,"989 sill gap")
    grade=projected_heights(root)
    for m,raiseBy in [(walk,.036),(newD,.026)]:
        samples=m[0].reshape(-1,3).astype(float)
        errs=[abs(y-grade(x,z)-raiseBy) for x,y,z in samples]
        require(max(errs)<.0001,"ground gap %.6f m at %.3f slot"%(max(errs),raiseBy))
    first=site.base+.55-grade(*site.p["candidateLowStepToe"]["xz"])-.036
    require(.02<first<.19,f"entry step rise {first:.3f}")
    treads=near[0,near[1,:,0,0]==-30]
    rear=site.local(xz(treads).mean(axis=1))[:,1]<0
    rear_report=None
    if packed or rear.any():
        caps=projected_surface(treads[rear],site.rear,"6032 + 7761 + 7764",.012)
        require(caps.intersection(wall).area<.01,"deck enters lower floor")
        rear_report=rear_checks(site,treads[rear],solids[1:],grade)
    treads=treads[~rear]
    same(len(treads),6,"expected three front treads")
    for v0,v1,h in [(8.39,8.7001381,.55),(8.08,8.39,.683),(6.77,8.08,.815)]:
        shape=sh.Polygon(site.world([[1.1,v0],[4.4,v0],[4.4,v1],[1.1,v1]]))
        sel=np.max(abs(treads[:,:,1]-site.base-h),axis=1)<.0001
        projected_surface(treads[sel],shape,f"tread {v0}",.002)
        same(int(sel.sum()),2,"split landing or duplicate")
    for rows,label in [(near,"near"),(far,"distant")]:
        points=rows[0].reshape(-1,3)
        require(sh.contains_xy(site.limit,*xz(points).T).all(),label+" geometry leaves site")
        require(np.all((points[:,1]>site.base-3)&(points[:,1]<site.base+12.5)),label+" elevation")
    samples={name:shell_probes(site,mesh[0],name) for name,mesh in [("near",near),("far",far)]}
    roofs=roof_check(site,near,far)
    return {"newUnderWallM2":round(wall.intersection(site.walk).area,5),"newBlockedM":0,
            "centerClearanceM":radius,"stepRiseM":round(first,4),
            "surveyWalkM2":round(W.area,4),"asphaltM2":round(D.area,4),
            "addedM2":round(D.area-tri_union(xz(oldD[0])).area,4),
            "nearFaces":near.shape[1],"farFaces":far.shape[1],"walkFaces":walk.shape[1],
            "wallProbes":samples,"fittedRoofAreas":roofs,"rear":rear_report}

def garden_suffix(module,near):
    import subprocess
    replay=tile(subprocess.check_output(["node",str(HERE/"emit63.mjs"),"--garden",str(module)]))
    same(sha(replay.tobytes()),"c804226d459cdaff5f2658fa2647f582248a4183f9270cee37abfdaf71ab2562","review 6798,6321,6797 crowns")
    exact(near[:,-6414:],replay,"missing, moved or duplicated tree crowns")
    for points,(x,z,r) in zip(np.split(xz(replay[0]),3),[(467.77893,-1351.59254,1.36),(464.23125,-1345.82293,1.74),(474.3456,-1329.54076,1.87)]):
        require(np.max(np.linalg.norm(points-[x,z],axis=2))<r,"TREE centroid mismatch")
    return near[:,:-6414]

def probe(module):
    import subprocess
    b=subprocess.check_output(["node",str(HERE/"emit63.mjs"),str(module)])
    header,body=b.split(b"\n",1)
    h=json.loads(header);at=0;inputs=[h["solids"]]
    for n in h["sizes"]:
        inputs.append(tile(body[at:at+n]));at+=n
    same(at,len(body),"emitter body")
    return inputs

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--before",type=Path,default=Path(".source-versions/hearth-release-01"))
    a.add_argument("--proposal",type=Path,default=HERE if (HERE/"plan.json").exists() else Path("scripts/field/ridge"))
    a.add_argument("--details",type=Path,help="Staged wall and border sources. Defaults to the proposal.")
    g=a.add_mutually_exclusive_group(required=True)
    g.add_argument("--dry",action="store_true")
    g.add_argument("--after",type=Path)
    g.add_argument("--partial",type=Path,help="Require six changed data files. No full-build acceptance.")
    g.add_argument("--baseline",action="store_true")
    args=a.parse_args()
    old=args.before;new=args.after or args.partial
    details=args.details or args.proposal
    if new:
        for p in FILES|{R/"RidgeRoof.bytes"}:require((new/p).is_file(),f"missing {new/p}")
    for name,digest in read(HERE/"hearth-pins.json").items():
        p=Path(name)
        require(filehash(old/p)==digest,f"unapproved baseline {name}")
        if new and p not in FILES|{HOME,LOTS} and (args.after or (new/p).is_file()):
            require(filehash(new/p)==digest,f"unrelated file changed: {name}")
    site=Site(survey(args.proposal/"setback.json"),read(old/LOTS)["63"])
    proposal=read(args.proposal/"plan.json")
    catalog(old,new or old,site,proposal,bool(args.after))
    before=world(old);far=distant(old);p0=pages(old)
    summary=check_neighborhood(before,far,site)
    if new:
        masonry=detail_mesh(details,"wall")
        border=detail_mesh(details,"border")
        summary["wall1014"]=wall_checks(masonry,site,old)
        solids,near,walk=extract(before,world(new),far,distant(new),site,masonry)
        near=garden_suffix(args.proposal/"garden.mjs",near)
        summary["crownFaces"]=6414
        check_border(near,border,site)
        summary["borderFaces"]=border.shape[1]
        inputs=solids,near,ridge(new),walk
        p1=pages(new)
        same(p0[0],p1[0],"other cells' walk or curb masks changed")
        summary["protectedNewSamples"]=check_mask(site,p0[1],p1[1])
        if args.after:
            text="".join((new/ASSETS/"Amherst/WorldData.cs").read_text().split())
            require("boolridge=cell.x==3&&cell.y==-10&&outline.Length==30&&" in text and "junction||ridge," in text,"radius-aware ring disabled")
        mode="partial packed" if args.partial else "full packed"
    elif args.dry:
        inputs=probe(args.proposal/"house.mjs")
        mode="one property dry run"
    else:
        inputs=None;mode="pinned baseline and plan"
    if inputs:
        summary.update(check_site(old,before,site,*inputs,packed=bool(new)))
        if "crownFaces" in summary:summary["nearFaces"]+=summary["crownFaces"]
    print(json.dumps({"mode":mode,"record":SITE,**summary},indent=2))
if __name__=="__main__":main()
