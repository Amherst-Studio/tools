"""Validate both directions on site 63 and encode one 511-frame inbound walk.
Run from project root with output/FILM --verify output/WALK. Use --trace-only
for control checks without a movie or --check-only to verify an existing MP4.
"""
import csv
import importlib.util
import math
import sys

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("crossing", "scripts/field/crossing/encode.py")
clip = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clip)
require = clip.require
N = 511
FIELDS = ("frame,key,east,south,u,v,grade,walk,porch,floor,advance,stepY,eyeEast,eyeSouth,eyeY,"
          "arm,first,heelToeL,heelToeR,foot,head,heading,yaw,shot").split(",")
SHOTS = dict(zip([0,80,124,175,294,352,391,464,487,500,510,557,580,634,728,736,855,1067],
                 "drive garage join path bay corner porch entry stairs landing door out down return bend wing lane car".split()))
LEGS = [("W",112),("WQ",16),("W",49),("WQ",7),("W",144),("WE",16),("W",23),("WQ",16),("W",62),("Q",24),("W",41)]
KEYS = ["None"]+[k for k,n in LEGS for _ in range(n)]+["E"]*47
KEYS += [k.translate(str.maketrans("QE","EQ")) for k,n in reversed(LEGS) for _ in range(n)]


def read(path):
    with path.open(newline="") as source:
        rows = csv.DictReader(source)
        require(rows.fieldnames == FIELDS, "Unexpected columns")
        rows = list(rows)
    require(len(rows) == len(KEYS) == 1068, "Incomplete route")
    for i,r in enumerate(rows):
        require((r["frame"],r["key"],r["shot"]) == (str(i),KEYS[i],SHOTS.get(i,"")), f"Step {i}")
        for key in FIELDS[2:-1]:
            r[key] = float(r[key])
            require(math.isfinite(r[key]), f"Nonfinite {key} {i}")
    return rows


def trace(folder, reference):
    log = (folder/"run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in log and "AMHERST failed" not in log and
            "Ridge walk passed samples=1068 shots=18 " in log, "Native QA did not finish")
    path = folder/"ridge-walk.csv"
    rows = read(path)
    if reference:
        if reference.is_dir():
            reference /= path.name
        require(not path.samefile(reference), "Specify a different control")
        old = read(reference)
        for i,r in enumerate(rows):
            for key in FIELDS[2:-1]:
                require(abs(r[key]-old[i][key]) < .0001, f"Control mismatch {key} {i}")
    base = 1.3042073
    c,s = math.cos(base),math.sin(base)
    cuts,soles,arms = [],[],[]
    caps = [[0]*3 for _ in range(2)]
    travel = 0
    for i,r in enumerate(rows):
        prev = rows[max(0,i-1)]
        key,h = r["key"],r["heading"]
        dx,dz = r["east"]-prev["east"],r["south"]-prev["south"]
        step = 1.63/30 if "W" in key else 0
        turn = (("E" in key)-("Q" in key))*2/30
        u,v = r["u"],r["v"]
        require(abs(h-prev["heading"]-turn)<.00001 and math.hypot(dx-math.sin(h)*step,dz+math.cos(h)*step)<.00009 and
                abs(r["advance"]-math.hypot(dx,dz))<.00001, f"Input response {i}")
        travel += math.hypot(dx,dz)
        require(math.hypot(485.9+c*u-s*v-r["east"],-1345.3+s*u+c*v-r["south"])<.00008, f"Position {i}")
        y = r["floor"]
        require(abs(y-r["grade"]-max(r["walk"],r["porch"]))<.00003 and
                abs(y-prev["floor"]-r["stepY"])<.00003 and abs(r["stepY"])<.08, f"Travel surface {i}")
        require(abs(r["porch"])<.00001, f"Other home {i}")
        if u < -13.36:
            require(abs(r["walk"]-.026)<.002, f"Driveway 989 {i}")
        elif u < -13.22:
            require(min(abs(r["walk"]-.026),abs(r["walk"]-.036))<.002, f"Drive join {i}")
        elif u<1.10 or v>8.77:
            require(abs(r["walk"]-.036)<.002, f"PWALK 2047 {i}")
        else:
            require(v>=7.22 and abs(u-2.727)<.06, f"Clear center {i}")
            low = r["grade"] + .036
            for j,(nose,center,high) in enumerate([(8.7001381,8.545,-16.19),(8.39,8.235,-16.057),(8.08,7.60,-15.925)]):
                # Independently reconstruct each nosing while preserving cap centers.
                low += (high-low)*max(0,min(1,.5+(nose-v)/.135))
                if abs(v-center)<.055:
                    require(abs(y-high)<.002, f"Stair {j} at {i}")
                    caps[int(i>=N)][j] += 1
            require(abs(y-low)<.002, f"Contact {i}")
        if r["first"] != prev["first"]:
            cuts.append(i)
        eye = math.hypot(r["eyeEast"]-r["east"],r["eyeSouth"]-r["south"])
        require(abs(r["arm"]-eye)<.00003 and r["first"] == int(r["walk"]>.23), f"Camera {i}")
        if r["first"]:
            require(eye<.001 and abs(r["eyeY"]-y-1.648)<.017, f"Eye height {i}")
        else:
            arms.append(eye)
            support = min(r["heelToeL"],r["heelToeR"])
            soles.append(support)
            require(-.025<support<.10 and .95<eye<3.122 and r["foot"]>.005 and .3<r["head"]<.995, f"Visible traveler {i}")
    require(cuts==[490,577] and all(map(all,caps)), "Missing stair contacts or unexpected cuts")
    require(abs(travel-52.815)<.045, "Distance")
    contraction=max(a["arm"]-b["arm"] for a,b in zip(rows,rows[1:]) if not a["first"] and not b["first"])
    require(contraction<.31, f"Camera contraction {contraction}")
    for i,u,v in [(0,-13.56,-1.06),(510,2.727,7.303),(557,2.727,7.303),(1067,-13.601,-.980)]:
        require(math.hypot(rows[i]["u"]-u,rows[i]["v"]-v)<.045, f"Anchor {i}")
    require(all((folder/f"ridge-{name}.png").is_file() for name in SHOTS.values()), "Missing still")
    return dict(samples=len(rows),travel=travel,caps=caps,peakStep=max(abs(r["stepY"]) for r in rows),
                autoCuts=cuts,maxContraction=contraction,minArm=min(arms),soles=[min(soles),max(soles)],
                compared=str(reference) if reference else None)


if __name__ == "__main__":
    clip.main(trace,N,__doc__,movie_key="inboundMovie")
