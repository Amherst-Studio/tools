"""Compare timing at the start, up to arrival, and on the shore in a test capture."""
import csv,sys,math
from pathlib import Path
folder=Path('output')/sys.argv[1]
def load(name):
    with open(folder/(name+'.csv')) as f:
        return [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
def report(name,rows):
    print(name,len(rows),'frames')
    if not rows:return
    primary='wall' if 'wall' in rows[0] else 'ms'
    if primary=='wall':
        elapsed=sum(r['wall'] for r in rows)
        assert all(r['wall']>0 for r in rows)
        delta=sum(r['ms'] for r in rows)-elapsed
        print('Update intervals measured by monotonic clock. Unity delta sum minus elapsed %+.1f ms.'%delta)
        print('Focused updates',sum(int(r['focused']) for r in rows),'of',len(rows),
              'render counter advance',int(rows[-1]['rendered']-rows[0]['rendered']),
              'collections',int(rows[-1]['collections']-rows[0]['collections']))
        if abs(delta)>.01*elapsed: print('WARNING  Unity clock differs from elapsed time by over 1%.')
        if 'motion_ms' in rows[0]:
            motion=sum(r['motion_ms'] for r in rows)
            worst=max(abs(r['motion_ms']-min(66,r['wall'])) for r in rows)
            print('Live motion %.3fs / elapsed %.3fs. Maximum error from capped clock %.4f ms.'%(motion/1000,elapsed/1000,worst))
            assert worst<.002,'live motion diverged from monotonic clock'
        elif 'speed_mps' in rows[0]:
            print('Older player. Estimated movement from capped Unity steps %.3fs.'%
                  (sum(min(r['ms'],66) for r in rows)/1000))
        if 'speed_mps' in rows[0]:
            travelled=sum(math.hypot(b['east']-a['east'],b['south']-a['south']) for a,b in zip(rows,rows[1:]))
            idle=sum(r['wall'] for r in rows if r['speed_mps']<.2)/1000
            print('Sampled path %.1f m, below 0.2 m/s for %.2fs. Last speed %.2f m/s.'%
                  (travelled,idle,rows[-1]['speed_mps']))
    for key in ('ms','wall','simulation','stream','draw','gpu','main','present','render'):
        if key not in rows[0]:continue
        times=sorted(row[key] for row in rows if key not in ('gpu','main','present','render') or row[key]>0)
        if not times:continue
        print(key, 'p50 / p95 / p99 / max',' '.join(str(round(times[min(len(times)-1,int(len(times)*i))],2)) for i in (.50,.95,.99,1)))
    print('GPU samples above zero',sum(r['gpu']>0 for r in rows),'of',len(rows))
    total=sum(r[primary] for r in rows)
    print('Duration %.1fs. Average %.1f fps. %.2f%% of frames within 33.33 ms.'%(total/1000,len(rows)*1000/total,100*sum(r[primary]<=1000/30 for r in rows)/len(rows)))
    missed=[r for r in rows if r[primary]>1000/30]
    print(len(missed),'over budget,',sum(r[primary]>66.67 for r in missed),'over 66.67 ms')
    # A high average can conceal full seconds below the target. Report
    # consecutive misses as well as the worst moving span of 30 updates.
    consecutive=longest=0
    rolling=slowest=0.0
    for i,r in enumerate(rows):
        consecutive=consecutive+1 if r[primary]>1000/30 else 0
        longest=max(longest,consecutive)
        rolling+=r[primary]
        if i>=30:rolling-=rows[i-30][primary]
        if i>=29 and rolling>slowest:
            slowest=rolling
            end=i
    if slowest:
        print('Longest streak above 33.33 ms',longest)
        print('Slowest 30 consecutive updates %.2f ms (%.1f updates/s) near (%.1f, %.1f)'%(
            slowest,30000/slowest,rows[end]['east'],rows[end]['south']))
    worst=sorted(rows,key=lambda r:-r[primary])[:3]
    for r in worst:print('  {:.1f}ms at ({:.1f}, {:.1f}) queued {:.0f}, streaming {:.2f}ms, GPU {:.1f}ms'.format(r[primary],r['east'],r['south'],r['queue'],r['stream'],r['gpu']))
if (folder/'start.csv').exists():
    report('Drive, including the starting sample and its warmup',load('start')+load('trip'))
elif (folder/'run.txt').exists() and 'AMHERST uninterrupted offscreen 1920x1080 HUD=False vsync=0' in (folder/'run.txt').read_text():
    rows=load('trip')
    report('Offscreen 1920 x 1080, HUD off, unsynchronized, departure through stop',rows)
    # PondRoutes starts sample collection just after the departure shot and
    # navigation setup. The first interval reaches back across that work.
    if rows:
        print('First interval %.2f ms includes departure setup and capture. Kept in all totals.'%rows[0]['wall'])
        print('Subsequent intervals above 33.33 ms',sum(r['wall']>1000/30 for r in rows[1:]))
elif (folder/'run.txt').exists() and 'AMHERST window ride passed' in (folder/'run.txt').read_text():
    rows=load('trip')
    report('Native window, HUD on, departure through stop',rows)
    run=(folder/'run.txt').read_text()
    site=next((name for name in ['Amherst Books','Puffer’s Pond North Beach']
               if f'AMHERST driving to {name},' in run),None)
    if site:
        # Isolate streaming near the arrival. Recover distance from
        # consecutive positions so any time at a light remains in the sample.
        start=len(rows)-1
        meters=0
        while start>0 and meters<300:
            a,b=rows[start-1:start+1]
            meters+=math.hypot(b['east']-a['east'],b['south']-a['south'])
            start-=1
        assert meters>=300
        report(f'Final 300 m to {site}, including stops',rows[start:])
elif (folder/'run.txt').exists() and 'AMHERST failed windowed arrival' in (folder/'run.txt').read_text():
    report('FAILED arrival. Partial run only',load('trip'))
    sys.exit(1)
else:
    raise ValueError('Missing starting sample or window log')
if (folder/'beach.csv').exists():report('After arrival',load('beach'))
