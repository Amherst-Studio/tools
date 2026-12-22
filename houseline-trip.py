"""Check matching native-window runs. Face counts estimate the visible
residential geometry before GPU culling, excluding custom buildings."""
import csv,sys,math,json
from pathlib import Path
from statistics import mean
def read(folder):
    p=Path('output')/folder
    log=(p/'run.txt').read_text()
    assert 'window departure 1920x1080 HUD=True' in log and 'window ride passed 1920x1080' in log
    assert 'Metal 1920x1080 offscreen=False vsync=1' in log
    with (p/'trip.csv').open() as src:
        rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(src)]
    assert all(row['focused'] and row['wall']>0 and 48<=row['tiles']<=49 and row['reads']<=3 for row in rows)
    assert rows[-1]['rendered']-rows[0]['rendered']==len(rows)-1
    xy=[(r['east'],r['south']) for r in rows]
    length=sum(math.dist(a,b) for a,b in zip(xy,xy[1:]))
    def percentile(key,q):
        return round(sorted(r[key] for r in rows)[math.ceil(q*len(rows))-1],3)
    stats=dict(run=folder,metres=round(length,1),start=xy[0],end=xy[-1],updates=len(rows),
        rate=round(1000/mean(r['wall'] for r in rows),2),late=sum(r['wall']>1000/30 for r in rows),
        worst_ms=percentile('wall',1),p95_ms=percentile('wall',.95),draw_p95=percentile('draw',.95),
        stream_peak=percentile('stream',1),gpu_p95=percentile('gpu',.95))
    if 'home_faces' in rows[0]:
        assert all(0<=r['distance_inside']<=r['distance_homes'] and r['home_faces']>=0 for r in rows)
        for key in ('full_homes','distance_homes','distance_inside','home_faces','reference_faces'):
            stats['mean_'+key]=round(mean(r[key] for r in rows),1)
        # Negative values are informative when the new distant buildings
        # add more geometry than the savings on nearby street blocks.
        stats['fewer_percent']=round(100*(1-sum(r['home_faces'] for r in rows)/sum(r['reference_faces'] for r in rows)),1)
        stats['frames_with_extra_geometry']=sum(r['home_faces']>r['reference_faces'] for r in rows)
    return stats
out=[]
for pair in sys.argv[1:]:
    group=[read(p) for p in pair.split(',')]
    for r in group:
        assert all(math.dist(group[0][pt],r[pt])<1 for pt in ['start','end'])
        assert abs(group[0]['metres']-r['metres'])<5
        print(r['run'],r['metres'],'m',r['rate'],'updates/s',r['late'],'over 33.33 ms',r['worst_ms'],'ms worst',r.get('fewer_percent','—'),'percent fewer house faces')
        out.append(r)
assert out
Path('output/houseline-study/trips.json').write_text(json.dumps(out,indent=2)+'\n')
