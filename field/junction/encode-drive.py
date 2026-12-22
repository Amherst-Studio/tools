"""Encode the uninterrupted south-to-north Whitney ride after all four drive checks.

From the repo root use the project's alignment Python:
  python -IB scripts/field/junction/encode-drive.py output/RIDE "Amherst Junction.app"
--check-only validates an existing drive.mp4. --verify output/CONTROL also
compares the selected car's approach to a separate capture. The original
JPEGs and the movie have one frame per simulated 1/30 s, including the stop.
No audio was captured. The script does no interpolation or file replacement.
"""
import argparse
import csv
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess as sp
import sys
import numpy as np

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("field_capture", "scripts/field/encode.py")
video = importlib.util.module_from_spec(spec)
spec.loader.exec_module(video)
require = video.require
tag = "junction-coupe-north"
ffmpeg = [video.tool("ffmpeg"), "-nostdin", "-v", "error", "-xerror", "-hwaccel", "none", "-threads", "1"]


def pictures(inputs, count):
    """CPU decode in presentation order, with no on-disk intermediate."""
    # Compare both YUV matrices with full chroma interpolation and accurate
    # rounding. The default 8-bit thumbnail path shifts dark channels by
    # several levels compared with conversion to full-size RGB first.
    pg = sp.check_output([*ffmpeg, *inputs, "-filter_threads", "1", "-vf",
                         "scale=160:90:flags=area+accurate_rnd+full_chroma_int,format=rgb24", "-fps_mode", "passthrough",
                         "-threads", "1", "-f", "rawvideo", "-"])
    require(len(pg) == count*160*90*3, f"Expected {count} complete 16:9 pictures")
    return np.frombuffer(pg, dtype=np.uint8).reshape(count, 160*90, 3)


def luma(rgb):
    y = rgb.astype(np.float32)
    return .2126*y[...,0] + .7152*y[...,1] + .0722*y[...,2]


def rows(folder):
    with (folder/(tag+".csv")).open(newline="") as f:
        return list(csv.DictReader(f))


def compare(source, decoded, moving):
    # A car stationary at a stop produces legitimate identical pictures.
    # Test adjacent-frame identity only where the source motion exceeds
    # the per-frame codec error. Verify timestamp and content everywhere.
    x, y = luma(source), luma(decoded)
    err = np.abs(x-y).mean(axis=1)
    rgb = np.array([np.abs(a.astype(np.int16)-b).mean() for a,b in zip(source,decoded)])
    require(err.max() < 3 and rgb.max() < 5,
            f"Unexpected compression or color mismatch at {int(err.argmax())+1} or {int(rgb.argmax())+1}")
    different = np.abs(np.diff(x,axis=0)).mean(axis=1)
    active = moving[1:] & moving[:-1]
    measurable = active & (different > 2*np.maximum(err[1:],err[:-1]))
    require(np.count_nonzero(measurable) >= np.count_nonzero(active)*.45,
            "Too few moving frames with distinguishable neighbors")
    require(np.all(different[active] > .025), "Repeated source picture during motion")
    require(np.all(np.abs(np.diff(y,axis=0)).mean(axis=1)[active] > .025),
            "Repeated movie picture during motion")
    before = np.abs(y[1:]-x[:-1]).mean(axis=1) - err[1:]
    after = np.abs(y[:-1]-x[1:]).mean(axis=1) - err[:-1]
    require(np.all(np.minimum(before,after)[measurable] > 0), "Misordered movie")
    return dict(maxLumaMAE=float(err.max()), maxRGBMAE=float(rgb.max()),
                movingPairs=int(active.sum()), distinctPairMatches=int(measurable.sum()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("candidate", type=Path, nargs="?", default=Path("Unity/Assets"))
    parser.add_argument("--source", type=Path, default=Path("Unity/Assets"))
    parser.add_argument("--check-only", action="store_true")
    parser.add_argument("--verify", type=Path)
    args = parser.parse_args()
    folder = args.folder
    sequence, movie = folder/tag, folder/"drive.mp4"
    require(sequence.is_dir(), "Use -junctionDrive -junctionRide to record the northbound coupe")
    if not args.check_only:
        require(not movie.exists(), "Use --check-only to validate an existing movie")
    # Run the complete native-data checker directly, never trust a saved result.
    report = json.loads(sp.check_output([sys.executable, "-IB", str(Path(__file__).with_name("check-drive.py")),
                                         str(folder), str(args.candidate), "--source", str(args.source)]))
    vehicles = report["vehicles"]
    run = vehicles["coupe-north"]
    require(len(vehicles)==4 and run["film"] and run["source"]==6300399612,
            "Expected the south approach, northbound coupe and all four drive checks")
    n = video.COUNT = run["frames"]
    trace = rows(folder)
    require(len(trace)==n and trace[0]["street"]=="963" and trace[-1]["street"]=="473",
            "Trace endpoints off Whitney")
    speed = np.asarray([float(r["speed_mps"]) for r in trace])
    if args.verify:
        require(not folder.samefile(args.verify), "Choose a different drive control")
        ref = rows(args.verify)
        # The time spent yielding to crossing traffic can vary on departure.
        stop = run["shots"]["stop"]
        require(len(ref)>=stop, "Short control")
        for j in range(stop):
            for key in ("x","south","speed_mps","heading_rad","gas","turn","space","contacts","held_frames"):
                require(abs(float(trace[j][key])-float(ref[j][key]))<.001,
                        f"Control mismatch at {j+1} for {key}")
    inputs = ["-framerate","30","-start_number","1","-i",str(sequence/"%04d.jpg")]
    images = pictures(inputs,n)
    require(np.ptp(luma(images),axis=1).min() > 24, "Blank ride frame")
    # PNG and JPEG were captured from the same render texture on shot frames.
    anchors = {}
    for name, frame in run["shots"].items():
        png = pictures(["-i",str(folder/(tag+"-"+name+".png"))],1)[0]
        delta = np.abs(luma(png)-luma(images[frame-1])).mean()
        require(delta<2 and np.abs(png.astype(np.int16)-images[frame-1]).mean()<4,
                f"Ride frame {frame} does not match the native {name} still")
        anchors[name] = dict(frame=frame, lumaMAE=float(delta))
    if not args.check_only:
        sp.run([*ffmpeg, "-n", *inputs, "-frames:v", str(n), "-fps_mode","passthrough",
                "-filter_threads","1","-vf","scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
                "-c:v","libx264","-preset","veryfast","-crf","16","-threads","3",
                "-color_range","tv","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709",
                "-movflags","+faststart",str(movie)],check=True)
    stream = video.check_movie(movie)
    decoded = pictures(["-i",str(movie)],n)
    quality = compare(images,decoded,speed>1)
    with movie.open("rb") as f:
        digest=hashlib.sha256()
        for block in iter(lambda:f.read(1024*1024),b""):
            digest.update(block)
    print(json.dumps(dict(path=str(movie),sha256=digest.hexdigest(),stream=stream,
          bytes=movie.stat().st_size,trace=run,allDriveChecks=len(vehicles),
          anchorFrames=anchors,quality=quality,control=str(args.verify) if args.verify else None),indent=2))


if __name__=="__main__":
    main()
