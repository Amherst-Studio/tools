"""Compare repeated HUD-on drives. Uses elapsed update intervals if present in both traces.
The cold-start/menu transition and post-arrival screenshots are outside the trace.
"""
import csv,math,sys
from pathlib import Path
def load(name):
    folder=Path('output')/name
    info=(folder/'run.txt').read_text()
    assert 'window ride passed 1920x1080' in info and '1920x1080 HUD=True' in info,name
    with (folder/'trip.csv').open() as f:
        rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
    assert rows and all(row.get('wall',row['ms'])>0 for row in rows)
    distance=0
    for i,r in enumerate(rows):
        if i:distance+=delta(rows[i-1],r)
        r['d']=distance
    return rows
def delta(a,b):return math.hypot(a['east']-b['east'],a['south']-b['south'])
def report(key,rows):
    times=sorted(r[primary] for r in rows)
    n=len(times);t=sum(times)/1000
    p99=times[math.ceil(n*.99)-1]
    late=sum(v>1000/30 for v in times)
    long=sum(v>2000/30 for v in times)
    print(f'{key:20s} {n:6d} {t:7.2f} {n/t:6.1f} {p99:7.2f} {times[-1]:7.2f} {late:6d} {long:6d}')
def inspect(a,b):
    print('Long frame events in',a,'and worst frame within 12 metres on',b)
    events=0
    for i,r in enumerate(drives[a]):
        if r[primary]<=2000/30:continue
        events+=1
        other=[v[primary] for v in drives[b] if delta(r,v)<12]
        assert other,'Repeat trace does not cover first location'
        # Unity's FrameTimingManager reports older samples. Check a whole
        # window instead of pairing unscaledDeltaTime with the same CSV row.
        window=drives[a][max(0,i-1):i+6]
        peaks=' '.join(f'{k}={max(v[k] for v in window):.1f}' for k in ['main','present','gpu','stream'])
        print(f"{r['d']:.0f} m at ({r['east']:.1f}, {r['south']:.1f})    {r[primary]:.1f} ms vs {max(other):.1f} ms. Nearby sample peaks in ms  {peaks}")
    if not events: print('None')
a,b=sys.argv[1:]
drives={k:load(k) for k in [a,b]}
primary='wall' if all('wall' in r[0] for r in drives.values()) else 'ms'
print('Clock:', 'elapsed update intervals' if primary=='wall' else 'Unity delta (legacy trace)')
assert a!=b
assert max(delta(drives[a][i],drives[b][i]) for i in [0,-1])<3
assert abs(drives[a][-1]['d']-drives[b][-1]['d'])<20
for name,rows in drives.items():
    dist=rows[-1]['d']
    assert dist>900
    print(name,round(dist),'m')
    print('Segment              frames seconds    fps  p99 ms  max ms >33.33 >66.67')
    report('Full drive',rows)
    report('First 400 m',[r for r in rows if r['d']<400])
    report('Middle',[r for r in rows if 400<=r['d']<dist-400])
    report('Final 400 m',[r for r in rows if r['d']>=dist-400])
    print()
inspect(a,b);inspect(b,a)
