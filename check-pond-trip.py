"""Measure the drive and the final metres on State Street separately."""
from pathlib import Path
from statistics import mean
from math import dist,ceil
from csv import DictReader
import re
import sys


def sample(label,rows):
    times = [r['wall'] for r in rows]
    def p(column,q):
        return sorted(r[column] for r in rows)[ceil(len(rows)*q)-1]
    print(f'{label:20} {len(rows):5} {1000/mean(times):5.1f} {p("wall",.95):6.2f} {max(times):6.2f}   '
          f'{sum(v>1000/30 for v in times):3}    {p("gpu",.95):5.2f}    {p("draw",.95):5.2f}    '
          f'{p("stream",.95):5.2f}  {sum(r["queue"]>0 for r in rows):4}')


def point(r):
    return r['east'],r['south']


def check(name):
    folder=Path('output')/name
    log=(folder/'run.txt').read_text()
    assert all(x in log for x in ['to Puffer','window departure 1920x1080 HUD=True','window ride passed 1920x1080'])
    if 'AMHERST Metal ready' in log:
        warm=re.search(r'AMHERST Metal ready (\d+)/(\d+) states (\d+) variants in ([.\d]+)s',log)
        assert warm and int(warm[1])==int(warm[2])>0 and int(warm[3])>0
        assert log.index('AMHERST Metal ready')<log.index('AMHERST window departure')
        print(f'Warmup completed before driving, {warm[1]} states in {warm[4]} s')
    with (folder/'trip.csv').open() as f:
        rows=[{k:float(v) for k,v in r.items()} for r in DictReader(f)]
    assert all(r['focused']==1 and r['wall']>0 and 0<=r['reads']<=3 for r in rows)
    end=point(rows[-1])
    assert dist(end,(-176.88,-2838.74))<.6 and rows[-1]['speed_mps']<.05
    length=sum(dist(point(a),point(b)) for a,b in zip(rows,rows[1:]))
    print(f'{name} ({length:.1f} m)')
    sample('Complete ride',rows)
    if length>2000:
        assert 2650<length<2710
        north=[r for r in rows if 30<r['east']<95 and -2197.89<=r['south']<=-1840.1]
        assert len(north)>400
        sample('North Cemetery',north)
    else:
        assert 130<length<145
    bend=[r for r in rows if r['south']<-2770 and r['east']>=-300]
    last=[r for r in bend if dist(point(r),end)<=33]
    assert len(last)>75
    sample('State approach',bend)
    sample('Last 33 m',last)
    if length>2000:
        uploads=sorted(r['stream'] for r in rows if int(r['stream_events'])&2)
        assert uploads and rows[-1]['queue']==0 and rows[-1]['tiles']==49
        print(f'  Streaming CPU time during {len(uploads)} uploads. p95 {uploads[ceil(.95*len(uploads))-1]:.3f} ms, peak {max(uploads):.3f} ms')
        # "wall" measures elapsed time since the previous update. Avoid
        # blaming an upload that started only after a slow frame ended.
        for i in range(1,len(rows)):
            r,prev=rows[i],rows[i-1]
            if r['wall']>1000/15:
                print(f'  Long frame {r["wall"]:.2f} ms near {point(r)}, previous stream {prev["stream"]:.3f} ms, previous event {int(prev["stream_events"])}, previous queue {int(prev["queue"])}')


print('Native window, 1920 x 1080, HUD on. Times in ms. Late frames exceed 33.33 ms.')
print('Busy counts frames with at least one pending tile change.')
print('                      Frames fps    p95    max   Late   GPU95   draw95   load95  Busy')
for path in sys.argv[1:]:
    check(path)
