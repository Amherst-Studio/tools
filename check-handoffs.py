"""Check a continuous native trip, including frames spent replacing the tile ring."""
import csv
from itertools import groupby
from math import dist, floor
from pathlib import Path
import sys


def check(name):
    folder = Path('output') / name
    with (folder / 'trip.csv').open() as source:
        trace = [{k: float(v) for k, v in row.items()} for row in csv.DictReader(source)]
    assert 'window ride passed 1920x1080' in (folder / 'run.txt').read_text()
    assert trace[0]['tiles'] == trace[-1]['tiles'] == 49
    assert not trace[0]['queue'] and not trace[-1]['queue']
    def pos(i):
        return trace[i]['east'], trace[i]['south']
    def grid(i):
        return tuple(floor(v / 144) for v in pos(i))
    def event(i):
        return int(trace[i]['stream_events'])

    times, path = [0.], [0.]
    updates = []
    for i in range(1,len(trace)):
        r, prev = trace[i], trace[i-1]
        times.append(times[-1]+r['wall'])
        path.append(path[-1]+dist(pos(i-1),pos(i)))
        assert event(i) in (0,1,2,4,8,16,32), ('combined uploads',name,i)
        assert r['tiles']-prev['tiles'] == {1:-1,2:1}.get(event(i),0), ('tile count',i)
        assert 0 <= r['reads'] <= 3 and 0 <= r['detail_pages'] <= r['tiles'] <= 49
        if event(i)==32:
            assert not r['queue'] and r['tiles']==49
        if event(i) in (1,2):
            updates.append(i)

    # On a fast reversal several requests can be superseded. Group by
    # outstanding work instead of rounding the car's position to a cell.
    spans = []
    for busy, indices in groupby(range(len(trace)), key=lambda i:bool(trace[i]['queue']) or event(i) in (1,2)):
        if not busy:
            continue
        steps=list(indices)
        i, j = steps[0], steps[-1]
        start, end = grid(i-1), grid(j)
        finish = j+1
        assert finish<len(trace) and trace[j]['tiles']==49
        counts = [sum(event(k)==v for k in steps) for v in (1,2)]
        assert counts[0]==counts[1] and counts[0]>0
        took = times[finish]-times[i]
        # The CSV field "wall" records the preceding interval. To associate
        # a visible stall with a submission, look at the next update.
        late = sum(trace[k+1]['wall']>1000/30 for k in steps)
        spans.append((i, round(path[i],1),start,end,*counts,
                      min(int(trace[k]['tiles']) for k in steps),round(took,1),
                      round(path[finish]-path[i],2),late,round(max(trace[k+1]['wall'] for k in steps),2)))
    assert spans and sum(row[4]+row[5] for row in spans)==len(updates)
    # In the delayed-publication test each boundary must retain every
    # outgoing tile for eight moving updates, before the first retirement.
    delayed=(folder/'run.txt').read_text().count('AMHERST delayed 8 updates with 49 live tiles')
    if delayed:
        assert delayed==len(spans)
        for start,*_ in spans:
            assert all(trace[k]['tiles']==49 and trace[k]['queue'] and event(k)==0
                       for k in range(start,start+8)),(name,start)
            assert path[start+8]-path[start]>.1
        assert min(r['tiles'] for r in trace)>=48
        print(f'  Held 49 tiles through {delayed} delays of 8 moving updates each.')
    with (folder/'handoffs.csv').open('w',newline='') as dest:
        out = csv.writer(dest)
        out.writerow(['start_frame','at_m','from_cell','to_cell','removed','attached','min_live','duration_ms',
                      'travel_m','late_frames','max_wall_ms'])
        out.writerows(spans)
    print(f'{name}  {len(spans)} tile changes over {path[-1]:.0f} m')
    print(f'  {sum(row[5] for row in spans)} replacements. At least {min(row[6] for row in spans)} of 49 tiles active.')
    print(f'  Longest change {max(row[7] for row in spans):.1f} ms. Furthest travel before completion {max(row[8] for row in spans):.2f} m.')
    print(f'  Late updates during changes {sum(row[9] for row in spans)}. Worst interval {max(row[10] for row in spans):.2f} ms.')
    hills=[i for i in range(len(trace)) if event(i)==32]
    if hills:
        print(f'  {len(hills)} separate horizon uploads, {sum(trace[i+1]["wall"]>1000/30 for i in hills if i+1<len(trace))} followed by a late frame.')
    # An independent look at the location of the original three long frames.
    close=[r['wall'] for i,r in enumerate(trace) if dist(pos(i),(578,-1123))<=16]
    if close:
        print(f'  Within 16 m of the Cherry bend, {len(close)} frames. Peak {max(close):.2f} ms. {sum(v>1000/15 for v in close)} over 66.67 ms.')


for directory in sys.argv[1:]:
    check(directory)
