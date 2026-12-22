"""Validate both directions on structure 4571 and encode one 462-frame inbound walk.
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
N = 462
FIELDS = ("frame,key,east,south,u,v,grade,walk,porch,floor,advance,stepY,eyeEast,eyeSouth,eyeY,"
          "arm,first,heelToeL,heelToeR,foot,shoe,head,heading,yaw,shot").split(",")
SHOTS = dict(zip([0,105,220,245,281,345,414,436,448,454,461,508,522,555,580,725,809,969],
                 "drive neighbor bend garage join walk turn entry step stairs door out down post return apron lane car".split()))
LEGS = [("W",230),("WQ",23),("W",161),("E",23),("W",24)]
KEYS = ["None"]+[k for k,n in LEGS for _ in range(n)]+["E"]*47
KEYS += [k.translate(str.maketrans("QE","EQ")) for k,n in reversed(LEGS) for _ in range(n)]


def read(path):
    with path.open(newline="") as source:
        rows = csv.DictReader(source)
        require(rows.fieldnames == FIELDS, "Unexpected columns")
        rows = list(rows)
    require(len(rows) == len(KEYS) == 970, "Incomplete route")
    for i,r in enumerate(rows):
        require((r["frame"],r["key"],r["shot"]) == (str(i),KEYS[i],SHOTS.get(i,"")), f"Step {i}")
        for key in FIELDS[2:-1]:
            r[key] = float(r[key])
            require(math.isfinite(r[key]), f"Nonfinite {key} {i}")
    return rows


def trace(folder, reference):
    log = (folder/"run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in log and "AMHERST failed" not in log and
            "East walk passed samples=970 shots=18 " in log, "Native QA did not finish")
    path = folder/"east-walk.csv"
    rows = read(path)
    if reference:
        if reference.is_dir():
            reference /= path.name
        require(not path.samefile(reference), "Specify a different control")
        old = read(reference)
        for i,r in enumerate(rows):
            for key in FIELDS[2:-1]:
                require(abs(r[key]-old[i][key]) < .0001, f"Control mismatch {key} {i}")
    base = 2.967129565
    c,s = math.cos(base),math.sin(base)
    cuts,soles,arms = [],[],[]
    caps = [[0]*4 for _ in range(2)]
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
        require(math.hypot(705.4+c*u-s*v-r["east"],-1016.6+s*u+c*v-r["south"])<.00008, f"Position {i}")
        y = r["floor"]
        require(abs(y-r["grade"]-max(r["walk"],r["porch"]))<.00003 and
                abs(y-prev["floor"]-r["stepY"])<.00003 and abs(r["stepY"])<.08, f"Travel surface {i}")
        require(abs(r["porch"])<.00001, f"Other home {i}")
        if u > 2.86:
            require(abs(r["walk"]-.026)<.002, f"Driveway 1078 {i}")
        elif u > 2.72:
            require(min(abs(r["walk"]-.026),abs(r["walk"]-.036))<.002, f"Drive join {i}")
        elif u> -3.781 or v>4.965:
            require(abs(r["walk"]-.036)<.002, f"PWALK 2427 {i}")
        else:
            require(v>=4.045 and abs(u+4.4412482)<.08, f"Clear center {i}")
            low = r["grade"] + .036
            for j,(nose,center,high) in enumerate([(4.897,4.777,-15.485),(4.657,4.537,-15.354),
                                                    (4.417,4.297,-15.222),(4.177,4.089,-15.09)]):
                # Independently reconstruct each nosing while preserving cap centers.
                low += (high-low)*max(0,min(1,.5+(nose-v)/.135))
                if abs(v-center)<(.016 if j==3 else .041):
                    require(abs(y-high)<.002, f"Stair {j} at {i}")
                    caps[int(i>=N)][j] += 1
            require(abs(y-low)<.002, f"Contact {i}")
        if r["first"] != prev["first"]:
            cuts.append(i)
        eye = math.hypot(r["eyeEast"]-r["east"],r["eyeSouth"]-r["south"])
        require(abs(r["arm"]-eye)<.00003 and r["first"] == int(449<=i<573), f"Camera {i}")
        if r["first"]:
            require(eye<.001 and abs(r["eyeY"]-y-1.648)<.017, f"Eye height {i}")
        else:
            arms.append(eye)
            support = min(r["heelToeL"],r["heelToeR"])
            soles.append(support)
            require(-.025<support<.10 and .95<eye<3.122 and min(r["foot"],r["shoe"])>.005 and .3<r["head"]<.995, f"Visible traveler {i}")
    require(cuts==[449,573] and all(map(all,caps)), "Missing stair contacts or unexpected cuts")
    require(abs(travel-47.583)<.045, "Distance")
    contraction=max(a["arm"]-b["arm"] for a,b in zip(rows,rows[1:]) if not a["first"] and not b["first"])
    require(contraction<.31, f"Camera contraction {contraction}")
    for i,u,v in [(0,5.64225,18.64981),(461,-4.443,4.089),(508,-4.443,4.089),(969,5.711,18.616)]:
        require(math.hypot(rows[i]["u"]-u,rows[i]["v"]-v)<.045, f"Anchor {i}")
    require(all((folder/f"east-{name}.png").is_file() for name in SHOTS.values()), "Missing still")
    return dict(samples=len(rows),travel=travel,caps=caps,peakStep=max(abs(r["stepY"]) for r in rows),
                autoCuts=cuts,maxContraction=contraction,minArm=min(arms),
                minShoe=min(r["shoe"] for r in rows if not r["first"]),soles=[min(soles),max(soles)],
                compared=str(reference) if reference else None)


if __name__ == "__main__":
    clip.main(trace,N,__doc__,movie_key="inboundMovie")
