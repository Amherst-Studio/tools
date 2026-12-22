"""Summarize the two native, unaccelerated campus legs, excluding screenshot time."""
import csv,json,sys,math
from pathlib import Path
root=Path('output')/sys.argv[1]
def analyze(id):
    with (root/f'ride-{id}.csv').open() as stream:
        rows=[{k:float(v) for k,v in item.items()}for item in csv.DictReader(stream)]
    assert all(math.isfinite(t) for row in rows for t in row.values())
    frames=len(rows)
    times=sorted(r['ms'] for r in rows)
    def point(k):return (rows[k]['east'],rows[k]['south'])
    elapsed=sum(times)/1000
    assert elapsed>0
    meters=sum(math.dist(point(k),point(k+1)) for k in range(frames-1))
    slow=[i for i,r in enumerate(rows) if r['ms']>1000/30]
    longest=streak=0
    for i,r in enumerate(rows):
        streak=streak+1 if r['ms']>1000/30 else 0
        longest=max(longest,streak)
    vals={'stop':id,'time_s':round(elapsed,2),'distance_m':round(meters,1),'frames':frames,
          'updates_per_second':round(frames/elapsed,2),'p95_ms':round(times[int(frames*.95)],2),
          'max_ms':round(times[-1],2),'first_interval_ms':round(rows[0]['ms'],2),
          'slowest_index':max(range(frames),key=lambda k:rows[k]['ms']),
          'over_budget':len(slow),'longest_late_streak':longest,
          'over_66ms':sum(t>2000/30 for t in times),'fraction_in_budget':round(1-len(slow)/frames,5)}
    assert meters>250
    print(vals)
    return vals
if __name__=='__main__':
    report={'mode':'Offscreen guided rides, HDRP Metal, HUD hidden, 1920x1080 at normal time scale',
            'legs':[analyze(3),analyze(4)]}
    (root/'rides.json').write_text(json.dumps(report,indent=2)+'\n')
