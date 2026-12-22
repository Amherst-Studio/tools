"""Compare 1080p HUD runs on the same trip. No inference about displayed frames.
A CPU event takes place *after* the start of update i. Elapsed wall time for
that interval is stored in row i+1, not row i. GPU samples are asynchronous.
"""
import argparse, csv, json, math
from pathlib import Path
from statistics import median

def stats(values):
    ordered=sorted(values)
    return dict(n=len(values),median=round(median(ordered),3),
        p95=ordered[math.ceil(.95*len(ordered))-1],p99=ordered[math.ceil(.99*len(ordered))-1],
        peak=ordered[-1],over_33=sum(v>1000/30 for v in values),over_50=sum(v>50 for v in values))

routes={'library':'driving to North Amherst Library','pond':'driving to Puffer’s Pond',
        'books':'driving to Amherst Books','jones':'driving to Jones Library',
        'rotary':'window drive rotary to East Pleasant Street','henry':'window drive henry to Bridge Street',
        'southeast':'window drive southeast to South East Street','campus':'window drive garage to Campus Center Way'}

def read(name,route):
    folder=Path('output')/name
    log=(folder/'run.txt').read_text()
    assert 'window departure 1920x1080 HUD=True' in log and 'window ride passed 1920x1080' in log
    assert routes[route] in log, (name, 'expected '+route+' drive')
    with (folder/'trip.csv').open() as f:
        rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
    assert min(r['tiles'] for r in rows)>=48
    assert max(r['reads'] for r in rows)<=3
    def xyz(r):return r['east'],r['south']
    diff=[math.dist(xyz(a),xyz(b)) for a,b in zip(rows,rows[1:])]
    wall=[r['wall'] for r in rows]
    progress=[0.]
    for d in diff:progress.append(progress[-1]+d)
    samples={}
    for code,label in [(1,'retire'),(2,'attach'),(4,'raise'),(8,'lower'),(16,'collider'),(32,'horizon'),(0,'other')]:
        ids=[i for i,r in enumerate(rows[:-1]) if int(r['stream_events'])==code]
        if not ids:continue
        samples[label]={'stream_cpu_ms':stats([rows[i]['stream'] for i in ids]),
                        'update_ms':stats([wall[i+1] for i in ids])}
    assert sum(sample['stream_cpu_ms']['n'] for sample in samples.values())==len(rows)-1
    worst=sorted(range(1,len(rows)),key=lambda i:-wall[i])[:10]
    late=[dict(frame=i,m=round(progress[i],2),position=xyz(rows[i]),ms=wall[i],
               event=int(rows[i-1]['stream_events']),stream_ms=rows[i-1]['stream']) for i in worst]
    return dict(run=name,start=xyz(rows[0]),end=xyz(rows[-1]),distance_m=round(progress[-1],2),
        fps=round(1000*len(wall)/sum(wall),2),interval_ms=stats(wall),
        unfocused=sum(r['focused']==0 for r in rows),collections=int(rows[-1]['collections']-rows[0]['collections']),
        prefetch_hits=int(rows[-1]['prefetch_hits']-rows[0]['prefetch_hits']),
        prefetch_requests=int(rows[-1]['prefetch_requests']-rows[0]['prefetch_requests']),
        min_live=int(min(r['tiles'] for r in rows)),max_readers=int(max(r['reads'] for r in rows)),
        events=samples,worst=late,
        slowest_location=xyz(rows[worst[0]]),
        rendered_advance=int(rows[-1]['rendered']-rows[0]['rendered']))

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('runs',nargs='+')
parser.add_argument('--route',choices=routes,default='library')
parser.add_argument('--out',type=Path)
args=parser.parse_args()
out=args.out or Path('output', 'montague-study' if args.route=='library' else args.runs[-1])
tests=[read(name,args.route) for name in args.runs]
out.mkdir(parents=True,exist_ok=True)
for trial in tests:
    for at in ('start','end'):assert math.dist(trial[at],tests[0][at])<1
    assert abs(trial['distance_m']-tests[0]['distance_m'])<5
    print(trial['run'],trial['fps'],'fps',trial['interval_ms'],trial['collections'],'collections')
    print('attach cpu',trial['events']['attach']['stream_cpu_ms'],'next update',trial['events']['attach']['update_ms'])
if len(tests)>1:
    # Compare the worst location on each pass against *every* other pass.
    # Keep both endpoints and real metre positions rather than matching by
    # frame number, which shifts whenever the frame rate changes.
    with (out/'repeat.csv').open('w',newline='') as f:
        w=csv.writer(f)
        w.writerow(['worst_in','east','south','within_m','run','updates','peak_ms','over_33ms'])
        for trial in tests:
            with (Path('output')/trial['run']/'trip.csv').open() as source:
                trace=[(float(r['east']),float(r['south']),float(r['wall'])) for r in csv.DictReader(source)]
            for reference in tests:
                x,y=reference['slowest_location']
                near=[wall for a,b,wall in trace if (x-a)**2+(y-b)**2<=16**2]
                assert near,'Route missed '+str((x,y))
                w.writerow([reference['run'],x,y,16,trial['run'],len(near),max(near),sum(t>1000/30 for t in near)])
(out/'timings.json').write_text(json.dumps(tests,indent=2)+'\n')
