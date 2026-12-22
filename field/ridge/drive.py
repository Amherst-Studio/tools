"""Read completed site 63 drives. Retain every sample including offscreen capture stalls."""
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
    assert f'AMHERST Ridge site 63 northbound HUD={not replay}' in log
    assert f'Metal 1920x1080 offscreen={replay}' in log
    assert 'AMHERST scripted W A S D Space via Update and Motor, no guided ride' in log
    assert int(re.search(r'AMHERST Ridge frontage (\d+)',log)[1])>=12
    rows=read(p/('replay.csv' if replay else 'trip.csv'))
    c=read(p/'controls.csv')
    n=len(rows)
    assert n==len(c) and f'AMHERST keyboard {n} updates' in log
    assert all(row['update']==i+1 for i,row in enumerate(c))
    assert min(r['edge_m'] for r in rows)>0 and max(abs(r['cross_track_m']) for r in c)<1
    assert max(r['max_motor_nm'] for r in c)>0 and max(r['max_brake_nm'] for r in c)>0
    assert all(r['space']==1 for r in c[-20:]) and 128<c[-1]['progress_m']<147
    assert rows[0]['south']>-1270 and rows[-1]['south']<-1380
    front=[i for i,r in enumerate(rows) if -1350<=r['south']<=-1330 and 453<=r['east']<=465]
    assert len(front)>=12 and all(rows[i]['speed_mps']>=8 and c[i]['contacts']==4 for i in front)
    assert (p/'arrival.png').stat().st_size>0
    wall=[r['wall'] for r in rows]
    assert all(math.isfinite(t) and t>0 for t in wall)
    if replay:
        assert 'offscreen=True vsync=0' in log
        assert max(abs(r['motion_ms']-1000/60) for r in rows)<.001
        after=set()
        for m in (36,53,65,73,79,95):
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
