"""Compare two normal-speed native window trips, with the same endpoints."""
import csv
import math
import sys
from pathlib import Path

def read(path):
    folder = Path('output',path)
    log = (folder/'run.txt').read_text()
    for text in ['window departure 1920x1080 HUD=True', 'window ride passed 1920x1080']:
        assert text in log, (path, text)
    with (folder/'trip.csv').open() as source:
        rows = [{k:float(v) for k,v in r.items()} for r in csv.DictReader(source)]
    assert len(rows)>300 and all(r['wall']>0 for r in rows)
    return rows

def quantile(vals,q):
    return sorted(vals)[math.ceil(len(vals)*q)-1]

def point(row):
    return row['east'],row['south']

def report(name,data):
    wall=[r['wall'] for r in data]
    stream=[r['stream'] for r in data]
    dist=sum(math.dist(point(a),point(b)) for a,b in zip(data,data[1:]))
    # The recorded wall interval ends at Update entry. Attribute the NEXT
    # interval to a tile event, rather than assigning the preceding stall.
    boundary=[j for j in range(1,len(data)-1)
              if tuple(math.floor(c/144) for c in point(data[j]))!=
                 tuple(math.floor(c/144) for c in point(data[j-1]))]
    # Compare a common time window after crossings rather than equal frame
    # counts or queue > 0. Different schedulers empty their queues differently.
    crossing=set()
    for start in boundary:
        elapsed=0
        for i in range(start+1,len(data)):
            if elapsed>=500:break
            crossing.add(i)
            elapsed+=wall[i]
    assert crossing
    late=lambda values:sum(t>1000/30 for t in values)
    frames=[wall[i] for i in crossing]
    print(f'{name}   {len(data):,} frames   {dist:.1f} m   {sum(wall)/1000:.2f} s')
    print(f'  Average {len(wall)*1000/sum(wall):.1f} fps. {100*(1-late(wall)/len(wall)):.2f}% within 33.33 ms. {late(wall)} missed.')
    print(f'  Frames over 66.67 ms {sum(t>1000/15 for t in wall)}. Longest {max(wall):.2f} ms.')
    print(f'  Frame p95 / p99 {quantile(wall,.95):.2f} / {quantile(wall,.99):.2f} ms.')
    print(f'  Streaming, street lookup and road controls p99 / max {quantile(stream,.99):.3f} / {max(stream):.3f} ms.')
    print(f'  Over 4 ms {sum(t>4 for t in stream)} times, over 8 ms {sum(t>8 for t in stream)} times. Total {sum(stream):.0f} ms.')
    print(f'  {len(boundary)} crossings. First 500 ms after each, {late(frames)}/{len(frames)} frames late, p95 {quantile(frames,.95):.2f} ms.')
    print(f'  Collections {int(data[-1]["collections"]-data[0]["collections"])}, unfocused updates {sum(not r["focused"] for r in data)}.')
    return dist

before,after=map(read,sys.argv[1:3])
for j in [0,-1]:
    assert math.dist(point(before[j]),point(after[j]))<1.5
a=report(sys.argv[1],before)
b=report(sys.argv[2],after)
assert abs(a-b)<.005*a
assert all(0<=r['reads']<=3 and 9<=r['tiles']<=49 and 0<=r['detail_pages']<=r['tiles'] for r in after)
assert all(int(r['stream_events'])&3!=3 for r in after)
assert all(int(r['stream_events'])==32 for r in after if int(r['stream_events'])&32)
assert after[-1]['tiles']==49 and after[-1]['queue']==0
assert after[-1]['prefetch_hits']>after[0]['prefetch_hits']
print('New stream')
print('  Peak tile jobs',int(max(r['reads'] for r in after)))
print('  Tiles at arrival',int(after[-1]['tiles']))
print('  Full-resolution road pages',int(min(r['detail_pages'] for r in after)),'to',int(max(r['detail_pages'] for r in after)))
print('  Speculative reads requested / carried across boundaries',*(int(after[-1][k]-after[0][k]) for k in ['prefetch_requests','prefetch_hits']))
for flag,name in [(1,'Retire'),(2,'Attach'),(4,'Promote'),(8,'Demote'),(16,'Enable collision'),(32,'Update hills')]:
    times=[r['stream'] for r in after if int(r['stream_events'])&flag]
    if times:print(f'  {name} {len(times)} times. Streaming p95 / max {quantile(times,.95):.2f} / {max(times):.2f} ms.')
