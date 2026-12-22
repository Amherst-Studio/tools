"""Verify the two Whitney walks and encode the southbound camera frames.

Run from the repository root. Supply output/FILM --verify output/WALK.
Use --trace-only for motion/traffic alone, --check-only to read walk.mp4.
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
N, DX, DZ = 313, -.06183968, .99808610
SHOTS = {0: "start", 39: "lip", 81: "enter", 156: "middle", 231: "leave", 273: "rise", 312: "end"}


def trace(folder, reference):
    log = (folder/"run.txt").read_text()
    for prefix in (" Metal 1920x1080 offscreen=True", "AMHERST Whitney stations profiles=42 contacts=126 paint=27 gaps=54",
                   "AMHERST Whitney walk passed samples=626 shots=14 "):
        require(prefix in log, "Missing " + prefix)
    require("AMHERST failed" not in log, "Native test failure")
    source = folder/"whitney-walk.csv"
    rows = clip.load(source, N)
    if reference:
        if reference.is_dir():
            reference /= source.name
        require(not source.samefile(reference), "Use a separate walk for comparison")
        for i, (r, control) in enumerate(zip(rows, clip.load(reference, N))):
            for k, x in r.items():
                require(x == control[k] if isinstance(x, str) else abs(x-control[k]) < .0001, f"Control row {i} {k}")
    with (folder/"whitney-clearance.csv").open(newline="") as f:
        traffic = list(csv.DictReader(f))
    require(len(traffic) == len(rows), "Traffic trace length")
    foot_gap, view_gap, near = [], [], 0
    for j, (r, t) in enumerate(zip(rows, traffic)):
        i, sign, name = j % N, (1 if j < N else -1), ("south" if j < N else "north")
        prev = rows[j-1] if i else r
        label = f"{name} step {i}"
        key = "W" if i else "None"
        shot = f"whitney-foot-{name}-{SHOTS[i]}" if i in SHOTS else ""
        require((r["frame"], r["pass"], r["key"], r["shot"]) == (str(i), name, key, shot), label)
        step = 1.63/30 if i else 0
        s, v = r["s"], r["v"]
        x, z = r["east"]-593.370, r["south"]-1048.861
        require(math.hypot(s-DX*x-DZ*z, v+DZ*x-DX*z) < .00015 and
                abs(s-sign*(i-156)*1.63/30) < .012 and abs(v) < .002, "Survey " + label)
        # This tile's 32-bit north/south spacing is 1/8192 m. Validate
        # both the actual distance and the quantized component increments.
        dx, dz = r["east"]-prev["east"], r["south"]-prev["south"]
        require(math.hypot(dx-sign*DX*step, dz-sign*DZ*step) < .00008 and
                abs(r["advance"]-math.hypot(dx, dz)) < .00001 and
                abs(r["stepY"]) < .025 and abs(r["floor"]-prev["floor"]-r["stepY"]) < .00004,
                "Footstep " + label)
        n = i if sign == 1 else N-1-i
        expected = .012+max(0, r["south"]-1056)*.023/6 if n <= 42 or n >= 269 else 0
        require(abs(r["lift"]-expected) < .0015, "Walk contact " + label)
        require(-.02 < min(r["heelToeL"], r["heelToeR"]) < .09, "Sole " + label)
        require(3.04 < r["arm"] <= 3.121 and .035 < r["foot"] < r["head"] < .975 and
                abs(r["eyeY"]-r["floor"]+r["lift"]-2.52) < .001 and
                math.hypot(r["eyeEast"]-r["east"]+sign*DX*r["arm"],
                           r["eyeSouth"]-r["south"]+sign*DZ*r["arm"]) < .0002, "Camera " + label)
        visible, close = int(t["cars"]), int(t["nearby"])
        contact, line = float(t["footGap"]), float(t["viewGap"])
        require((t["pass"], t["frame"]) == (name, str(i)) and 0 <= close <= visible <= 6 and
                .45 < contact <= 500 and .20 < line <= 500 and
                (visible > 0) == (contact < 500) and (close > 0) == (line < 500), "Traffic " + label)
        if visible:
            foot_gap.append(contact)
        if close:
            near += 1
            view_gap.append(line)
    match = max(math.dist([a[k] for k in ("east", "south", "floor")], [b[k] for k in ("east", "south", "floor")])
                for a, b in zip(rows[:N], reversed(rows[N:])))
    require(match < .001, "Reverse pass divergence")
    soles = [min(r["heelToeL"], r["heelToeR"]) for r in rows]
    return dict(samples=len(rows), maxReverseError=match, minArm=min(r["arm"] for r in rows),
                peakStep=max(abs(r["stepY"]) for r in rows), support=[min(soles), max(soles)],
                metersEachWay=math.dist([rows[0][k] for k in ("east", "south")], [rows[N-1][k] for k in ("east", "south")]),
                framesWithTrafficWithin20m=near, closestFootGap=min(foot_gap, default=None),
                closestCameraLineGap=min(view_gap, default=None), compared=str(reference) if reference else None)


if __name__ == "__main__":
    clip.main(trace, N, __doc__, movie_key="southMovie")
