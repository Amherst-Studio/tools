"""Verify all 990 public-sidewalk frames. From project root use
python3 -B scripts/field/stroll/encode.py output/stroll-fix-film --verify output/stroll-fix-walk
Use --trace-only for a walk without JPEGs and --check-only to inspect an existing walk.mp4.
"""
import sys, csv, math, importlib.util
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location("crossing","scripts/field/crossing/encode.py")
clip=importlib.util.module_from_spec(spec)
spec.loader.exec_module(clip)
require=clip.require
# Town of Amherst, UMass Amherst, Infotech Enterprises Ltd., CC BY 4.0
# TOA09 SWALK_CL 5929 / 5553 / 4154 / 6841 / 5927. Projected, clipped and ordered west to east.
# https://www.arcgis.com/home/item.html?id=8ac63f8b93674729b2c7c0a3bb53ac39
line=[[657.38473, -1039.61759], [658.8563, -1038.66169], [660.36596, -1037.76725], [661.91109, -1036.93583], [663.47186, -1036.17732], [665.31366, -1035.48393], [667.20025, -1034.85198], [669.10972, -1034.28961], [671.03937, -1033.7976], [672.98639, -1033.3767], [675.0149, -1033.02567], [676.22943, -1032.87968], [677.44973, -1032.80346], [678.67181, -1032.79738], [679.89146, -1032.86128], [681.69888, -1032.8088], [683.507, -1032.83324], [685.3127, -1032.93466], [687.1126, -1033.11293], [688.90359, -1033.36761], [690.68217, -1033.69835], [692.44537, -1034.10453], [694.09307, -1034.75278], [695.73382, -1035.40506], [696.76601, -1035.81621], [697.36393, -1036.0599], [698.43826, -1036.54547], [699.9981, -1037.33191], [701.5216, -1038.18033]]
N=990
shots=dict(zip([0,55,78,94,167,334,370,398,436,451,532,641,763,810,850,899,913,989],
               "start west home home-eye curve approach near-lip hoop-left hoop hoop-eye far-lip verge neighbor-lip neighbor-drive neighbor-edge neighbor neighbor-eye finish".split()))
fields="frame,key,east,south,grade,lift,floor,advance,stepY,eyeEast,eyeSouth,eyeY,arm,first,heelToeL,heelToeR,shoe,head,heading,yaw,shot".split(",")
keys=["None"]+["W"]*(N-1)
for i in [54,147,189,252,319,372,398,496,639,672,719,752,770,840,971]:
    keys[i]="WQ"
for i,n in [(56,15),(409,20),(869,23)]:
    center=["None"]*31
    for j in [9,30]:center[j]="C"
    for j in [10,16,22]:center[j]="E"
    for j in [25,27,29]:center[j]="Q"
    keys[i:i+2*n+31]=["E"]*n+center+["Q"]*n

def segment(x,z,a,b):
    u,v=b[0]-a[0],b[1]-a[1]
    s=max(0,min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)))
    return math.hypot(x-a[0]-s*u,z-a[1]-s*v)

def trace(folder,reference):
    log=(folder/"run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in log and "AMHERST failed" not in log and
            "Stroll walk passed samples=990 shots=18 " in log,"Incomplete native run")
    path=folder/"stroll-walk.csv"
    if reference:
        if reference.is_dir(): reference/=path.name
        require(not path.samefile(reference) and path.read_bytes()==reference.read_bytes(),"Supply a separate matching movement control")
    with path.open(newline="") as source:
        rows=csv.DictReader(source)
        require(rows.fieldnames==fields,"CSV header")
        rows=list(rows)
    require(len(rows)==N,"Frame count")
    cuts=[];aprons=[];visible=[];positions=[];travel=0
    for i,r in enumerate(rows):
        require([r[k]for k in ("frame","key","shot")]==[str(i),keys[i],shots.get(i,"")],f"Control {i}")
        for k in fields[2:-1]:
            r[k]=float(r[k]);require(math.isfinite(r[k]),f"Finite {k} {i}")
        p=rows[max(0,i-1)]
        x,z,h,key=r["east"],r["south"],r["heading"],keys[i]
        dist=1.63/30 if "W" in key else 0
        dx,dz=x-p["east"],z-p["south"]
        turn=(("E" in key)-("Q" in key))*2/30
        require(abs(h-p["heading"]-turn)<.00001 and math.hypot(dx-dist*math.sin(h),dz+dist*math.cos(h))<.00009 and
                abs(math.hypot(dx,dz)-r["advance"])<.00001,f"Input step {i}")
        travel+=math.hypot(dx,dz)
        delta=min(segment(x,z,a,b)for a,b in zip(line,line[1:]))
        require(delta<.15,f"Sidewalk station {i}: {delta}")
        positions.append(delta)
        apron=371<=i<532 or 764<=i<850
        if apron:aprons.append(i)
        y=r["floor"]
        require(abs(y-r["grade"]-r["lift"])<.00003 and abs(r["lift"]-(.026 if apron else .031))<.0015 and
                abs(y-p["floor"]-r["stepY"])<.00003 and abs(r["stepY"])<.015,f"Surface {i}")
        if key=="C":cuts.append(i)
        eye=math.hypot(r["eyeEast"]-x,r["eyeSouth"]-z)
        require(r["first"]==len(cuts)%2 and abs(r["arm"]-eye)<.00003,f"Switch {i}")
        yaw=p["yaw"]+(h-p["yaw"])*(1-math.exp(-19/30))
        require(abs(yaw-r["yaw"])<.00001,f"Aim {i}")
        if r["first"]:
            require(eye<.001 and abs(r["eyeY"]-y-1.648)<.017,f"Eye {i}")
        else:
            require(.005<r["shoe"]<r["head"]<.995 and 1.5<eye<3.122 and -.025<min(r["heelToeL"],r["heelToeR"])<.1,f"Pose {i}")
            visible.append(r)
    for i,a,b in [(94,660.75,-1021.24),(451,677.373,-1022.267),(913,705.4,-1016.6)]:
        r=rows[i]
        target=math.atan2(a-r["east"],r["south"]-b)
        require(abs(math.remainder(target-r["yaw"],math.tau))<.15,f"Landmark {i}")
    require(cuts==[80,101,438,459,901,922] and abs(travel-42.377)<.03 and len(aprons)==247,"Route")
    require(all((folder/f"stroll-{name}.png").is_file() for name in shots.values()),"Missing still")
    return dict(samples=N,travel=travel,cuts=cuts,drivewayFrames=len(aprons),maxOffset=max(positions),peakStep=max(abs(r["stepY"])for r in rows),
                minArm=min(r["arm"]for r in visible),minShoe=min(r["shoe"]for r in visible),compared=str(reference)if reference else None)
if __name__=="__main__":
    clip.main(trace,N,__doc__,movie_key="strollMovie")
