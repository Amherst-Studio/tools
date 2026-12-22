"""Package native traces as compact, offline data for Amherst-Rooflines.html."""
from pathlib import Path
from statistics import median
import csv,math,json

def trip(key,title,name):
    folder=Path('output')/('rooflines-'+key)
    log=(folder/'run.txt').read_text()
    assert 'Metal 1920x1080 offscreen=False vsync=1' in log
    assert 'window departure 1920x1080 HUD=True' in log and 'window ride passed 1920x1080' in log
    ranges=[[]]
    position=None
    distance=0
    wall=[]
    with (folder/'trip.csv').open() as src:
        for row in csv.DictReader(src):
            p=(float(row['east']),float(row['south']))
            if position is not None:distance+=math.dist(position,p)
            position=p
            if distance>=len(ranges)*25:ranges.append([])
            assert int(distance//25)==len(ranges)-1
            t=float(row['wall'])
            assert t>0 and int(row['focused'])==1
            wall.append(t)
            ranges[-1].append(t)
    bins=[[round(median(block),3),max(block),len(block)] for block in ranges]
    assert sum(b[2] for b in bins)==len(wall) and max(b[1] for b in bins)==max(wall)
    return dict(title=title,name=name,frames=len(wall),distance=round(distance,2),max=max(wall),
            rate=round(len(wall)*1000/sum(wall),3),late=sum(ms>1000/30 for ms in wall),bins=bins)
data=dict(changes=json.loads(Path('output/houseline-v3/differences.json').read_text()),runs=[
    trip('pond','Puffer’s Pond','Cherry Lane to Puffer’s Pond'),
    trip('henry','Henry Street','Henry Street to Bridge Street'),
    trip('rotary','East Pleasant','East Pleasant Street through the roundabout')])
for d in data['runs']:print(d['name'],d['frames'],len(d['bins']),'sections')
Path('output/houseline-study/readings.js').write_text('window.amherstMeasurements='+json.dumps(data,separators=(',',':'))+'\n')
