"""Read only. python3 -B scripts/field/hearth/analyze.py output/{lookout-replay,hearth-replay}
Metal samples may lag the monotonic Update clock by several frames.
"""
import csv, math, re, sys
from pathlib import Path


def check(value, reason):
    if not value:
        raise ValueError(reason)


def rows(path):
    with path.open() as f:
        return [{k: float(v) for k, v in r.items()} for r in csv.DictReader(f)]


def describe(values):
    x = sorted(values)
    if not x:
        return 'unavailable'
    return '/'.join(f'{x[min(len(x)-1,int(len(x)*q))]:.2f}' for q in (.5,.95,.99,1))


def analyze(p):
    log = next(f for f in (p/'game.log', p/'run.txt') if f.exists()).read_text(errors='replace')
    check(not re.search('AMHERST failed|Exception:|ERROR: Shader|Shader error:',log), 'player error')
    replay = 'AMHERST offscreen physics replay 60 Hz fixed step' in log
    keys = 'AMHERST scripted W A S D Space via Update and Motor, no guided ride' in log
    target = 'offscreen=True vsync=0' if replay else 'offscreen=False'
    check(re.search('AMHERST device .*Metal 1920x1080 '+target, log), 'unexpected camera or mode')
    data = rows(p/('replay.csv' if replay else 'trip.csv'))
    n = len(data)
    wall = [r['wall'] for r in data]
    check(n>1 and all(math.isfinite(t) and t>0 for t in wall), 'invalid wall samples')
    gpu = [r['gpu'] for r in data if r['gpu']>0]
    focused = sum(r['focused']==1 for r in data)
    count = int(data[-1]['rendered'] - data[0]['rendered'])
    if keys:
        c = rows(p/'controls.csv')
        check(n==len(c) and all(r['update']==i+1 for i,r in enumerate(c)), 'controls misalignment')
        check(f'AMHERST keyboard {n} updates' in log, 'missing keyboard result')
        print(re.search(r'AMHERST keyboard .*', log)[0])
    if replay:
        check(keys and 'AMHERST wheel replay passed' in log, 'incomplete wheel replay')
        check(max(abs(r['motion_ms']-1000/60) for r in data)<.001, 'non-fixed step')
        print('1920×1080 offscreen, HUD disabled, fixed 60 Hz scripted physics. GPU diagnostics only.')
        # CaptureView + PNG encode executes AFTER the sample crossing each threshold.
        # Keep every sample. Mark following Update intervals for context only.
        checkpoints = [int(f.stem.split('-')[1]) for f in p.glob('drive-*.png')]
        after = {next(i+1 for i,r in enumerate(c) if r['progress_m']>=m) for m in checkpoints}
        slow = {i for i,t in enumerate(wall) if t>1000/30}
        print(f'Intervals over 33⅓ ms immediately after checkpoint captures {len(after&slow)}/{len(slow)}, {len(after)} captures')
    else:
        check('AMHERST window departure 1920x1080 HUD=True focused=True' in log
              and 'AMHERST window ride passed 1920x1080' in log, 'unverified window or incomplete ride')
        check(focused==n and count==n-1 and 'AMHERST pace sync=' in log, 'focus, frame count or pacing issue')
        check(max(abs(r['motion_ms']-min(66,r['wall'])) for r in data)<.002, 'motion clock diverged')
        print('1920×1080 focused HUD window, '+('scripted keyboard physics' if keys else 'guided drive'))
        elapsed = sum(wall)/1000
        print(f'{elapsed:.3f} s, {n/elapsed:.2f} updates/s, separate display presentation not instrumented')
        if abs(sum(r['ms'] for r in data)/sum(wall)-1)>.01:
            print('Warning: Unity delta sum differs from elapsed by >1%')
    print(f'{n} updates, {focused} focused, {count} render advances')
    print('All samples p50/p95/p99/max ms: wall',describe(wall),'GPU',describe(gpu),
          f'({len(gpu)} positive)','stream',describe(r['stream'] for r in data))
    print('Wall >33⅓ / >50 ms:',sum(t>1000/30 for t in wall),sum(t>50 for t in wall),
          'GPU >33⅓ ms:',sum(t>1000/30 for t in gpu))


if __name__ == '__main__':
    if not sys.argv[1:]:
        raise SystemExit(__doc__)
    for folder in sys.argv[1:]:
        print(folder)
        analyze(Path(folder))
