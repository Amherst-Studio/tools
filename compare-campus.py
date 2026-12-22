"""Compare captures of the seven-gate Campus Center Way test at 1080p."""
from pathlib import Path
import math,csv,sys

print('Campus Center Way | native Mac | 1920 x 1080 | HUD | vsync 1')
print('run,metres,frames,fps,p95_ms,max_ms,over_33ms,stream_max_ms,collections,stream_mean_ms,main_mean_ms,present_wait_mean_ms,gpu_mean_ms')
prior=None
for name in sys.argv[1:]:
    d=Path('output')/name
    log=(d/'run.txt').read_text()
    assert 'AMHERST window garage drive passed 7 gates' in log
    assert 'AMHERST uninterrupted window 1920x1080 HUD=True vsync=1' in log
    with (d/'trip.csv').open() as f:
        trace=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
    assert all(r['focused'] for r in trace)
    xy=[(r['east'],r['south']) for r in trace]
    dist=sum(math.dist(a,b) for a,b in zip(xy,xy[1:]))
    assert 318<dist<320
    if prior:
        for i in (0,-1):assert math.dist(xy[i],prior[i])<.2
    prior=xy
    t=sorted(r['wall'] for r in trace)
    n=len(t)
    # Ignore the first ten samples of the asynchronous counters, which
    # can still include the stationary departure photo. Keep every interval
    # in frame times, peak streaming time and collection counts.
    def mean(key):
        valid=[row[key] for row in trace[10:] if key!='gpu' or row[key]>0]
        return round(sum(valid)/len(valid),3) if valid else ''
    print(','.join(map(str,(name,round(dist,1),n,round(n*1000/sum(t),1),
       round(t[math.ceil(n*.95)-1],2),round(max(t),2),sum(v>1000/30 for v in t),
       round(max(r['stream'] for r in trace),2),int(trace[-1]['collections']-trace[0]['collections']),
       *(mean(k) for k in ['stream','main','present','gpu'])))))
