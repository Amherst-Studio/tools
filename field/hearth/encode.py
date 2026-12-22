"""Validate both 175 Cherry Lane directions and encode one 519-frame inbound walk.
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
N = 519
FIELDS = ("frame,key,east,south,u,v,grade,walk,porch,floor,advance,stepY,eyeEast,eyeSouth,eyeY,"
          "arm,first,heelToeL,heelToeR,foot,head,heading,yaw,shot").split(",")
SHOTS = dict(zip([0,120,199,255,320,416,463,472,498,518,565,611,644,788,849,958,1083],
                 "drive garage turn join path landing stairs step gallery door out down return bend wall lane car".split()))
LEGS = [("W",176),("WE",23),("W",38),("WE",9),("W",36),("WQ",8),("W",149),("Q",24),("W",55)]
KEYS = ["None"]+[k for k,n in LEGS for _ in range(n)]+["E"]*47
KEYS += [k.translate(str.maketrans("QE","EQ")) for k,n in reversed(LEGS) for _ in range(n)]


def read(path):
    with path.open(newline="") as source:
        rows = csv.DictReader(source)
        require(rows.fieldnames == FIELDS, "Unexpected columns")
        rows = list(rows)
    require(len(rows) == len(KEYS) == 1084, "Incomplete route")
    for i,r in enumerate(rows):
        require((r["frame"],r["key"],r["shot"]) == (str(i),KEYS[i],SHOTS.get(i,"")), f"Step {i}")
        for key in FIELDS[2:-1]:
            r[key] = float(r[key])
            require(math.isfinite(r[key]), f"Nonfinite {key} {i}")
    return rows


def trace(folder, reference):
    log = (folder/"run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in log and "AMHERST failed" not in log and
            "Hearth walk passed samples=1084 shots=17 " in log, "Native QA did not finish")
    path = folder/"hearth-walk.csv"
    rows = read(path)
    if reference:
        if reference.is_dir():
            reference /= path.name
        require(not path.samefile(reference), "Specify a different control")
        old = read(reference)
        for i,r in enumerate(rows):
            for key in FIELDS[2:-1]:
                require(abs(r[key]-old[i][key]) < .0001, f"Control mismatch {key} {i}")
    base = -2.851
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
        require(math.hypot(662+c*u-s*v-r["east"],-1016+s*u+c*v-r["south"])<.00008, f"Position {i}")
        y = r["floor"]
        require(abs(y-r["grade"]-max(r["walk"],r["porch"]))<.00003 and
                abs(y-prev["floor"]-r["stepY"])<.00003 and abs(r["stepY"])<.08, f"Travel surface {i}")
        if u< -7.20:
            require(abs(r["walk"]-.026)<.002, f"Driveway 1077 {i}")
        elif u> -6.90 and (u<1.19 or v>8.56):
            require(abs(r["walk"]-.036)<.002, f"PWALK 2428 {i}")
        if u>1.2 and v<7.02:
            require(v>5.60 and abs(y+12.0275)<.002, f"Porch {i}")
        for j in range(4):
            if abs(v-(7.251+.315*j))<.05 and abs(u-2.7)<.08:
                require(abs(y+12.043+j*.16)<.003, f"Wooden tread {j} at {i}")
                caps[int(i>=N)][j] += 1
        if r["first"] != prev["first"]:
            cuts.append(i)
        eye = math.hypot(r["eyeEast"]-r["east"],r["eyeSouth"]-r["south"])
        require(abs(r["arm"]-eye)<.00003 and r["first"] == int(r["porch"]>.23), f"Camera {i}")
        if r["first"]:
            require(eye<.001 and abs(r["eyeY"]-y-1.648)<.017, f"Eye height {i}")
        else:
            arms.append(eye)
            support = min(r["heelToeL"],r["heelToeR"])
            soles.append(support)
            require(-.025<support<.10 and .95<eye<3.122 and .3<r["head"]<.995, f"Visible traveler {i}")
    require(len(cuts)==2 and cuts[0]<518<cuts[1] and all(map(all,caps)), "Missing stair contacts")
    # In the original route the boom collapsed 2.011 m in one frame when
    # returning around the garage-side post. Exclude the intended eye cuts.
    corner=rows[783:914]
    require(all(not r["first"] and r["foot"]>.005 and r["head"]<.995 for r in corner),
            "Traveler cropped at the west porch return")
    contraction=max(a["arm"]-b["arm"] for a,b in zip(corner,corner[1:]))
    require(contraction<.30, "Camera jumped at west porch return")
    for i,u,v in [(0,-10.80,17.65),(518,2.70,5.774),(565,2.70,5.774),(1083,-10.645,17.82)]:
        require(math.hypot(rows[i]["u"]-u,rows[i]["v"]-v)<.045, f"Anchor {i}")
    require(all((folder/f"hearth-{name}.png").is_file() for name in SHOTS.values()), "Missing still")
    return dict(samples=len(rows),travel=travel,caps=caps,peakStep=max(abs(r["stepY"]) for r in rows),
                autoCuts=cuts,cornerContraction=contraction,minArm=min(arms),soles=[min(soles),max(soles)],
                compared=str(reference) if reference else None)


if __name__ == "__main__":
    clip.main(trace,N,__doc__,movie_key="inboundMovie")
