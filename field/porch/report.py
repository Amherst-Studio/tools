"""Read-only diagnostic for -driveClock. Classify frame intervals, including PNGs, without inferring presented FPS."""
import csv,hashlib,re,sys
from pathlib import Path

def rows(path):
    with path.open() as f:return [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]

def check(ok,why):
    if not ok:raise ValueError(why)

def report(p):
    log=(p/'game.log').read_text(errors='replace')
    check(not re.search('Shader error:|ERROR: Shader|Exception:|AMHERST failed|FilteredPaint fallback',log),'player error')
    for text in ['AMHERST Eastbank 4571 clockwise HUD=False','Metal 1920x1080 offscreen=True vsync=0','AMHERST wheel replay passed','AMHERST drive clock clean=']:
        check(text in log,text)
    clean='drive clock clean=True' in log
    ctrl=p/'controls.csv'
    sha=hashlib.sha256(ctrl.read_bytes()).hexdigest()
    equal=sha=='f9a964b3fa89f600fb83fd8a6d2b183087ac32c3b9aec23043850cc69885023b'
    r=rows(p/'replay.csv')
    c=rows(ctrl)
    t=rows(p/'clock.csv')
    active=[x for x in t if x['step']]
    n=len(r)
    check(n==len(active)==len(c) and n>1,'step count')
    check(all(int(a['step'])==i+1==c[i]['update'] and abs(r[i]['motion_ms']-1000/60)<.001 for i,a in enumerate(active)),'step mismatch')
    check(max(abs(x['cross_track_m']) for x in c)<1 and min(x['edge_m'] for x in r)>0,'tracking')
    check(sum(a['png'] for a in t)==(0 if clean else 8) and len(list(p.glob('*.png')))==(0 if clean else 9),'image count')
    print(p, 'fixed-step, HUD off. Commands + wheel response equivalent to Eastbank release:',equal,sha[:12])
    print('Clock start/first drive/last drive (app s)',t[0]['early'],active[0]['game'],active[-1]['game'],'warmup frames',len(t)-n)
    print('Missing timestamps', {k:sum(a[k]<=0 for a in active) for k in ('input','late','begin','end','finish','thread')})
    print('Over 33.33 ms all/capture',sum(a['wall']>1000/30 for a in r),sum(a['png'] for a in active))
    print('GPU p95/max ms', sorted(x['gpu'] for x in r)[int(n*.95)],max(x['gpu'] for x in r))
    candidates=[]
    for prev,cur in zip(t,t[1:]):
        i=int(cur['step'])-1
        wall=(cur['early']-prev['early'])*1000
        if i>=0:
            check(abs(r[i]['wall']-(cur['game']-(prev['game'] or prev['early']))*1000)<.3 or i==0,'game timestamps diverged')
        candidates.append((wall,prev,cur))
    print('Update-to-update phase spans in ms (previous frame through following input/early update):')
    for wall,prev,cur in sorted(candidates,key=lambda x:-x[0]):
        if wall<18:break
        i=int(cur['step'])-1
        cpu=round((cur['thread']-prev['thread'])*1000,2) if cur['thread']>0 else None
        points=[('early',prev['early'])]+[(k,prev[k]) for k in ['game','resume','late','begin','end','finish']]+[('input',cur['input']),('next',cur['early'])]
        valid=[]
        for key,timestamp in points:
            if timestamp>=prev['early'] and timestamp<=cur['early'] and (not valid or valid[-1][1]<=timestamp):
                valid.append((key,timestamp))
        spans=[(a+'→'+b,round((end-start)*1000,2)) for (a,start),(b,end) in zip(valid,valid[1:])]
        print('step',i+1,'frame',int(cur['frame']),'app',round(cur['early'],3),'drive',round(cur['early']-active[0]['game'],3),'PNG' if prev['png'] else 'ordinary','wall',round(wall,2),'CPU',cpu,'GCΔ',int(cur['gc']-prev['gc']),*sorted(spans,key=lambda x:-x[1])[:3])
    check(equal,'control trace differs; do not use as an identical replay comparison')
if __name__=='__main__':
    for folder in sys.argv[1:]:report(Path(folder))
