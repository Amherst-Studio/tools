"""Two fixed-camera native diagnostics. Never start in the save-bearing game."""
from pathlib import Path
import argparse, plistlib, subprocess, re, csv, statistics, time

p=argparse.ArgumentParser()
p.add_argument("name")
p.add_argument("--player",default="Amherst Belfry.app")
p.add_argument("--offscreen",action="store_true")
p.add_argument("--paced",action="store_true")
a=p.parse_args()
assert re.fullmatch("[a-zA-Z0-9_-]+",a.name)
root=Path("output",a.name).resolve()
root.mkdir()
log=root/"game.log"
args=["-amherstTest","-gpuStudy","-force-metal","-screen-fullscreen","0","-screen-width","1920","-screen-height","1080","-logFile",str(log)]
if a.offscreen:
    args+=["-offscreenTour","-timingProbe"]
elif a.paced:
    args+=["-pacedRide","-timingOverlay"]
app=subprocess.Popen(["open","-g","-n","-W","--env","AMHERST_OUTPUT="+str(root),str(Path(a.player).resolve()),"--args",*args])
begin=time.monotonic()
samples={}
with (root/"counters.csv").open("w") as out:
    w=csv.writer(out)
    w.writerow(["seconds","phase","device","renderer","tiler"])
    while app.poll() is None:
        time.sleep(.3)
        last=log.read_text(errors="replace").splitlines() if log.is_file() else []
        phase=next((s for s in reversed(last) if s.startswith(("AMHERST sampling ","AMHERST gpu "))),"")
        if not phase.startswith("AMHERST sampling "):continue
        name=phase.split()[-1]
        # Only the three whole-device percentage counters are retained.
        entries=plistlib.loads(subprocess.check_output(["ioreg","-ar","-c","IOAccelerator"]))
        for item in entries:
            metrics=item.get("PerformanceStatistics",{})
            if "Device Utilization %" not in metrics:continue
            v=[metrics.get(k+" Utilization %") for k in ("Device","Renderer","Tiler")]
            w.writerow([round(time.monotonic()-begin,3),name,*v])
            samples.setdefault(name,[]).append(v[0])
            break
lines=log.read_text().splitlines()
for line in lines:
    if line.startswith(("AMHERST gpu ","AMHERST screen ","AMHERST failed")):print(line)
assert app.returncode==0 and sum(l.startswith("AMHERST gpu ") for l in lines)==(6 if a.offscreen else 3 if a.paced else 5)
for key,row in samples.items():
    print(key,"median whole-device busy",statistics.median(row),"samples",len(row))
