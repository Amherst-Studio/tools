"""Check the continuous west Wildwood walk and preserve every captured frame.

python3 scripts/field/encode.py output/ROUTE --verify output/WEST/field-walk.csv
--trace-only checks a player run without JPEGs. --check-only reads an existing
capture and checks its movie too if present. No prior file is overwritten.
"""
import argparse
import csv
from fractions import Fraction
import json
import math
from pathlib import Path
import shutil
import struct
import subprocess as sp

FPS, COUNT = 30, 884
SHOTS = {0: "approach", 126: "bend", 213: "junction", 370: "bikes",
         450: "rack", 615: "court", 721: "classroom", 883: "return"}
# Last inclusive frame of each uninterrupted command. Lowercase w means Shift+W.
LEGS = [(0, "None"), (126, "w"), (127, "Q"), (213, "w"), (218, "Q"),
        (288, "W"), (289, "Q"), (348, "W"), (370, "E"), (450, "W"),
        (524, "S"), (547, "Q"), (615, "w"), (616, "Q"), (665, "w"),
        (689, "E"), (818, "w"), (883, "W")]
FIELDS = "frame,key,sprint,east,south,u,v,floor,lift,eyeEast,eyeSouth,eyeY,arm,advance,stepY,heading,yaw,foot,head,blocked,shot".split(",")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_csv(path):
    with path.open(newline="") as f:
        reader = csv.DictReader(f)
        require(reader.fieldnames == FIELDS, f"Unexpected CSV columns in {path}")
        rows = list(reader)
    require(len(rows) == COUNT, f"{path} has {len(rows)} rows, expected {COUNT}")
    for i, row in enumerate(rows):
        require(row["frame"] == str(i) and row.keys() == set(FIELDS), f"CSV frame {i}")
        for k in FIELDS[3:-2]:
            row[k] = float(row[k])
            require(math.isfinite(row[k]), f"Nonfinite {k} at frame {i}")
    return rows


def check_trace(folder, control):
    result = (folder / "run.txt").read_text()
    require(" Metal 1920x1080 offscreen=True" in result and
            f"AMHERST Wildwood west passed frames={COUNT} shots=8 " in result and
            "solids=8 rackStops=5 fork=219" in result and "AMHERST failed" not in result,
            "Missing successful native west walk and camera checks")
    source = folder / "field-walk.csv"
    rows = read_csv(source)
    if control:
        if control.is_dir():
            control /= "field-walk.csv"
        require(not control.samefile(source), "Control must come from a different run")
        for i, (r, old) in enumerate(zip(rows, read_csv(control))):
            for k, v in r.items():
                require(v == old[k] if isinstance(v, str) else abs(v-old[k]) < .0001,
                        f"Control mismatch at {i} {k}: {old[k]} vs {v}")
    last = rows[0]
    for i, r in enumerate(rows):
        command = next(key for end, key in LEGS if i <= end)
        sprint, stopped = command == "w", 446 <= i <= 450
        require((r["key"], r["sprint"], r["blocked"]) ==
                ("W" if sprint else command, str(int(sprint)), str(int(stopped))), f"Command {i}")
        require(r["shot"] == ("field-" + SHOTS[i] if i in SHOTS else ""), f"Shot {i}")
        # Reconstruct player steps and the chase camera independently from
        # actual positions. Yaw approaches heading at 19/s in Homecoming.Pose.
        forward = (3.95 if sprint else 1.63 if command == "W" else -1.63 if command == "S" else 0) / FPS
        if stopped:
            forward = 0
        turn = {"Q": -2, "E": 2}.get(command, 0) / FPS
        heading = last["heading"] + turn
        yaw = last["yaw"] + (heading-last["yaw"]) * (1-math.exp(-19/FPS))
        require(abs(r["heading"]-heading) < .00001 and abs(r["yaw"]-yaw) < .00001, f"Turn {i}")
        dx, dz = r["east"]-last["east"], r["south"]-last["south"]
        # Unity's Single formatter keeps seven significant digits. At 300 m
        # two positions can differ by 0.1 mm from rounding alone.
        require(abs(r["advance"]-abs(forward)) < .00035 and
                math.hypot(dx-forward*math.sin(heading), dz+forward*math.cos(heading)) < .0002 and
                abs(r["floor"]-last["floor"]-r["stepY"]) < .00004 and abs(r["stepY"]) < .018,
                f"Discontinuous movement at {i}")
        require(3.04 < r["arm"] <= 3.121 and .035 < r["foot"] < r["head"] < .975 and
                abs(r["eyeY"] - (r["floor"] - r["lift"] + 1.92)) < .001 and
                math.hypot(r["eyeEast"]-r["east"]+r["arm"]*math.sin(yaw),
                           r["eyeSouth"]-r["south"]-r["arm"]*math.cos(yaw)) < .0002, f"Camera {i}")
        last = r
    distance = sum(r["advance"] for r in rows)
    require(abs(distance-78.94) < .04 and math.hypot(last["u"]+67.793, last["v"]-14.259) < .035,
            "Wrong route length or endpoint")
    return dict(frames=COUNT, first=0, last=COUNT-1, meters=round(distance, 3),
                minArm=min(r["arm"] for r in rows), peakStep=max(abs(r["stepY"]) for r in rows),
                compared=str(control) if control else None)


def check_images(folder):
    expected = [f"{i:04d}.jpg" for i in range(COUNT)]
    require(sorted(p.name for p in folder.glob("*.jpg")) == expected, "Missing or extra JPEGs")
    previous = None
    for i, name in enumerate(expected):
        data = (folder / name).read_bytes()
        require(len(data) > 8192 and data.startswith(b"\xff\xd8") and data.endswith(b"\xff\xd9"),
                f"Empty or truncated JPEG {name}")
        pos = 2
        while pos + 9 < len(data) and data[pos] == 255 and data[pos+1] not in (192, 193, 194, 218):
            pos += 2 + struct.unpack_from(">H", data, pos+2)[0]
        require(pos+9 < len(data) and data[pos] == 255 and data[pos+1] in (192, 193, 194) and
                struct.unpack_from(">HH", data, pos+5) == (1080, 1920), f"JPEG size {name}")
        require(data != previous or 446 <= i <= 450, f"Frozen moving frame {name}")
        previous = data


def tool(name):
    return shutil.which(name) or str(Path("/opt/homebrew/bin") / name)


def check_movie(movie):
    fields = "stream=codec_name,width,height,r_frame_rate,time_base,nb_frames,duration:packet=pts,duration"
    info = json.loads(sp.check_output([tool("ffprobe"), "-v", "error", "-show_entries", fields,
                                       "-of", "json", str(movie)]))
    stream, = info["streams"]
    require((stream["codec_name"], stream["width"], stream["height"], stream["r_frame_rate"],
             int(stream["nb_frames"])) == ("h264", 1920, 1080, "30/1", COUNT), "Unexpected movie stream")
    packets = sorted(info["packets"], key=lambda p: p["pts"])
    unit = Fraction(stream["time_base"])
    require(len(packets) == COUNT and all(p["pts"]*unit*FPS == i and p["duration"]*unit*FPS == 1
            for i, p in enumerate(packets)), "Missing, interpolated or mistimed movie frames")
    return stream


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--verify", type=Path, metavar="CONTROL_CSV_OR_FOLDER")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--trace-only", action="store_true")
    mode.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    report = check_trace(args.folder, args.verify)
    if not args.trace_only:
        frames, movie = args.folder / "frames", args.folder / "walk.mp4"
        check_images(frames)
        report["jpegFrames"] = COUNT
        if not args.check_only:
            sp.run([tool("ffmpeg"), "-nostdin", "-n", "-v", "error", "-xerror", "-framerate", "30",
                    "-start_number", "0", "-i", str(frames/"%04d.jpg"), "-frames:v", str(COUNT),
                    "-fps_mode", "passthrough", "-c:v", "libx264", "-threads", "3", "-crf", "16",
                    "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(movie)],
                   check=True)
        if movie.exists():
            report["movie"] = check_movie(movie)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
