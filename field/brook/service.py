"""Compare matched LindenPond and Brook 60 Hz Eastbank wheel replays, read-only.
Use no arguments for clean and warm or give two native output directories.
S-only means reverse input while moving forward, without Space. Count *all*
such inputs even with zero torque. Peak absolute RPM can confirm full lock
but cannot rule out one slipping wheel. Brake pressure proxy = peak Nm.
"""
import csv
import math
from pathlib import Path
from statistics import mean
import sys


def require(ok, why):
    if not ok:
        raise ValueError(why)


def p95(values):
    return sorted(values)[math.ceil(.95*len(values))-1]


def read(folder):
    def rows(file, keys):
        with (folder/file).open() as f:
            return [{k:float(r[k]) for k in keys.split()} for r in csv.DictReader(f)]
    keys=rows('controls.csv','update gas_key steer_key space contacts progress_m cross_track_m front_deg max_rpm max_motor_nm max_brake_nm')
    motion=rows('replay.csv','speed_mps edge_m yaw_deg east south motion_ms wall simulation')
    log=(folder/'game.log').read_text()
    require(len(keys)==len(motion)>24 and all(s in log for s in (
        'AMHERST wheel replay passed','AMHERST Eastbank frontage','brake=True stop=24')), 'Incomplete Eastbank wheel replay')
    for i,(r,m) in enumerate(zip(keys,motion),1):
        r.update(m)
        require(i==r['update'] and all(map(math.isfinite,r.values())) and
                abs(r['motion_ms']-1000/60)<.001 and r['gas_key'] in (-1,0,1)
                and r['space'] in (0,1) and 0<=r['max_rpm'] and 0<=r['max_brake_nm'], f'Bad sample {i}')
    return keys


def inspect(folder):
    data=read(folder)
    indices=[i for i,r in enumerate(data) if r['gas_key']==-1 and not r['space']]
    require(indices and indices[0]>0 and indices==list(range(indices[0],indices[-1]+1)), 'Expected single contiguous Eastbank S stop')
    start,end=indices[0],indices[-1]+1
    pre=data[start-1]
    service=data[start:end]
    moving=[r for r in service if r['speed_mps']>1]
    held=data[end:]
    require(len(moving)>=3 and len(held)>=24 and all(r['space']==1 and r['gas_key']==0 for r in held)
            and all(abs(r['speed_mps'])<.25 for r in held[-24:]),'Incomplete Space hold')
    # Reach the first stable stop. Projected lane distance avoids accumulating
    # position quantization error over many small displacements in the bend.
    stop=max([i+1 for i in range(start,len(data)) if abs(data[i]['speed_mps'])>=.25])
    distance=data[stop]['progress_m']-pre['progress_m']
    elapsed=sum(r['motion_ms'] for r in data[start:stop+1])/1000
    drift=max(abs(r['progress_m']-data[stop]['progress_m']) for r in data[stop:])
    torques=[r['max_brake_nm'] for r in moving]
    locked=[int(r['update']) for r in moving if r['max_rpm']<1]
    crawl=[r['speed_mps'] for r in service if r['speed_mps']<=1 and r['max_rpm']<1]
    yaw=max(abs((r['yaw_deg']-pre['yaw_deg']+180)%360-180) for r in data[start:])
    lateral=max(abs(r['cross_track_m']-pre['cross_track_m']) for r in data[start:])
    rise=max(b['speed_mps']-a['speed_mps'] for a,b in zip([pre]+service,service))
    print(f"{folder} S {start+1}–{end} speed {pre['speed_mps']:.3f}→{service[-1]['speed_mps']:.3f} m/s, Space {end+1}")
    print(f"  >1 m/s complete lock {len(locked)}/{len(moving)}, min peak RPM {min(r['max_rpm'] for r in moving):.2f}, zero brake {torques.count(0.)}, torque min/mean/max {min(torques):.1f}/{mean(torques):.1f}/{max(torques):.1f} Nm, p95 Δ {p95([abs(a-b) for a,b in zip(torques,torques[1:])]):.1f} Nm")
    print(f"  ≤1 m/s complete lock {len(crawl)} S samples, fastest {max(crawl,default=0):.3f} m/s")
    print(f"  stop {distance:.3f} m in {elapsed:.3f} simulated s, lateral {lateral:.3f} m, yaw {yaw:.3f}°, max speed rise {max(0,rise):.3f} m/s, drift {drift:.3f} m")
    print(f"  S p95 simulation {p95([r['simulation'] for r in service]):.3f} ms, p95 wall {p95([r['wall'] for r in service]):.3f} ms (diagnostic only)")
    require(all(r['contacts']==4 and r['max_motor_nm']==0 and r['edge_m']>0 for r in service),
            'Lost wheel contact, power under S or road departure')
    require(max(torques)>1500 and max(torques)<=1930 and min(r['speed_mps'] for r in service)>=0,
            'Service force or reverse before hold')
    require(rise<.05 and drift<.035 and service[-1]['speed_mps']<.55,'Unstable stop')
    return data[:start],len(locked),distance,elapsed,lateral,yaw


def compare(before,after):
    a,_,d,t,l,y=inspect(before)
    b,locked,D,T,L,Y=inspect(after)
    require(len(a)==len(b) and all(all(u[k]==v[k] for k in (
        'gas_key','steer_key','space','front_deg','progress_m','speed_mps','east','south'))
        for u,v in zip(a,b)), 'Approach differs before braking')
    print(f"  change {D-d:+.3f} m, {T-t:+.3f} simulated s")
    require(not locked, 'All-wheel lock with S and no Space above 1 m/s')
    require(abs(D-d)<.5 and abs(T-t)<.15 and L<=l+.15 and Y<=y+1, 'Stopping envelope or heading changed')
    print('  PASS matching approach, service braking, grounded wheels and stationary hold')


if __name__=='__main__':
    if len(sys.argv)==1:
        for suffix in ('clean','warm'):
            compare(Path('output/linden-pond-'+suffix),Path('output/brook-release-'+suffix))
    elif len(sys.argv)==3:
        compare(Path(sys.argv[1]),Path(sys.argv[2]))
    else:
        raise SystemExit(__doc__)
