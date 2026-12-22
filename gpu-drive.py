"""Sample three whole-device utilization counters during a real guided ride."""
import csv,sys,time,statistics,re,subprocess,plistlib
from pathlib import Path
name=sys.argv[1]
assert re.fullmatch("[a-zA-Z0-9_-]+",name)
log=Path(".cache",name+".log")
dst=Path("output",name,"gpu.csv")
assert not dst.exists()
until=time.monotonic()+580
def status():
    lines=log.read_text(errors="replace") if log.exists() else ""
    if "AMHERST window ride passed" in lines:return 2
    if "AMHERST failed" in lines or "Exception:" in lines:raise RuntimeError("Test failed")
    return int("AMHERST driving to " in lines)
while time.monotonic()<until and status()==0:time.sleep(.5)
assert status()==1
start=time.monotonic()
samples=[]
with dst.open("x") as fp:
    out=csv.writer(fp)
    out.writerow(["elapsed_s","device_pct","renderer_pct","tiler_pct"])
    while status()==1 and time.monotonic()<until:
        for item in plistlib.loads(subprocess.check_output(["ioreg","-ar","-c","IOAccelerator"])):
            d=item.get("PerformanceStatistics",{})
            if "Device Utilization %" not in d:continue
            vals=[d.get(k+" Utilization %") for k in ("Device","Renderer","Tiler")]
            out.writerow([round(time.monotonic()-start,2),*vals])
            samples.append(vals[0])
            break
        fp.flush()
        time.sleep(2)
assert status()==2 and len(samples)>=10
samples.sort()
print("Whole Mac",len(samples),"readings. Median",statistics.median(samples),"p95",samples[int(len(samples)*.95)],"at 100%",samples.count(100))
