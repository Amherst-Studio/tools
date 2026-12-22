"""Read a -strongDrive capture and independent native geometry. No file writes.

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
assert "Metal 1920x1080 offscreen=True" in log and "AMHERST Strong drive passed" in log
assert not re.search(r"AMHERST failed|Exception:|Shader error:", log)
rules = readjson(res/"RoadRules.json")
_, _, pos, size = next(row for row in rules["index"] if row[:2] == [0,1])
raw = readchunk(world/"paint.bin", pos, size)
if app:
    assert raw == readchunk(source/streaming/"paint.bin", pos, size), "Different road paint in package"
key, tris = triples(raw, (0,1))
surface = sh.polygons(tris)
area = sh.area(surface)
a, b = np.array(readjson(Path("scripts/field/strong/evidence.json"))["ortho"]["stop"])
u = (b-a)/np.linalg.norm(b-a)
v = np.array([-u[1],u[0]])
ix = (key==0) & (area>0) & (np.abs((tris-a)@v).max(axis=1)<.155) & (
    ((tris-a)@u).min(axis=1)>-.003) & (((tris-b)@u).max(axis=1)<.003)
stripe = sh.union_all(surface[ix])
assert abs(stripe.area-.3048*np.linalg.norm(b-a)) < .008, "Missing stop stripe"
assert abs(np.dot(sh.get_coordinates(stripe)-a,v).max()-.1524) < .002
center = tris.mean(axis=1)
def panel(color,x0,x1,z0,z1):
    x,z = center.T
    mask=(key==color)&(area>0)&~ix&(x>x0)&(x<x1)&(z>z0)&(z<z1)
    assert mask.any()
    return sh.union_all(surface[mask])
yellow = panel(1,51,86,175,200)
white = panel(0,58,86,175,201)
assert len(sh.get_parts(yellow))==2 and len(sh.get_parts(white))==2
approach = panel(1,44,52,205,242)
apron = panel(0,50,56,206.8,242)
assert yellow.bounds[0]>52.8 and white.bounds[0]>57.8
tileoffset,n,_ = readjson(world/"index.bin")["0,1"]
_,rgba,_ = unpack(readchunk(world/"world.bin",tileoffset,n))
grade = Heights(assets)
grade.x0,grade.z0 = 33,171
grade.cache=np.array([[grade.vertex(x+3600,z+3100) for x in range(11,32)] for z in range(57,85)])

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

def qa(model):
    tag = "strong-"+model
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
    entering=d["street"]==809
    exit=d["street"]==477
    arm=~departing
    assert (entering|exit).all() and entering[arm].all() and exit[-1] and np.diff(exit.astype(int)).min()>=0
    assert held.sum()>=51 and abs(speed[held]).max()<.07 and np.ptp(d["s_m"][held])<.035
    assert np.all(d["space"][held]==1) and np.all(np.diff(departing.astype(int))>=0)
    assert (d["gas"][arm]<0).any() and (d["gas"][departing]>0).any()
    assert np.isinf(d["limit_mps"][held][-1]) and (d["limit_mps"][arm]<3).any()
    assert d["merge_open"][np.argmax(departing)]==1 and d["traffic_m"].min()>2.7
    assert moving.sum()>210 and speed.max()>6 and np.abs(d["steer_deg"]).max()>9
    assert d["track_error_m"].max()<1 and d["s_m"][-1]>26 and np.all(abs(speed[-12:])<.15)
    assert d["contacts"].min()==4 and d["loose"].max()==0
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
    margin=((project(r,bounds,p)-a)@v).min(axis=1)-.1524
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
    ixz=np.floor((p[:,None,:]+m[:,:,[0,2]]*[1,-1]-[0,144])*2).astype(int)
    assert ixz.min()>=0 and ixz.max()<288
    red,green,blue,alpha=rgba[ixz[:,:,1],ixz[:,:,0]].transpose(2,0,1)
    dirt=(alpha!=2)&((green>blue*1.35)|(red>blue*1.46))
    assert not dirt.any(), ("wheel mount came off road",model,np.argwhere(dirt)[:3])
    distances={}
    for name,paint,mask in [("stop",stripe,arm),("doubleYellow",yellow,departing),("whiteEdge",white,departing),
                            ("entryYellow",approach,arm),("entryEdge",apron,arm)]:
        distances[name]={
            "collider":smallest(sh.distance(collision,paint),mask),
            "fixedMeshHull":smallest(sh.distance(exterior,paint),mask),
            "estimatedTireCenters":smallest(sh.distance(tire,paint).min(axis=1),mask)}
    assert margin[arm].min()>.05 and np.flatnonzero(margin<=0)[0]>np.flatnonzero(held)[-1]
    shotInfo={}
    for keyname in ("approach","sign","stop","turn","street"):
        name=tag+"-"+keyname
        with (args.capture/(name+".png")).open("rb") as f:
            assert struct.unpack(">II",f.read(24)[16:])==(1920,1080)
        frame=int(re.search(r"AMHERST Strong lens "+name+r" (\d+) ",log)[1])
        shotInfo[keyname]=frame
        if keyname=="stop": assert held[frame-1]
        if keyname in ("approach","sign"):
            vis,n=map(int,re.search(r"AMHERST Strong paint "+name+r" visible=(\d+)/(\d+)",log).groups())
            assert n>=29 and vis>=n*.72 and not departing[frame-1]
    return dict(sha256=sha(capture),frames=len(p),shots=shotInfo,stoppedFrames=int(held.sum()),
        trafficMinimumM=float(d["traffic_m"].min()),nominalMarginM=smallest(margin,arm),
        marginResidualM=round(float(residual),6),movingWheelContacts=int(4*moving.sum()),
        maxGradeErrorM=round(float(gradeDelta),6),maxTireStepM=round(float(step),6),
        clearances=distances)

out={m:qa(m)for m in ("coupe","gt")}
print(json.dumps(dict(paintSHA256=sha(raw),units="minimum gap in m, CSV frame number",vehicles=out),indent=2),flush=True)
failed=[(car,mark,obj,metrics)for car,result in out.items()for mark,checks in result["clearances"].items()
        for obj,metrics in checks.items()if metrics[0]<=.001]
assert not failed,("vehicle touches lane paint",failed)
