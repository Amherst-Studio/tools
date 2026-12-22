"""Compare real driving runs. Capture work before each missed update."""
import argparse
import csv
from itertools import groupby
from math import ceil,dist
from pathlib import Path

events={0:'steady',1:'retire',2:'attach',4:'promote',8:'demote',16:'collision',32:'horizon'}
limit=1000/30
def measure(folder):
    text=(folder/'run.txt').read_text()
    assert 'window departure 1920x1080 HUD=True' in text and 'window ride passed 1920x1080' in text
    with (folder/'trip.csv').open() as data:
        rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(data)]
    assert len(rows)>30 and all(r['wall']>0 for r in rows)
    points=[(r['east'],r['south']) for r in rows]
    metres=[0]
    elapsed=[0]
    late=[]
    last_event=None
    for i,r in enumerate(rows):
        elapsed.append(elapsed[-1]+r['wall'])
        if i:
            metres.append(metres[-1]+dist(points[i-1],points[i]))
            if rows[i-1]['stream_events']:last_event=i-1
        if r['wall']<=limit:continue
        prev=rows[i-1] if i else None
        phase=events[prev['stream_events']] if prev else 'initial'
        if prev and phase=='steady' and prev['queue']>0:phase='waiting'
        # Pending requests can be speculative or already finished. A GPU
        # sample can describe earlier work. Neither proves the stall's cause.
        late.append([folder.name,i,round(metres[i],1),*points[i],r['wall'],phase,
                     prev['stream'] if prev else '',prev['draw'] if prev else '',
                     int(prev['queue']) if prev else '',
                     int(prev['reads']) if prev and 'reads' in prev else '',
                     events[rows[last_event]['stream_events']] if last_event is not None else '',
                     i-last_event if last_event is not None else '',
                     r.get('gpu',''),
                     int(r['collections']-prev['collections']) if prev else 0])
    def p95(which):
        x=sorted(which)
        return x[ceil(.95*len(x))-1] if x else 0
    count=len(rows)
    longest=max((sum(1 for _ in g) for miss,g in groupby(rows,key=lambda r:r['wall']>limit) if miss),default=0)
    i=max(range(count-29),key=lambda n:elapsed[n+30]-elapsed[n])
    print(f'{folder.name}    {metres[-1]:.0f} m    {1000*count/elapsed[-1]:.1f} fps    {len(late)}/{count} late    '
          f'{sum(r["wall"]>2*limit for r in rows)} over 66.67 ms    {longest} consecutive late')
    print(f'  Slowest 30 updates took {elapsed[i+30]-elapsed[i]:.1f} ms, starting at {metres[i]:.1f} m.')
    print(f'  Late intervals after a tile upload {sum(r[6]=="attach" for r in late)}, '
          f'after a horizon update {sum(r[6]=="horizon" for r in late)}, '
          f'with no streaming event or tile queue {sum(r[6]=="steady" for r in late)}.')
    print(f'  Main thread p95. Streaming on upload frames {p95(r["stream"] for r in rows if r["stream_events"]==2):.3f} ms, '
          f'draw submission {p95(r["draw"] for r in rows):.3f} ms.')
    print(f'  Collection counter increase {int(rows[-1]["collections"]-rows[0]["collections"])}. '
          f'Late intervals coinciding with a collection {sum(r[-1]>0 for r in late)}, '
          f'of which {sum(r[-1]>0 and r[6]=="attach" for r in late)} followed a tile upload.')
    return late

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('keys',nargs='+')
    parser.add_argument('--csv',type=Path,help='Optional output path for individual late intervals')
    args=parser.parse_args()
    print('1920 × 1080 with HUD. Late intervals exceed 33.33 ms. Event timing alone does not identify a cause.')
    details=[]
    for key in args.keys:
        details.extend(measure(Path('output')/key))
    if args.csv:
        with args.csv.open('w',newline='') as output:
            writer=csv.writer(output)
            writer.writerow(['run','frame','metres','east','south','interval_ms','prior_event','prior_stream_ms','prior_draw_ms','prior_queue',
                             'prior_read_slots','last_stream_event','updates_since_event','asynchronous_gpu_ms','collections'])
            writer.writerows(details)
