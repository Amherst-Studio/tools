"""Read completed Eastbank drives. Retain every sample including offscreen capture stalls."""
import csv,math,re,sys
from pathlib import Path

def read(path):
    with path.open() as f:
        return [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]

def check(folder):
    p=Path(folder)
    log=(p/'game.log').read_text(errors='replace')
    assert not re.search('Shader error:|ERROR: Shader|Exception:|AMHERST failed',log)
    replay='AMHERST wheel replay passed' in log
    assert f'AMHERST Eastbank 4571 clockwise HUD={not replay}' in log
    assert f'Metal 1920x1080 offscreen={replay}' in log
    assert 'AMHERST scripted W A S D Space via Update and Motor, no guided ride' in log
    assert int(re.search(r'AMHERST Eastbank frontage (\d+)',log)[1])>=20
    rows=read(p/('replay.csv' if replay else 'trip.csv'))
    c=read(p/'controls.csv')
    n=len(rows)
    assert n==len(c) and f'AMHERST keyboard {n} updates' in log
    assert all(row['update']==i+1 for i,row in enumerate(c))
    assert min(r['edge_m'] for r in rows)>0 and max(abs(r['cross_track_m']) for r in c)<1
    assert max(r['max_motor_nm'] for r in c)>0 and max(r['max_brake_nm'] for r in c)>0
    assert all(r['space']==1 for r in c[-20:]) and 189<c[-1]['progress_m']<201
    assert min(r['gas_key'] for r in c)<0<max(r['gas_key'] for r in c)
    assert max(abs(r['front_deg']) for r in c)>2
    # Check the actual lane and direction around the loop independently of
    # the driver's reported progress. All locations are game east/south metres.
    xy=[(r['east'],r['south']) for r in rows]
    assert math.dist(xy[0],(660.318,-1045.383))<.1
    assert max(math.dist(a,b) for a,b in zip(xy,xy[1:]))<1.82
    last=-1
    for target in ((651.2,-1087.6),(682.8,-1106.8),(715.1,-1073.6),
                   (710.6,-1056.7),(701.3,-1046.4),(694.4,-1042.5)):
        i=min(range(n),key=lambda k:math.dist(xy[k],target))
        assert i>last and math.dist(xy[i],target)<1.85,(target,xy[i])
        last=i
    assert 671<xy[-1][0]<684 and -1043<xy[-1][1]<-1036
    front=[i for i,(x,z) in enumerate(xy) if -1056<=z<=-1041 and 693<x<711]
    assert len(front)>=20 and all(rows[i]['speed_mps']>=6.7 and c[i]['contacts']==4 for i in front)
    assert (p/'arrival.png').stat().st_size>0
    wall=[r['wall'] for r in rows]
    assert all(math.isfinite(t) and t>0 for t in wall)
    if replay:
        assert 'offscreen=True vsync=0' in log
        assert max(abs(r['motion_ms']-1000/60) for r in rows)<.001
        after=set()
        for m in (42,116,150,158,165,171,176,189):
            assert (p/f'drive-{m}.png').stat().st_size>0
            after.add(next(i+1 for i,r in enumerate(c) if r['progress_m']>=m))
        print('1920x1080 offscreen 60 Hz fixed step, HUD off. No gameplay timing claim.')
        print('Long intervals immediately after PNG capture:',sum(wall[i]>1000/30 for i in after))
    else:
        assert 'AMHERST window ride passed 1920x1080' in log and 'AMHERST pace sync=' in log
        assert 'AMHERST window departure 1920x1080 HUD=True focused=True' in log
        assert all(r['focused']==1 and abs(r['motion_ms']-min(66,r['wall']))<.002 for r in rows)
        assert rows[-1]['rendered']-rows[0]['rendered']==n-1
        print('1920x1080 HUD, paced scripted keyboard drive, focused updates/s',round(1000*n/sum(wall),2))
    print('Frontage samples',len(front),'minimum speed m/s',min(rows[i]['speed_mps'] for i in front))
    print('Wall intervals above 33.33 / 50 ms:',sum(t>1000/30 for t in wall),sum(t>50 for t in wall))
    for k in ['wall','gpu','stream']:
        x=sorted(r[k] for r in rows if r[k]>0)
        print(k,len(x),'p50/p95/p99/max ms',*[round(x[min(len(x)-1,int(len(x)*q))],3) for q in (.5,.95,.99,1)] if x else ['unavailable'])
if __name__=='__main__':
    for path in sys.argv[1:]:
        check(path)
