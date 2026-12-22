"""Check optional -wheelDetails output. Give its folder and the ordinary Brook clean replay."""
import csv
import math
import re
import statistics
import sys
from pathlib import Path


def require(ok, why):
    if not ok:
        raise ValueError(why)


def rows(folder, file):
    with (folder/file).open() as f:
        return [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]


def check(folder, reference):
    log=(folder/'game.log').read_text()
    keys=rows(folder,'controls.csv')
    replay=rows(folder,'replay.csv')
    wheels=rows(folder,'wheels.csv')
    n=len(keys)
    require(len(replay)==n>24 and len(wheels)==4*n and 'AMHERST wheel replay passed' in log
            and 'AMHERST Eastbank frontage' in log and f'AMHERST wheel details {4*n} samples' in log,
            'Need complete Eastbank wheel diagnostics')
    require(all(r['space']==1 and abs(p['speed_mps'])<.25 for r,p in zip(keys[-24:],replay[-24:])),
            'Full stationary hold required')
    crawl=re.search(r'AMHERST wheel crawl entry ([0-9.]+)',log)
    if crawl:
        # Only the approach after station 180 is intentionally different.
        cut=next(i for i,k in enumerate(keys,1) if k['progress_m']>=180)
        require(keys[:cut]==rows(reference,'controls.csv')[:cut], 'Earlier controls changed')
        require(1.75<=float(crawl[1])<=3.5, 'Low approach speed')
    else:
        require((folder/'controls.csv').read_bytes()==(reference/'controls.csv').read_bytes(),
                'Ordinary controls no longer match')
    stops=[]
    for i,(key,pose) in enumerate(zip(keys,replay)):
        group=wheels[4*i:4*i+4]
        require(key['update']==i+1 and abs(pose['motion_ms']-1000/60)<.001 and
                all(r['update']==i+1 and r['wheel']==j for j,r in enumerate(group)), f'Ordering at update {i+1}')
        require(sum(r['grounded'] for r in group)==key['contacts'] and
                abs(key['front_deg']-group[0]['steer_deg'])<.0006, f'Ground or steering at {i+1}')
        for k,v in [('max_rpm','rpm'),('max_motor_nm','motor_nm'),('max_brake_nm','brake_nm')]:
            require(abs(key[k]-max(abs(r[v]) for r in group))<.0055,f'Bad {k} at {i+1}')
        for r in group:
            require(abs(r['speed_mps']-pose['speed_mps'])<.0006 and 0<r['radius_m']<1,
                    f'Wheel/body timing at update {i+1}')
            for field in ('load_n','road_mps','forward_slip','side_slip'):
                require(math.isfinite(r[field]) if r['hit'] else math.isnan(r[field]),
                        f'Contact validity at {i+1}/{r["wheel"]}')
        # Brakes can release fully during ABS modulation. Never filter on torque.
        if key['gas_key']==-1 and key['space']==0:
            require(all(r['grounded']==r['hit']==1 and r['motor_nm']==0 for r in group),
                    f'Contact or power while braking at {i+1}')
            stops.append(i)
    require(stops and keys[stops[-1]+1]['space']==1, 'Need S stop immediately before Space')
    first=stops[-1]
    while first>0 and keys[first-1]['gas_key']==-1 and not keys[first-1]['space']:
        first-=1
    require(first>0 and (not crawl or abs(replay[first-1]['speed_mps']-float(crawl[1]))<.001),
            'Final approach speed disagrees')
    stable=max(i for i,r in enumerate(replay) if abs(r['speed_mps'])>=.25)+1
    distance=keys[stable]['progress_m']-keys[first-1]['progress_m']
    print(f"Final S entry {replay[first-1]['speed_mps']:.3f} m/s, stop {distance:.3f} m in {(stable-first+1)/60:.3f} simulated s")
    locks=0
    for j,tag in enumerate(('front right','front left','rear right','rear left')):
        samples=[wheels[i*4+j] for i in stops]
        moving=[r for r in samples if r['speed_mps']>1]
        require(moving and all(abs(r['road_mps'])>.1 for r in moving), f'No moving contact on {tag}')
        locked=sum(abs(r['rpm'])<1 for r in moving)
        locks+=locked
        slow=[r['speed_mps'] for r in samples if r['speed_mps']<=1 and abs(r['rpm'])<1]
        torque=[r['brake_nm'] for r in moving]
        # Kinematic slip uses signed contact velocity. Unity's slip is reported separately.
        slip=[1-r['rpm']*math.pi*r['radius_m']/30/r['road_mps'] for r in moving]
        native=max(abs(r['forward_slip']) for r in moving)
        print(f'{tag}: lock above 1 m/s {locked}/{len(moving)}, crawl {len(slow)} at ≤{max(slow,default=0):.3f} m/s, '
              f'brake {min(torque):.1f}–{max(torque):.1f} Nm ({torque.count(0.)} released), '
              f'kinematic slip median/max {statistics.median(slip):.3f}/{max(slip):.3f}, peak absolute WheelHit slip {native:.3f}')
    require(not locks,'One or more individual wheels locked above 1 m/s')
    print('PASS all measured wheel samples. Between-update behavior remains unobserved.')


if __name__=='__main__':
    if len(sys.argv)!=3:
        raise SystemExit(__doc__)
    check(*map(Path,sys.argv[1:]))
