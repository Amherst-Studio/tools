"""Read a -junctionDrive capture and independent native geometry. No file writes.

From the matching project root run with the existing alignment environment.
Supply the matching application or the Unity/Assets root as argument 2.
An app keeps its rules, car meshes and scripts in the packed resource file.
Use the matching source copies for those, verify the app paint, and read its
actual streamed elevation, asphalt and markings. Recorded quaternions are
mandatory. Measurements refer to rendered updates, not physics substeps.
"""
from pathlib import Path
import argparse, io, itertools, json, math, re, struct, sys
import numpy as np
import shapely as sh

if not __debug__:
    raise RuntimeError("Assertions required")
cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument("capture", type=Path)
cli.add_argument("candidate", type=Path, nargs="?", default=Path("Unity/Assets"))
cli.add_argument("--source", type=Path, default=Path("Unity/Assets"))
args = cli.parse_args()
sys.path.insert(0, str(Path("scripts/park").resolve()))
from packed import readjson, readchunk, sha, triples, unpack
from grade import Heights

app = args.candidate.suffix == ".app"
assets = args.candidate/"Contents/Resources/Data" if app else args.candidate
source = args.source if app else assets
res = source/"Resources"
streaming = Path("StreamingAssets/Amherst")
world = assets/streaming
if app:
    # A failed package can still contain perfectly valid streamed tiles.
    archive=assets/"data.unity3d"
    with archive.open("rb") as fp:
        header=fp.read(256)
    assert header[:8]==b"UnityFS\0", "Game data archive has no UnityFS header"
    at=12
    for _ in range(2):
        at=header.index(b"\0",at)+1
    size=struct.unpack_from(">Q",header,at)[0]
    assert archive.stat().st_size==size, "Truncated game archive"
log = (args.capture/"game.log").read_text()
assert "Metal 1920x1080 offscreen=True" in log and "AMHERST Junction drive passed" in log
assert not re.search(r"AMHERST failed|Exception:|Shader error:", log)
rules = readjson(res/"RoadRules.json")
assert "AMHERST Junction through 2851 free 289+289" in log
cells = [(3,10),(3,11)]
pages=[]
for x,z in cells:
    _,_,pos,size=next(row for row in rules["index"] if row[:2]==[x,z])
    chunk=readchunk(world/"paint.bin",pos,size)
    if app:
        assert chunk==readchunk(source/streaming/"paint.bin",pos,size),"Different road paint in package"
    pages.append(chunk)
if app:
    assert (world/"routes.bin").read_bytes()==(source/streaming/"routes.bin").read_bytes()
key,tris=map(np.concatenate,zip(*(triples(buf,cell) for buf,cell in zip(pages,cells))))
raw=b"".join(pages)
routes=readjson(world/"routes.bin")["roads"]
north,south,main=(np.array(routes[i][2]).reshape(-1,2) for i in (473,963,2851))
center=north[0]
assert np.linalg.norm(center-south[-1])<.005 and np.min(np.linalg.norm(main-center,axis=1))<.005
axisNS=np.vstack([north[:4][::-1],south[-2:-5:-1]])
widthNS=np.r_[rules["profile"][473][3][:4][::-1],rules["profile"][963][3][-2:-5:-1]]
assert np.allclose(widthNS,6.4008)
bars=[row for row in rules["bars"] if np.linalg.norm(row[:2]-center)<28]
assert len(bars)==2 and {b[9] for b in bars}=={6300399611,6300399612}
assert all(b[5]==1 and b[8] in (473,963) and not b[11] for b in bars)
surface=sh.polygons(tris)
area=sh.area(surface)
halfwidth=.2286
# Named by travel direction. Both segments go from smaller to larger east.
segments=dict(north=[[534.948931,1590.852324],[537.262295,1591.027676]],
              south=[[534.655533,1569.670223],[536.970312,1569.825777]])
def stripe_geometry(direction):
    nb=direction=="north"
    a,b=np.array(segments[direction],dtype=float)
    u=(b-a)/np.linalg.norm(b-a)
    v=np.array([-u[1],u[0]])*(1 if nb else -1)
    ix=(key==0)&(area>0)&(np.abs((tris-a)@v).max(axis=1)<halfwidth+.003)&(
        ((tris-a)@u).min(axis=1)>-.003)&(((tris-b)@u).max(axis=1)<.003)
    stripe=sh.union_all(surface[ix])
    assert abs(stripe.area-2*halfwidth*np.linalg.norm(b-a))<.008,("Missing Whitney stripe",direction,stripe.area)
    assert abs(np.dot(sh.get_coordinates(stripe)-a,v).max()-halfwidth)<.003
    bar=next(b for b in bars if b[9]==(6300399612 if nb else 6300399611))
    assert bar[8]==(963 if nb else 473) and bar[3]*(-1 if nb else 1)>.97
    axis=axisNS[::-1] if nb else axisNS
    widths=(widthNS[::-1] if nb else widthNS)*.22
    delta=np.diff(axis,axis=0)
    tangent=np.vstack((delta[0],delta[:-1]+delta[1:],delta[-1]))
    tangent/=np.linalg.norm(tangent,axis=1)[:,None]
    path=axis+np.stack([-tangent[:,1],tangent[:,0]],axis=1)*widths[:,None]
    f=(path[1]-path[0])/np.linalg.norm(path[1]-path[0])
    origin=path[0]+f*((a-path[0])@v)/(f@v)
    assert .35<(origin-a)@u<np.linalg.norm(b-a)-.35
    assert abs((origin-bar[:2])@bar[2:4])<.10
    post=bar[:2]+np.array(bar[2:4])*bar[10]+np.array([-bar[3],bar[2]])*bar[12]
    return stripe,a,v,bar,path,f,origin,post
geometry={direction:stripe_geometry(direction) for direction in segments}
# There is no surveyed longitudinal paint on this section of South
# Whitney. Detect the former generated double yellow and outer white
# strips. Transverse stops/crossings have different orientation.
ds=south[-4]-south[-3]
ds=ds/np.linalg.norm(ds)
ts=(tris-south[-3])@ds
ls=(tris-south[-3])@np.array([-ds[1],ds[0]])
for color in (0,1):
    mask=(key==color)&(area>0)&(ts.min(1)>1.5)&(ts.max(1)<48)&(
        np.abs(ls).max(1)<3.25)&(np.ptp(ts,axis=1)>4*np.ptp(ls,axis=1))
    assert not mask.any(),("Unexpected longitudinal paint on South Whitney",color,area[mask].sum())
# Both lane boundaries are nominal geometry, not physical stripes.
# +90 degrees is right in the east/south coordinate system.
centerline=sh.LineString(axisNS)
# Actual terrain and wheel samples straddle 1584 m.
def tile(z):
    tileoffset,n,_=readjson(world/"index.bin")[f"3,{z}"]
    return unpack(readchunk(world/"world.bin",tileoffset,n))[1]
rgba=np.concatenate([tile(10),tile(11)],axis=0)
grade=Heights(assets)
grade.x0,grade.z0=504,1521
grade.cache=np.array([[grade.vertex(x+3600,z+3100) for x in range(168,190)] for z in range(507,549)])

def vertices(name, exclude=()):
    """Fixed exterior vertices only. Animated hubs and the steering wheel are separate."""
    blob = (res/(name+".bytes")).read_bytes()
    offset=4
    out=[]
    for _ in range(struct.unpack_from("<i",blob)[0]):
        idx,num,indices=struct.unpack_from("<iii",blob,offset)
        offset+=12
        if idx<100 and idx not in exclude:
            out.append(np.frombuffer(blob,"<f4",num*8,offset).reshape(-1,8)[:,:3])
        offset+=num*32+4*indices
    assert offset==len(blob)
    return np.concatenate(out).astype(float)

def rotate(q):
    """Chassis local right/up/forward into Unity east/up/north."""
    assert np.max(abs(np.linalg.norm(q,axis=1)-1))<2e-6
    x,y,z,w = q.T
    return np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),
                     2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),
                     2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],axis=1).reshape(-1,3,3)

def box(lo,hi):
    return np.array(list(itertools.product(*zip(lo,hi))))

def project(r,points,origin):
    return (origin[:,None,:]+np.einsum("nij,pj->npi",r[:,[0,2],:],points)*[1,-1])

def smallest(distance,mask):
    sel = np.flatnonzero(mask)
    i=sel[np.argmin(distance[sel])]
    return [round(float(distance[i]),5),int(i+1)]

def qa(model,direction):
    tag="junction-"+model+"-"+direction
    stripe,a,v,bar,path,f,origin,post=geometry[direction]
    opposite=geometry["south" if direction=="north" else "north"]
    coupe = model=="coupe"
    capture=(args.capture/(tag+".csv")).read_bytes()
    d=np.genfromtxt(io.BytesIO(capture),names=True,delimiter=",")
    assert set("heading_rad qx qy qz qw".split()).issubset(d.dtype.names), "Need pose-enabled capture, no inferred yaw"
    def cols(keys):
        return np.stack([d[k] for k in keys.split()],axis=1)
    assert np.array_equal(d["frame"],np.arange(1,len(d)+1))
    assert all(np.isfinite(d[k]).all() for k in d.dtype.names if k!="limit_mps")
    r=rotate(cols("qx qy qz qw"))
    assert abs(np.sin(d["heading_rad"]-np.arctan2(r[:,0,2],r[:,2,2]))).max()<2e-5
    assert np.cos(d["heading_rad"]-np.arctan2(r[:,0,2],r[:,2,2])).min()>.999
    p=cols("x south")
    speed=d["speed_mps"]
    moving=speed>1
    departing=d["depart"]==1
    held=(d["held_frames"]>0)&~departing
    arm=~departing
    road=d["street"]
    incoming,outgoing=(963,473) if direction=="north" else (473,963)
    turns=road[np.r_[True,np.diff(road)!=0]]
    assert np.array_equal(turns,[incoming,2851,outgoing]) and (road[arm]==incoming).all()
    offsets=(p-center)@f
    assert np.max(abs(offsets[road==2851]))<3.5 and np.max(offsets[road==incoming])<2.5
    assert np.min(offsets[road==outgoing])> -2.5
    assert (7<(center-origin)@f<18)
    assert np.array_equal(d["merge_open"],d["main_ahead_m"]>=68)
    assert d["main_ahead_m"][np.argmax(departing)]>=68
    yield_frames=np.count_nonzero(arm&(d["held_frames"]>51)&(d["merge_open"]==0))
    assert np.all(d["merge_open"][arm&(d["held_frames"]>51)]==0)
    s=(p-origin)@f
    length=(path-origin)@f
    guide=np.column_stack([np.interp(s,length,axis) for axis in path.T])
    near=np.linalg.norm(guide-p,axis=1)
    assert np.max(abs(d["s_m"]-s))<.002 and np.max(abs(d["track_error_m"]-near))<.002
    assert np.diff(s).min()>-.01 and np.diff(s).max()<.45 and near.max()<.28
    assert s[0]<-26 and s[-1]>34 and s[-1]-s[0]>60
    assert held.sum()>=51 and abs(speed[held]).max()<.07 and np.ptp(s[held])<.035
    assert np.all(d["space"][held]==1) and np.all(np.diff(departing.astype(int))>=0)
    assert np.all(d["held_frames"][held]==np.arange(1,held.sum()+1))
    assert (d["gas"][arm]<0).any() and (d["gas"][departing]>0).any()
    assert d["merge_open"][np.argmax(departing)]==1 and d["traffic_m"].min()>2.7
    assert moving.sum()>210 and speed.max()>6 and np.all(abs(speed[-12:])<.15)
    assert d["contacts"].min()==4 and d["loose"].max()==0
    # Exactly one served stop. Reconstruct the approach cap from the
    # independently read trigger, and reject an incorrect second cap.
    ahead=(bar[:2]-p)@bar[2:4]
    limit=d["limit_mps"]
    free=np.isposinf(limit)
    release=np.argmax(free)
    assert release>0 and held[release] and not free[:release].any() and free[release:].all()
    assert np.abs(np.sqrt(7.4*np.maximum(0,ahead[:release]-3.05))-limit[:release]).max()<.005
    seen=np.flatnonzero((speed<.4)&(ahead<4.2)&(ahead>.25)&arm)
    assert len(seen)>=44 and release==seen[43],("dwell",tag,release,seen[:45])
    assert np.min(speed[(s>2)&(s<30)])>1.5
    assert not np.any(d["space"][(s>2)&(s<30)])
    if coupe:
        body=vertices("Afterhours/Cars/Coupe")
        c=np.array([0,.64,.17]); half=np.array([1.93,.76,4.32])/2
        mounts=np.array([[.829,.361,1.324],[-.843,.358,1.325],[.824,.358,-1.326],[-.821,.358,-1.325]])
        badge=(.565,-2.102,math.radians(8.8))
    else:
        body=np.concatenate([vertices("Roadster",(3,6)),vertices("Afterhours/Cars/GTTrim")])
        c=np.array([0,.64,.075]);half=np.array([1.98,.74,4.09])/2
        mounts=np.array([[x,.3837,z]for z in (1.4857,-1.313)for x in (.975,-.975)])
        badge=(.313,-1.924,0)
    # Neighborhood.Plate adds one more child mesh after ImportMesh.
    y,z,angle=badge
    plate=[[x,y+h*math.cos(angle),z+h*math.sin(angle)]for x in (-.1755,.1755)for h in (-.054,.054)]
    body=np.unique(np.vstack([body,plate]),axis=0)
    # Validate the runtime's conservative all-mesh+collider margin. Then
    # measure fixed exterior and collision box separately, with pitch/roll.
    bounds=box(np.minimum(c-half,body.min(0)),np.maximum(c+half,body.max(0)))
    margin=((project(r,bounds,p)-a)@v).min(axis=1)-halfwidth
    residual=np.max(abs(margin-d["nose_margin_m"]))
    assert residual<.001, ("shell reconstruction",model,residual)
    corners=project(r,box(c-half,c+half),p)
    collision=sh.convex_hull(sh.linestrings(corners))
    # Project exact fixed mesh vertices. Convex hull conservatively fills
    # any concavity, without extending mirrors to both bumper corners.
    outlines=[]
    for j in range(len(p)):
        planar=body@r[j,[0,2],:].T
        planar[:,1]*=-1
        planar+=p[j]
        outlines.append(sh.convex_hull(sh.LineString(planar)))
    exterior=np.asarray(outlines)
    # The WheelCollider ray is down the local Y axis. Hit heights are
    # sampled by PhysX just before integration, so this pitch-aware XZ
    # reconstruction and its grade difference are secondary estimates.
    mounts[:,1]+=.155
    m=np.einsum("nij,pj->npi",r,mounts)
    h=cols("rf_y lf_y rr_y lr_y")
    length=(d["body_y"][:,None]+m[:,:,1]-h)/r[:,1,1,None]
    hit=p[:,None,:]+(m[:,:,[0,2]]-length[:,:,None]*r[:,None,[0,2],1])*[1,-1]
    tire=sh.points(hit)
    gradeDelta=np.max(abs(grade.height(hit[:,:,0],hit[:,:,1])-h))
    step=np.max(np.abs(np.diff(h,axis=0)))
    assert gradeDelta<.015 and step<.025
    ixz=np.floor((p[:,None,:]+m[:,:,[0,2]]*[1,-1]-[432,1440])*2).astype(int)
    assert ixz.min()>=0 and ixz[:,:,0].max()<288 and ixz[:,:,1].max()<576
    red,green,blue,alpha=rgba[ixz[:,:,1],ixz[:,:,0]].transpose(2,0,1)
    dirt=(alpha!=2)&((green>blue*1.35)|(red>blue*1.46))
    assert not dirt.any(), ("wheel mount came off road",model,np.argwhere(dirt)[:3])
    side=1 if direction=="south" else -1
    right_edge=sh.offset_curve(centerline,side*widthNS[0]*.5)
    own_lane=sh.buffer(centerline,side*widthNS[0]*.5,single_sided=True)
    for shell in (exterior,collision,tire):
        assert np.all(sh.contains(own_lane,shell)),("Lane excursion",tag,np.argwhere(~sh.contains(own_lane,shell))[:4])
    distances={}
    for name,paint,mask in [("stop",stripe,arm),("otherStop",opposite[0],departing),
                             ("nominalCenterline",centerline,arm|departing),("nominalRightEdge",right_edge,arm|departing),
                             ("approachPost",sh.Point(post),arm|departing),
                             ("exitPost",sh.Point(opposite[-1]),arm|departing)]:
        distances[name]={
            "collider":smallest(sh.distance(collision,paint),mask),
            "fixedMeshHull":smallest(sh.distance(exterior,paint),mask),
            "estimatedTireCenters":smallest(sh.distance(tire,paint).min(axis=1),mask)}
    assert margin[arm].min()>.08 and np.flatnonzero(margin<=0)[0]>np.flatnonzero(held)[-1]
    shotInfo={}
    for keyname in ("approach","sign","stop","cross","exit"):
        name=tag+"-"+keyname
        with (args.capture/(name+".png")).open("rb") as f:
            assert struct.unpack(">II",f.read(24)[16:])==(1920,1080)
        frame=int(re.search(r"AMHERST Junction lens "+name+r" (\d+) ",log)[1])
        shotInfo[keyname]=frame
        if keyname=="stop": assert held[frame-1]
        if keyname in ("approach","sign"):
            vis,n=map(int,re.search(r"AMHERST Junction paint "+name+r" visible=(\d+)/(\d+)",log).groups())
            assert n>=29 and vis>=n*.72 and not departing[frame-1]
    clip=args.capture/tag
    if clip.exists():
        assert sorted(frame.name for frame in clip.glob("*.jpg"))==[f"{k:04d}.jpg" for k in range(1,len(p)+1)]
        for frame in clip.glob("*.jpg"):
            with frame.open("rb") as jpg:
                header=jpg.read(1024)
                marker=header.index(b"\xff\xc0")
                assert struct.unpack_from(">HH",header,marker+5)==(1080,1920)
                jpg.seek(-2,2)
                assert jpg.read()==b"\xff\xd9"
    return dict(source=bar[9],streets=turns.astype(int).tolist(),yieldFrames=int(yield_frames),
        trackMaxM=float(near.max()),releaseFrame=int(release+1),film=clip.is_dir(),
        exitSpeedMinimumMps=round(float(speed[(s>2)&(s<30)].min()),3),sha256=sha(capture),frames=len(p),shots=shotInfo,stoppedFrames=int(held.sum()),
        trafficMinimumM=float(d["traffic_m"].min()),nominalMarginM=smallest(margin,arm),
        marginResidualM=round(float(residual),6),movingWheelContacts=int(4*moving.sum()),
        maxGradeErrorM=round(float(gradeDelta),6),maxTireStepM=round(float(step),6),
        clearances=distances)

out={m+"-"+d:qa(m,d) for m in ("coupe","gt") for d in ("north","south")}
print(json.dumps(dict(paintSHA256=sha(raw),units="minimum gap in m, CSV frame number",vehicles=out),indent=2),flush=True)
failed=[(car,mark,obj,metrics)for car,result in out.items()for mark,checks in result["clearances"].items()
        for obj,metrics in checks.items()if metrics[0]<=.001]
assert not failed,("vehicle touches lane paint",failed)
