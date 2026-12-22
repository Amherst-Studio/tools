"""Validate both native walks, then encode the uninterrupted eastbound take.

From project root: python3 scripts/field/crossing/encode.py output/ROUTE
Add --verify output/WALK to compare with an independent player run.
--trace-only needs no JPEGs. --check-only inspects an existing walk.mp4.
"""
import argparse
import csv
import importlib.util
import json
import math
from pathlib import Path
import subprocess as sp
import sys

# Load a private instance, with this capture's length. No changes to the
# west walk's 884-frame acceptance test or its files.
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("field_capture", "scripts/field/encode.py")
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)
N = capture.COUNT = 265
require = capture.require
AX, AZ = .9973461023, .0728062655
LABELS = {0: "start", 49: "near", 132: "middle", 215: "far", 264: "end"}
COLUMNS = "pass,frame,key,east,south,s,v,floor,lift,heelToeL,heelToeR,advance,stepY,eyeEast,eyeSouth,eyeY,arm,foot,head,shot".split(",")


def load(path, count=N):
    with path.open(newline="") as f:
        reader = csv.DictReader(f)
        require(reader.fieldnames == COLUMNS, f"Unexpected trace format in {path}")
        rows = list(reader)
    require(len(rows) == 2*count, f"Expected two {count}-frame walks in {path}")
    for i, row in enumerate(rows):
        require(row.keys() == set(COLUMNS), f"Malformed row {i}")
        for k in COLUMNS[3:-1]:
            row[k] = float(row[k])
            require(math.isfinite(row[k]), f"Invalid {k} on row {i}")
    return rows


def trace(folder, control):
    log = (folder/"run.txt").read_text()
    for line in (" Metal 1920x1080 offscreen=True", "AMHERST ramp stations paint=275 gaps=100 profiles=74 contacts=444",
                 "AMHERST Wildwood ramp passed samples=530 shots=10 "):
        require(line in log, "Missing " + line)
    require("AMHERST failed" not in log, "Native test failure")
    source = folder/"ramp-walk.csv"
    rows = load(source)
    if control:
        if control.is_dir():
            control /= "ramp-walk.csv"
        require(not source.samefile(control), "Use another player run for the control")
        for i, (r, old) in enumerate(zip(rows, load(control))):
            for k, x in r.items():
                require(x == old[k] if isinstance(x, str) else abs(x-old[k]) < .0001, f"Control row {i} {k}")
    for j, r in enumerate(rows):
        i, direction, name = j % N, (1 if j < N else -1), ("east" if j < N else "west")
        prev = rows[j-1] if i else r
        label = f"{name} frame {i}"
        require((r["frame"], r["pass"], r["key"], r["shot"]) ==
                (str(i), name, "W" if i else "None", f"ramp-{name}-{LABELS[i]}" if i in LABELS else ""), label)
        step = 1.63/30 if i else 0
        dx, dz = r["east"]-prev["east"], r["south"]-prev["south"]
        require(math.hypot(dx-direction*AX*step, dz-direction*AZ*step) < .0002 and
                abs(r["advance"]-step) < .00035 and abs(r["s"]-direction*(i-132)*1.63/30) < .006 and
                abs(r["v"]) < .006 and abs(r["floor"]-prev["floor"]-r["stepY"]) < .00004 and
                abs(r["stepY"]) < .020, "Movement " + label)
        x, z = r["east"]-41.040823, r["south"]-307.58743
        require(abs(r["s"]-x*AX-z*AZ) < .0002 and abs(r["v"]+x*AZ-z*AX) < .0002,
                "Registration " + label)
        d = abs(r["s"]) - 4.3122
        if d < 0:
            require(abs(r["lift"]) < .001, "Walk over paint " + label)
        elif d <= .762:
            require(abs(r["lift"]-(.012+.002*d/.762)) < .0015, "Lip " + label)
        else:
            require(.009 < r["lift"] < .065, "Landing " + label)
        require(-.02 < min(r["heelToeL"], r["heelToeR"]) < .09, "Sole " + label)
        require(3.04 < r["arm"] <= 3.121 and .035 < r["foot"] < r["head"] < .975 and
                abs(r["eyeY"]-r["floor"]+r["lift"]-2.52) < .001 and
                math.hypot(r["eyeEast"]-r["east"]+direction*AX*r["arm"],
                           r["eyeSouth"]-r["south"]+direction*AZ*r["arm"]) < .0002, "Camera " + label)
    match = max(math.dist([a[k] for k in ("east", "south", "floor")],
                          [b[k] for k in ("east", "south", "floor")])
                for a, b in zip(rows[:N], reversed(rows[N:])))
    require(match < .001, "East and west walks diverged")
    soles = [min(r["heelToeL"], r["heelToeR"]) for r in rows]
    return dict(samples=len(rows), maxReverseError=match, minArm=min(r["arm"] for r in rows),
                peakStep=max(abs(r["stepY"]) for r in rows), support=[min(soles), max(soles)],
                metersEachWay=abs(rows[N-1]["s"]-rows[0]["s"]), compared=str(control) if control else None)


def grayscale(inputs, count=N):
    # Check actual decoded pictures in presentation order, in addition to
    # probing every timestamp. Bound CPU work and retain no temporary files.
    cmd = [capture.tool("ffmpeg"), "-nostdin", "-v", "error", "-xerror", "-hwaccel", "none",
           "-threads", "1", *inputs, "-filter_threads", "1", "-vf", "scale=160:90:flags=area,format=gray",
           "-fps_mode", "passthrough", "-threads", "1", "-f", "rawvideo", "-"]
    raw = sp.check_output(cmd)
    require(len(raw) == count*14400, "Unexpected decoded frame count")
    return [raw[i:i+14400] for i in range(0, len(raw), 14400)]


def main(validator=trace, movie_frames=N, help_text=__doc__, movie_key="eastMovie"):
    # Shared camera verifier. A longer trace may carry a shorter filmed section.
    capture.COUNT = movie_frames
    p = argparse.ArgumentParser(description=help_text)
    p.add_argument("folder", type=Path)
    p.add_argument("--verify", type=Path)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--trace-only", action="store_true")
    mode.add_argument("--check-only", action="store_true")
    args = p.parse_args()
    report = validator(args.folder, args.verify)
    if not args.trace_only:
        sequence = args.folder/"frames"
        movie = args.folder/"walk.mp4"
        capture.check_images(sequence)
        inputs = ["-framerate", "30", "-start_number", "0", "-i", str(sequence/"%04d.jpg")]
        if not args.check_only:
            sp.run([capture.tool("ffmpeg"), "-nostdin", "-n", "-v", "error", "-xerror", *inputs,
                    "-frames:v", str(movie_frames), "-fps_mode", "passthrough", "-c:v", "libx264", "-threads", "3",
                    "-crf", "16", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                    str(movie)], check=True)
        report[movie_key] = capture.check_movie(movie)
        original = grayscale(inputs, movie_frames)
        decoded = grayscale(["-i", str(movie)], movie_frames)
        def mae(x, y):
            return sum(abs(a-b) for a,b in zip(x,y))/len(x)
        errors = [mae(x,y) for x,y in zip(original,decoded)]
        require(max(errors) < 3, f"Large luma discrepancy at {errors.index(max(errors))}")
        margins = [min(mae(original[j], frame) for j in (i-1,i+1) if 0 <= j < movie_frames)-errors[i]
                   for i, frame in enumerate(decoded)]
        require(min(margins) > 0, f"Compressed frame nearer a neighboring JPEG at {margins.index(min(margins))}")
        report.update(maxLumaMAE=max(errors), worstFrame=errors.index(max(errors)), minNeighborGap=min(margins))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
