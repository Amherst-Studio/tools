"""Read existing Eastbank clean/warm captures only. Use from project root.
Both builds face the same strict per-interval budget. Historical results never
change the candidate's status. Exit 1 for a target overrun, 2 invalid evidence,
3 missing GPU coverage, 4 changed trace with --strict-inputs, 0 all gates met.
Use --control to target LindenPond only. No game launch, file writes or FPS claims.
"""
import argparse
import csv
import hashlib
import math
from pathlib import Path
import re
import sys

LIMIT = 1000/30
CONTROL = 'edbf0185b90cfea1434d6c11eee273989e969069d493e869f074916692ef4086'
LINDEN_POND = {  # SHA-256 of original clock + replay, both CSVs concatenated
    'clean': '401816a47b63fd814809796031773332c80a2c0bfc71d54b28b1dd6e92a27fea',
    'warm': 'f2ff2ff1e7d7bbe89a59fd4e4b60a71dca43699f87e47093253868b8c2d2f7d0',
}
KEYS = ('gas_key','steer_key','space')
WHEELS = ('front_deg','contacts','max_rpm','max_motor_nm','max_brake_nm')
POSE = ('east','south','yaw_deg','speed_mps','edge_m')
STATIONS = ((651.2,-1087.6),(682.8,-1106.8),(715.1,-1073.6),
            (710.6,-1056.7),(701.3,-1046.4),(694.4,-1042.5))


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def table(p):
    with p.open() as f:
        records = [{k:float(v) for k,v in x.items()} for x in csv.DictReader(f)]
    require(len(records)>1 and all(math.isfinite(v) for r in records for v in r.values()),'invalid csv '+str(p))
    return records


def stat(values):
    v=sorted(values)
    return v[int(.95*len(v))],v[-1],sum(x>LIMIT for x in v)


def show(s):
    return f'{s[0]:.4f}/{s[1]:.4f}/{s[2]}'


def route(d,c):
    # Same clockwise checkpoints and frontage checks as field/east/drive.py,
    # independent of whether revised controller samples are byte-identical.
    n=len(d)
    require(n==len(c) and n>=24 and all(r['update']==i+1 for i,r in enumerate(c)), 'controls missing')
    require(all(r['gas_key'] in (-1,0,1) and r['steer_key'] in (-1,0,1) and r['space'] in (0,1)
                and r['contacts'] in range(5) and abs(r['cross_track_m'])<1 for r in c), 'bad keys, tires or tracking')
    require(all(r['space']==1 for r in c[-24:]) and min(x['edge_m'] for x in d)>0
            and 189<c[-1]['progress_m']<201 and max(abs(x['front_deg']) for x in c)>2
            and max(r['max_rpm'] for r in c)>50, 'steering, RPM, lane or stop')
    moving=[r for x,r in zip(d,c) if x['speed_mps']>1]
    require(moving and sum(r['contacts']>=3 for r in moving)>=.98*len(moving)
            and any(r['gas_key']>0 and r['max_motor_nm']>100 for r in moving)
            and any(r['gas_key']<0 and r['max_brake_nm']>1500 for r in moving), 'wheel contact, power or braking')
    xy=[(x['east'],x['south']) for x in d]
    require(math.dist(xy[0],(660.318,-1045.383))<.1 and max(map(math.dist,xy,xy[1:]))<1.82
            and 671<xy[-1][0]<684 and -1043<xy[-1][1]<-1036, 'wrong loop or position jump')
    last=-1
    for target in STATIONS:
        i=min(range(n),key=lambda j:math.dist(xy[j],target))
        require(i>last and math.dist(xy[i],target)<1.85,'wrong course at '+str(target))
        last=i
    front=[i for i,(x,z) in enumerate(xy) if -1056<=z<=-1041 and 693<x<711]
    require(len(front)>=20 and all(d[i]['speed_mps']>=6.7 and c[i]['contacts']==4 for i in front),'frontage at speed')


def intervals(p,mode,d):
    t=table(p/'clock.csv')
    n=len(d)
    s,a=t[:-n],t[-n:]
    require((len(s)>50 and s[-1]['early']-s[49]['early']>=3.99) if mode=='warm' else len(s)==50,'settle length')
    require(all(not r['step'] and not r['game'] and not r['resume'] for r in s),'invalid settle rows')
    require(all(0<r['input']<=r['early']<=(r['game'] or r['early'])<=(r['resume'] or r['early'])
                <=r['late']<=r['begin']<=r['end']<=r['finish'] and r['thread']>0 and r['png']==0 for r in t),'clock order or PNG')
    require(all(y['frame']==x['frame']+1 and x['finish']<=y['input'] and x['gc']<=y['gc']
                and x['thread']<=y['thread'] for x,y in zip(t,t[1:])), 'clock gap')
    require(all(r['step']==i+1 and r['game']>0 and r['resume']>0 and r['frame']==d[i]['rendered']
                for i,r in enumerate(a)), 'step or rendered frame mismatch')
    # Clock times are rounded to 100 ns. The final pre-drive game stamp is unavailable.
    require(all(abs(1000*(a[i]['game']-a[i-1]['game'])-d[i]['wall'])<.00021 for i in range(1,n)),
            'wall differs from actual Update starts')
    require(0<=1000*(a[0]['game']-s[-1]['early'])-d[0]['wall']<=1000*(s[-1]['late']-s[-1]['early'])+.001,
            'first wall falls outside final settling Update')
    prev=[s[-1]]+a[:-1]
    settle=stat(1000*(y['early']-x['early']) for x,y in zip(s,s[1:]))
    early=[1000*(y['early']-x['early']) for x,y in zip(prev,a)]
    print(f'  pre-drive {len(s)-1} early intervals {show(settle)}, no pre-drive GPU data')
    selected=[i for i,r in enumerate(d) if max(early[i],r['wall'],r['present'],r['gpu'])>LIMIT]
    if not selected:
        selected=[max(range(n),key=lambda i:d[i]['wall'])]
    for i in selected:
        x,y,r=prev[i],a[i],d[i]
        gpu=f"{r['gpu']:.3f}" if r['gpu']>0 else 'n/a'
        print(f"  step {i+1} app {y['early']:.5f}s at {r['east']},{r['south']} wall {r['wall']:.4f} early {early[i]:.4f}"
              f" finish→input {1000*(y['input']-x['finish']):.3f} CPU {1000*(y['thread']-x['thread']):.3f}"
              f" GC +{y['gc']-x['gc']:.0f} stream {r['stream']:.3f} sim {r['simulation']:.3f}"
              f" GPU {gpu} presentWait {r['present']:.3f}")
    promotions(d,a)
    return stat(early),settle


def promotions(d,a):
    # Repaint runs during the Update for row i. Its elapsed interval ends
    # at row i+1, not i. StreamEvents flag 4 records a 512→1024 promotion.
    # Verify the unique tile entering the unchanged 185 m range using the
    # recorded track and streaming ring; +/- .008 m accounts for CSV rounding.
    def gap(r,key):
        return math.hypot(*(max(0,abs(r[k]-(144*t+72))-72) for k,t in zip(('east','south'),key)))
    hits=[i for i,r in enumerate(d) if int(r['stream_events'])&4]
    require(len(hits)==2 and all(0<i<len(d)-1 for i in hits),'missing/extra full terrain promotions')
    require(all(r['tiles']==49 and r['detail_pages']==9+sum(i>=j for j in hits)
                and r['stream_events']==(4 if i in hits else 0) and 0<=r['reads']<=3 and r['queue']==0
                for i,r in enumerate(d)),'changed active ring, coverage or streaming events')
    for i,key in zip(hits,((6,-7),(5,-6))):
        row=d[i]
        cx,cz=math.floor(row['east']/144),math.floor(row['south']/144)
        ring=((x,z) for x in range(cx-3,cx+4) for z in range(cz-3,cz+4))
        crossed=[k for k in ring if gap(d[i-1],k)>=184.992 and gap(row,k)<=185.008]
        require(crossed==[key],f'wrong 185 m transition {crossed} at step {i+1}')
        cpu=(a[i+1]['thread']-a[i]['thread'])*1000
        elapsed=(a[i+1]['early']-a[i]['early'])*1000
        # CPU counter covers the full interval. It is an upper bound on
        # CPU inside Stream, not evidence of a specific I/O or GPU stall.
        non_cpu=max(0,row['stream']-cpu-.001)
        print(f"  promotion {key} step {i+1} stream {row['stream']:.3f}, next wall {d[i+1]['wall']:.4f},"
              f" enclosing early {elapsed:.4f}, thread CPU {cpu:.3f}, minimum off-CPU in stream {non_cpu:.3f},"
              f" GC +{a[i+1]['gc']-a[i]['gc']:.0f}")


def read_run(p,build,mode):
    print(p)
    log=(p/'game.log').read_text(errors='replace')
    require(f'/Amherst {build}.app/Contents/' in log, 'wrong app')
    require(not re.search(r'Shader error:|ERROR: Shader|Exception:|AMHERST failed|FilteredPaint fallback',log),'player error')
    for line in ('AMHERST Eastbank 4571 clockwise HUD=False','AMHERST scripted W A S D Space via Update and Motor, no guided ride',
                 'AMHERST device Apple M1 Pro Metal 1920x1080 offscreen=True vsync=0 pipeline=ValleyHDRP',
                 'AMHERST offscreen physics replay 60 Hz fixed step, no frame-rate measurement',
                 f"AMHERST drive clock clean=True warm={mode=='warm'} cpu=True",'AMHERST wheel replay passed'):
        require(log.count(line)==1,'missing/duplicated '+line)
    require(not any(p.glob('*.png')) and not (p/'trip.csv').exists(), 'wrong capture mode')
    d,c=table(p/'replay.csv'),table(p/'controls.csv')
    n=len(d)
    digest=hashlib.sha256((p/'controls.csv').read_bytes()).hexdigest()
    if build=='LindenPond':
        require(n==1631 and digest==CONTROL and hashlib.sha256((p/'clock.csv').read_bytes()+
                (p/'replay.csv').read_bytes()).hexdigest()==LINDEN_POND[mode], 'historical recording changed')
    front=re.search(r'AMHERST Eastbank frontage (\d+)',log)
    require(front and int(front[1])>=20 and f'AMHERST keyboard {n} updates' in log
            and 'brake=True stop=24' in log, 'incomplete Eastbank drive')
    require(all(x['wall']>0 and x['gpu']>=0 and x['present']>=0 and x['focused'] in (0,1)
                and abs(x['motion_ms']-1000/60)<.001 for x in d),'drive data or simulation step')
    route(d,c)
    verify_braking(d,c)
    result={k:stat(r[k] for r in d) for k in ('wall','present','stream')}
    result['early'],result['settle']=intervals(p,mode,d)
    gpu=[r['gpu'] for r in d if r['gpu']>0]
    if len(gpu)==n:
        result['gpu']=stat(gpu)
        print(f'  GPU valid {n}/{n}')
    else:
        print(f'  GPU INSUFFICIENT {len(gpu)}/{n} positive, {n-len(gpu)} missing, {sum(g>LIMIT for g in gpu)} observed over budget')
    issues=[k for k in ('wall','early','present') if result[k][2]]
    if any(g>LIMIT for g in gpu):
        issues.append('gpu')
    print(f"  {n} samples, focus {sum(r['focused']==1 for r in d)}, controls {digest[:16]}, "
          f"progress {c[-1]['progress_m']:.3f}m, peak {max(r['speed_mps'] for r in d):.3f}m/s")
    print('  '+'  '.join(f'{k} {show(v)}' for k,v in result.items() if k!='settle'))
    print('  interval gate',('FAIL '+','.join(issues)) if issues else ('GPU INSUFFICIENT' if len(gpu)!=n else 'PASS'))
    return result,issues,d,c,digest


def at_stations(d,c):
    # Register to each metre of the same road, rather than equating timestamps
    # across different controllers. Ignore repeated progress at a held stop.
    i=1
    for metre in range(1,190):
        while i<len(c) and c[i]['progress_m']<metre:
            i+=1
        require(i<len(c) and c[i-1]['progress_m']<metre,'cannot interpolate course')
        f=(metre-c[i-1]['progress_m'])/(c[i]['progress_m']-c[i-1]['progress_m'])
        yield tuple(d[i-1][k]+(d[i][k]-d[i-1][k])*f for k in ('east','south','speed_mps'))


def pedal(c):
    return next(i for i,r in enumerate(c) if r['gas_key']<0)


def verify_braking(d,c):
    first=pedal(c)
    hold=next(i for i,r in enumerate(c) if r['space'])
    require(first==1563 and first<hold and all(r['gas_key']==-1 and not r['space'] for r in c[first:hold])
            and all(r['space'] and not r['gas_key'] for r in c[hold:])
            and all(not r['steer_key'] for r in c[first:]),'unexpected approach, braking or hold command')
    require(all(abs(r['speed_mps'])<.25 for r in d[-24:]),'vehicle still moving in held stop')
    locked=[i for i in range(first,hold) if d[i]['speed_mps']>1 and c[i]['max_rpm']<1]
    print(f"  S at {first+1}, hold at {hold+1}, all wheels under 1 rpm while above 1 m/s on {len(locked)} braking updates")


def compare(old,new,label):
    before,_,d0,c0,sha0=old
    after,_,d,c,sha=new
    def changes(x,y,fields):
        return sum(any(r[k]!=s[k] for k in fields) for r,s in zip(x,y))
    keys,wheels,pose=changes(c0,c,KEYS),changes(c0,c,WHEELS),changes(d0,d,POSE)
    brake=pedal(c0)
    require(brake==pedal(c) and c[:brake]==c0[:brake] and not changes(d[:brake],d0[:brake],POSE)
            and not changes(c[:brake+1],c0[:brake+1],KEYS), 'motion or control change before commanded brake')
    print(f'  Verified {brake} identical approach steps through steering, wheels, contacts, progress and poses.')
    exact=sha==sha0 and not pose
    print(f'  {label} '+('IDENTICAL keys, wheels and poses' if exact else
          f'CHANGED after brake command. Of {min(len(c),len(c0))} paired steps, keys {keys}, wheels {wheels}, poses {pose} differ, count delta {len(c)-len(c0):+d}'))
    pairs=list(zip(at_stations(d0,c0),at_stations(d,c)))
    distances=sorted(math.dist(a[:2],b[:2]) for a,b in pairs)
    print(f'  189 matched metres. Position difference p95/max {distances[int(len(distances)*.95)]:.4f}/{distances[-1]:.4f}m'
          f'  speed absolute difference max {max(abs(a[2]-b[2]) for a,b in pairs):.4f}m/s')
    print('  delta p95/max/over-count  '+'  '.join(
          f'{k} {v[0]-before[k][0]:+.4f}/{v[1]-before[k][1]:+.4f}/{v[2]-before[k][2]:+d}'
          for k,v in after.items() if k in before))
    return exact


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--control',action='store_true')
    ap.add_argument('--side',action='store_true',help='check the Brookside release')
    ap.add_argument('--strict-inputs',action='store_true',help='reject even coherent handling changes')
    ap.add_argument('--output',type=Path,default=Path('output'))
    for mode in LINDEN_POND:
        ap.add_argument('--repeat-'+mode,type=Path,action='append',default=[])
    args=ap.parse_args()
    modes=list(LINDEN_POND)
    extra=[(m,p) for m in modes for p in getattr(args,'repeat_'+m)]
    require(not (args.control and extra),'no LindenBrook repeats with --control')
    require(not (args.control and args.side),'choose a single target')
    prefix,app=('brookside-release','LindenBrookside') if args.side else ('brook-release','LindenBrook')
    paths=[(m,args.output/f'{prefix}-{m}') for m in modes]+extra
    require(len(set(p.resolve() for m,p in paths))==len(paths),'duplicate path')
    print('M1 Pro Metal 1920×1080 offscreen. HUD off, fixed 60 Hz physics. Focus flags do not prove presentation.')
    print('ms p95/max/count >33⅓. present is CPU wait. GPU timestamps may lag. No display rate measured.')
    base={m:read_run(args.output/f'linden-pond-{m}','LindenPond',m) for m in modes}
    all_runs=list(base.values())
    exact=True
    if not args.control:
        all_runs=[]
        for m,p in paths:
            result=read_run(p,app,m)
            exact &= compare(base[m],result,app+' minus LindenPond')
            all_runs.append(result)
    for other in all_runs[1:]:
        if other[4]!=all_runs[0][4] or any(x[k]!=y[k] for x,y in zip(other[2],all_runs[0][2]) for k in POSE):
            raise ValueError('clean/warm/repeat produce different controls or poses')
    print(('LindenPond' if args.control else app)+' status (settle tracked separately)')
    insufficient=any('gpu' not in r[0] for r in all_runs)
    if insufficient:
        print('GPU evidence INSUFFICIENT for at least one target run')
    if any(r[1] for r in all_runs):
        print('FAIL ordinary 30 Hz budget')
        return 1
    if insufficient:
        return 3
    if not exact and args.strict_inputs:
        print('Nonidentical trace under --strict-inputs')
        return 4
    print('PASS sampled 30 Hz budget only')
    return 0


if __name__=='__main__':
    try:
        sys.exit(main())
    except (OSError,KeyError,TypeError,ValueError,IndexError,StopIteration) as exc:
        print('INVALID evidence:',exc,file=sys.stderr)
        sys.exit(2)
