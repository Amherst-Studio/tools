"""Read-only Gables/Hawthorn Eastbank replay gate, standard library only.
From project root run python3 -B scripts/field/hawthorn/timing.py [--control] [--window output/<focused>].
Exit 2 means missing/invalid evidence. Exit 1 means the 30 Hz ordinary drive budget was
exceeded. Exit 3 means ordinary wall checks passed but GPU coverage was incomplete.
Pre-drive and marked capture stalls are separate, explicitly reported costs.
No replay mode measures displayed FPS. The separate focused path tests paced HUD updates.
"""
import argparse, csv, hashlib, math, re, struct, sys
from pathlib import Path

BUDGET = 1000/30
CONTROL = 'f9a964b3fa89f600fb83fd8a6d2b183087ac32c3b9aec23043850cc69885023b'
GABLES = { # concatenated clock, replay CSVs in that order
    'clean':'32663cd6e63804cfe1a414823480ba61ae68e9288ce2144b19b53d7b0ade4fcf',
    'warm':'44ea17f63b5d7751e58922ad2f683bd8af96ffbf1ee048017a8e9cf7e2ae2fc8',
    'shots':'7319af23b29b220beb2dab888882b96f4d2a10d47c4873cec89783614fc86aad',
}
SHOTS = (42,116,150,158,165,171,176,189)

def check(yes, msg):
    if not yes:
        raise ValueError(msg)

def read(p):
    with p.open() as f:
        rows = [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
    check(len(rows)>1 and all(math.isfinite(v) for r in rows for v in r.values()), f'incomplete or invalid {p}')
    return rows

def stats(x):
    q = sorted(x)
    return (q[int(.95*len(q))], q[-1], sum(t>BUDGET for t in q))

def show(s):
    return f'{s[0]:.4f}/{s[1]:.4f}/{s[2]}'

def png(p):
    with p.open('rb') as f:
        hdr = f.read(24)
        f.seek(-8,2)
        end = f.read(4)
    check(hdr[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',hdr[16:])==(1920,1080)
          and end==b'IEND', f'incomplete or wrong-size image {p.name}')

def clock(p, mode, rows, controls):
    t = read(p/'clock.csv')
    n = len(rows)
    warm = mode=='warm'
    s, a = t[:-n], t[-n:]
    check((len(s)>50 and s[-1]['early']-s[49]['early']>=3.99) if warm else len(s)==50, 'settle length')
    check(all(not x['step'] and not x['png'] and not x['game'] and not x['resume'] for x in s), 'unexpected settle row')
    check(all(0<x['input']<=x['early']<=(x['game'] or x['early'])<=(x['resume'] or x['early'])
              <=x['late']<=x['begin']<=x['end']<=x['finish'] and x['thread']>0 for x in t), 'bad phase order')
    check(all(x['frame']+1==y['frame'] and x['finish']<=y['input'] and x['thread']<=y['thread']
              and x['gc']<=y['gc'] for x,y in zip(t,t[1:])), 'frame gap or non-monotonic clock')
    check(all(x['step']==i+1 and x['game']>0 and x['resume']>0 and x['frame']==rows[i]['rendered']
              and x['png'] in (0,1) for i,x in enumerate(a)), 'Update/clock mismatch')
    # Both timestamps are rounded to 100 ns. The first interval starts during
    # settle where no prior game timestamp exists, so independently sample early too.
    check(all(abs(1000*(a[i]['game']-a[i-1]['game'])-rows[i]['wall'])<.00021
              for i in range(1,n)), 'wall disagrees with game timestamps')
    check(0<=1000*(a[0]['game']-s[-1]['early'])-rows[0]['wall']<=1000*(s[-1]['late']-s[-1]['early'])+.001,
          'first wall does not start during last settle Update')
    cap = {i+1 for i,x in enumerate(a) if x['png']} # zero-based index of NEXT update
    marks = SHOTS if mode=='shots' else ()
    check(cap=={next(i+1 for i,c in enumerate(controls) if c['progress_m']>=m) for m in marks}
          and len(cap)==len(marks) and n not in cap, 'capture marker mismatch')
    expected = {'arrival.png'}|{f'drive-{m}.png' for m in marks} if marks else set()
    check({q.name for q in p.glob('*.png')}==expected,'missing or unexpected PNGs')
    for name in sorted(expected):
        png(p/name)
    settle = [1000*(y['early']-x['early']) for x,y in zip(s,s[1:])]
    prev = [s[-1]]+a[:-1]
    early = [1000*(y['early']-x['early']) for x,y in zip(prev,a)]
    # Resume→Late includes other work too. Keep all capture times visible and
    # reject any over-budget remainder outside that section even on capture frames.
    residual = [max(early[i],rows[i]['wall'])-1000*(prev[i]['late']-prev[i]['resume']) for i in cap]
    i = max((i for i in range(n) if i not in cap),key=lambda j:rows[j]['wall'])
    print(f"  settle {len(settle)} early intervals {show(stats(settle))}  GPU unavailable")
    print(f"  worst ordinary step {i+1} app {a[i]['game']:.4f}s  finish→input {1000*(a[i]['input']-prev[i]['finish']):.4f}"
          f"  GC +{a[i]['gc']-prev[i]['gc']:.0f}  stream {rows[i]['stream']:.3f}  simulation {rows[i]['simulation']:.3f}")
    if cap:
        print(f"  PNG-following wall {show(stats([rows[i]['wall'] for i in cap]))}  max outside Resume→Late {max(residual):.4f}")
    return cap,early,stats(settle),residual

def analyze(p, build, mode):
    window = mode=='window'
    print(p)
    log = (p/'game.log').read_text(errors='replace')
    check(f'/Amherst {build}.app/Contents/' in log, 'wrong application')
    check(not re.search(r'Shader error:|ERROR: Shader|Exception:|AMHERST failed|FilteredPaint fallback',log),'player errors')
    for text in [f'AMHERST Eastbank 4571 clockwise HUD={window}',
                 f'AMHERST device Apple M1 Pro Metal 1920x1080 offscreen={not window}',
                 'pipeline=ValleyHDRP', 'AMHERST scripted W A S D Space via Update and Motor, no guided ride']:
        check(log.count(text)==1,'missing or duplicate '+text)
    d = read(p/('trip.csv' if window else 'replay.csv'))
    c = read(p/'controls.csv')
    n = len(d)
    check(n==len(c) and f'AMHERST keyboard {n} updates' in log and 'brake=True stop=24' in log, 'incomplete drive')
    check(all(x['update']==i+1 for i,x in enumerate(c)) and all(x['space']==1 for x in c[-24:])
          and 189<c[-1]['progress_m']<201 and max(abs(x['cross_track_m']) for x in c)<1
          and min(x['edge_m'] for x in d)>0 and max(x['max_motor_nm'] for x in c)>100
          and max(x['max_brake_nm'] for x in c)>1500, 'controls or tracking mismatch')
    check(all(x['rendered']==d[0]['rendered']+i and x['wall']>0 and x['gpu']>=0 and x['present']>=0
              and x['focused'] in (0,1) for i,x in enumerate(d)), 'missing render or performance data')
    focus = sum(x['focused']==1 for x in d)
    front = re.search(r'AMHERST Eastbank frontage (\d+)',log)
    check(front and int(front[1])>=20, 'missing frontage proof')
    xy = [(x['east'],x['south']) for x in d]
    check(math.dist(xy[0],(660.318,-1045.383))<.1 and max(map(math.dist,xy,xy[1:]))<1.82
          and 671<xy[-1][0]<684 and -1043<xy[-1][1]<-1036,'wrong loop or position jump')
    if window:
        for text in ['AMHERST window departure 1920x1080 HUD=True focused=True','AMHERST window ride passed 1920x1080','AMHERST pace sync=']:
            check(text in log, 'missing '+text)
        check(not re.search(r'offscreen=True|AMHERST wheel replay|AMHERST drive clock',log)
              and not (p/'replay.csv').exists() and not (p/'clock.csv').exists(),'substitute offscreen/mixed trace')
        check(focus==n and all(abs(x['motion_ms']-min(66,x['wall']))<.002 for x in d), 'window focus or real-time motion')
        png(p/'arrival.png')
        print(f'  focused HUD window, {n} scripted updates, settle not instrumented, display presentation unknown')
        cap, early, settle, residual = set(), [], None, []
    else:
        for text in ['offscreen=True vsync=0','AMHERST offscreen physics replay 60 Hz fixed step, no frame-rate measurement',
                     'AMHERST wheel replay passed',f"AMHERST drive clock clean={mode!='shots'} warm={mode=='warm'} cpu=True"]:
            check(text in log, 'missing '+text)
        check(n==1633 and hashlib.sha256((p/'controls.csv').read_bytes()).hexdigest()==CONTROL,
              'controls or wheel response differ from Gables')
        check(all(abs(x['motion_ms']-1000/60)<.001 for x in d),'non-fixed simulation')
        if build=='Gables':
            check(hashlib.sha256((p/'clock.csv').read_bytes()+(p/'replay.csv').read_bytes()).hexdigest()==GABLES[mode],
                  'Gables reference has changed')
        cap,early,settle,residual = clock(p,mode,d,c)
    raw = stats([x['wall'] for x in d])
    results = {k:stats([x[k] for i,x in enumerate(d) if k!='wall' or i not in cap]) for k in ('wall','present','stream')}
    gpu = [x['gpu'] for x in d if x['gpu']>0]
    complete = len(gpu)==n
    if complete:
        results['gpu'] = stats(gpu)
        print(f'  GPU valid {n}/{n}')
    else:
        print(f'  GPU INSUFFICIENT {len(gpu)}/{n} positive, {n-len(gpu)} zeroes. No GPU percentile or peak comparison.'
              f' Observed over-budget readings {sum(t>BUDGET for t in gpu)}')
    if early:
        results['early'] = stats([v for i,v in enumerate(early) if i not in cap])
    print(f'  focused flags {focus}/{n}  all wall {show(raw)}  '+'  '.join(k+' '+show(v) for k,v in results.items()))
    fails = [k for k in ('wall','early','gpu','present') if k in results and results[k][2]]
    if not complete and any(v>BUDGET for v in gpu):
        fails.append('observed gpu')
    if any(v>BUDGET for v in residual):
        fails.append('outside PNG section')
    if fails:
        print('  OVER ORDINARY BUDGET',', '.join(fails))
    if settle:
        results['settle'] = settle
    return results, fails, [(x['east'],x['south'],x['yaw_deg'],x['speed_mps'],x['edge_m']) for x in d]

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--control',action='store_true',help='validate Gables only')
    ap.add_argument('--output',type=Path,default=Path('output'),help='directory containing the two sets of release folders')
    ap.add_argument('--window',type=Path,help='separate focused Hawthorn (Gables with --control) Eastbank trip')
    for mode in GABLES:
        ap.add_argument('--repeat-'+mode, action='append', type=Path, default=[],
                        help='additional Hawthorn run, retained alongside the original')
    args = ap.parse_args()
    extra = [(m,p) for m in GABLES for p in getattr(args,'repeat_'+m)]
    if args.control and extra:
        ap.error('--control cannot include Hawthorn repeats')
    if len({p.resolve() for m,p in extra})!=len(extra) or any(p.resolve()==(args.output/f'hawthorn-release-{m}').resolve() for m,p in extra):
        ap.error('repeats must be distinct recordings')
    print('1920×1080 offscreen RT, scripted 60 Hz physics, HUD off. Focus flag does not prove display.')
    print('Timings in ms as p95/max/count above 33⅓. Ordinary wall and early exclude only PNG-following intervals.')
    print('GPU samples may lag. present is CPU wait, not presentation. No mode measures displayed FPS.')
    failed = False
    insufficient = []
    base = {}
    for build in (['Gables'] if args.control else ['Gables','Hawthorn']):
        paths = [(m,args.output/f'{build.lower()}-release-{m}') for m in GABLES]
        if build=='Hawthorn':
            paths.extend(extra)
        for mode,p in paths:
            result,fails,poses = analyze(p,build,mode)
            if 'gpu' not in result:
                insufficient.append(str(p))
            failed |= bool(fails)
            if build=='Gables':
                base[mode]=result,poses
            else:
                before,old = base[mode]
                check(poses==old,'trajectory differs from Gables')
                print('  Hawthorn minus Gables p95/max/over-count  '+'  '.join(
                    f'{k} {v[0]-before[k][0]:+.4f}/{v[1]-before[k][1]:+.4f}/{v[2]-before[k][2]:+d}' for k,v in result.items() if k in before))
    print('Verified 1,633 identical keyboard and wheel samples per offscreen run, SHA256',CONTROL)
    if args.window:
        results,fails,_ = analyze(args.window,build,'window')
        failed |= bool(fails)
        if 'gpu' not in results:
            insufficient.append(str(args.window))
    else:
        print('No focused HUD window supplied. 1080p gameplay pacing unverified.')
    print(('FAIL' if failed else 'PASS')+' ordinary drive intervals and observed counters only. Settle and PNG costs are separate.')
    if insufficient:
        print('GPU evidence INSUFFICIENT in '+', '.join(insufficient)+'. No other run can substitute for those missing samples.')
    return 1 if failed else 3 if insufficient else 0

if __name__=='__main__':
    try:
        sys.exit(main())
    except (ValueError,OSError,TypeError,KeyError,IndexError,StopIteration,struct.error) as e:
        print('INVALID or incomplete evidence:',str(e) or type(e).__name__,file=sys.stderr)
        sys.exit(2)
