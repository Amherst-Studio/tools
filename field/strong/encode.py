"""Strong Street on-foot proof. Run from the repository root.

python3 scripts/field/strong/encode.py output/FILM --verify output/WALK
--trace-only checks both passes without pictures. --check-only reads an
already encoded movie. Movie frame 0000 corresponds to eastbound step 49.
"""
import importlib.util
import math
import sys

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("crossing", "scripts/field/crossing/encode.py")
clip = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clip)
require = clip.require
N, FIRST, LAST = 417, 49, 367
SHOTS = {0: "start", FIRST: "lip", 85: "enter", 208: "middle", 331: "leave", LAST: "rise", 416: "end"}
AX, AZ = .91563115, -.40201941
NORM = math.hypot(1, .035)
DX, DZ = (AX-.035*AZ)/NORM, (AZ+.035*AX)/NORM


def trace(folder, reference):
    log = (folder/"run.txt").read_text()
    for prefix in (" Metal 1920x1080 offscreen=True", "AMHERST Strong stations paint=98 gaps=11 profiles=30",
                   "AMHERST Strong walk passed samples=834 shots=14 "):
        require(prefix in log, "Missing " + prefix)
    require("AMHERST failed" not in log, "Native test failed")
    source = folder/"strong-walk.csv"
    rows = clip.load(source, N)
    if reference:
        if reference.is_dir():
            reference /= source.name
        require(not source.samefile(reference), "Use a separate walking control")
        for i, (r, old) in enumerate(zip(rows, clip.load(reference, N))):
            for k, x in r.items():
                require(x == old[k] if isinstance(x, str) else abs(x-old[k]) < .0001, f"Control row {i} {k}")
    for j, r in enumerate(rows):
        i, sign, name = j % N, (1 if j < N else -1), ("east" if j < N else "west")
        prev = rows[j-1] if i else r
        label = f"{name} step {i}"
        require((r["frame"], r["pass"], r["key"], r["shot"]) ==
                (str(i), name, "W" if i else "None",
                 f"strong-foot-{name}-{SHOTS[i]}" if i in SHOTS else ""), label)
        step = 1.63/30 if i else 0
        s, v = r["s"], r["v"]
        x, z = r["east"]-48.4935, r["south"]-203.9205
        require(math.hypot(s-AX*x-AZ*z, v+AZ*x-AX*z) < .0002 and
                abs(s+.5225-sign*(i-208)*1.63/(30*NORM)) < .006 and abs(v-.4-.035*s) < .006,
                "Station " + label)
        require(abs(r["advance"]-step) < .00035 and
                math.hypot(r["east"]-prev["east"]-sign*step*DX, r["south"]-prev["south"]-sign*step*DZ) < .0002 and
                abs(r["stepY"]) < .025 and abs(r["floor"]-prev["floor"]-r["stepY"]) < .00004,
                "Footstep " + label)
        if -8.86 < s < 7.82:
            require(r["lift"] < .001, "Floor across paint " + label)
        if s < -9.05 or s > 8.05:
            require(.009 < r["lift"] < .19, "Missing landing " + label)
        require(-.02 < min(r["heelToeL"], r["heelToeR"]) < .09, "Sole " + label)
        require(3.04 < r["arm"] <= 3.121 and .035 < r["foot"] < r["head"] < .975 and
                abs(r["eyeY"]-r["floor"]+r["lift"]-2.52) < .001 and
                math.hypot(r["eyeEast"]-r["east"]+sign*DX*r["arm"],
                           r["eyeSouth"]-r["south"]+sign*DZ*r["arm"]) < .0002, "Camera " + label)
    match = max(math.dist([a[k] for k in ("east", "south", "floor")], [b[k] for k in ("east", "south", "floor")])
                for a, b in zip(rows[:N], reversed(rows[N:])))
    require(match < .001, "Return walk diverged")
    require(rows[FIRST]["lift"] > .009 and rows[LAST]["lift"] > .009, "Film does not include both lips")
    soles = [min(r["heelToeL"], r["heelToeR"]) for r in rows]
    return dict(samples=len(rows), maxReverseError=match, minArm=min(r["arm"] for r in rows),
                peakStep=max(abs(r["stepY"]) for r in rows), support=[min(soles), max(soles)],
                metersEachWay=(N-1)*1.63/30, eastClipSteps=[FIRST, LAST], eastClipMeters=(LAST-FIRST)*1.63/30,
                compared=str(reference) if reference else None)


if __name__ == "__main__":
    clip.main(trace, LAST-FIRST+1, __doc__)
