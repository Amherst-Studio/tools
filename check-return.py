"""Compare matched drives in both directions. No camera warps or paused frames."""
import csv
import math
from pathlib import Path
from statistics import mean
import sys

def quant(data,f):
    return sorted(data)[math.ceil(len(data)*f)-1]

def stats(region,series):
    def column(name):return [r[name] for r in series]
    wall=column('wall')
    print(f'  {region:11} {len(wall):5d} {1000/mean(wall):5.1f}  '
          f'{quant(wall,.99):5.2f} {max(wall):6.2f}   '
          f'{sum(t>100/3 for t in wall):3d} {sum(t>200/3 for t in wall):3d}    '
          f'{quant(column("gpu"),.95):5.2f}    {quant(column("draw"),.95):4.2f}    '
          f'{quant(column("stream"),.95):4.2f}     {mean(column("loop_faces")):6.0f}')

print('Each trip covers Cherry Lane, Emily Lane, the Sheerman loop and home.')
print('Native 1920 x 1080. Times in ms. Late counts exceed 33.33 and 66.67 ms.')
print('Faces is the mean upper bound for Cherry island and house meshes')
print('intersecting the camera frustum. It is not a hardware triangle count.')
print('  Section      Frames fps   p99    max    late       GPU95   draw95  tile95   Faces')
for name in sys.argv[1:]:
    folder=Path('output')/name
    log=(folder/'run.txt').read_text()
    assert all(x in log for x in ('Cherry and Emily via Sheerman','window departure 1920x1080 HUD=True','window ride passed 1920x1080'))
    with (folder/'trip.csv').open() as src:
        rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(src)]
    assert all(r['wall']>0 and r['focused']==1 for r in rows)
    assert all(0<=r['reads']<=3 and 9<=r['tiles']<=49 for r in rows)
    assert all(0<=r['loop_faces']<=205610 for r in rows)
    def dist(r,x,z):return math.hypot(r['east']-x,r['south']-z)
    assert all(dist(r,660,-1045)<2 for r in [rows[0],rows[-1]])
    assert 1420<sum(dist(b,a['east'],a['south']) for a,b in zip(rows,rows[1:]))<1430
    tip=min(range(len(rows)),key=lambda j:dist(rows[j],391,-1279))
    assert dist(rows[tip],391,-1279)<6
    print(name)
    stats('All',rows)
    for label,part in [('Leaving',rows[:tip]),('Homeward',rows[tip:])]:
        bend=[r for r in part if dist(r,578,-1123)<=16]
        assert len(bend)>60
        stats(label,bend)
print('Leaving and Homeward include only frames within 16 m of the original hitch.')
