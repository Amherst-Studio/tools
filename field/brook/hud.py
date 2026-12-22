"""Check two paced 1080p HUD drives from the signed Brookside build. No launch."""
import csv, math, subprocess, sys
from pathlib import Path
if not __debug__:raise SystemExit('enable assertions')

def check(key):
    d=Path('output')/key
    assert d.resolve()==Path.cwd()/d
    text=(d/'game.log').read_text()
    assert '/Amherst LindenBrookside.app/Contents/Resources/Data/Managed' in text
    assert 'offscreen=False' in text
    assert (d/'run.txt').read_text().splitlines()==[s for s in text.splitlines() if s.startswith('AMHERST')]
    assert (d/'arrival.png').is_file()
    subprocess.run([sys.executable,'-IB','scripts/field/east/drive.py',d],check=True)
    with (d/'trip.csv').open() as f: rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
    assert all(r['focused']==1 and r['wall']>0 and r['gpu']>0 and math.isfinite(r['gpu']) for r in rows)
    slow=[i for i,r in enumerate(rows) if r['wall']>1000/30]
    worst=max(range(len(rows)),key=lambda i:rows[i]['wall'])
    print(key,len(rows),'updates, slowest row',worst+1, {k:rows[worst][k]for k in ['east','south','wall','present','gpu','stream','simulation']})
    print('First and last misses',[(i+1,rows[i]['east'],rows[i]['south']) for i in sorted(set(slow[:1]+slow[-1:]))],flush=True)
    return not slow and all(r['gpu']<=1000/30 for r in rows)

results=[check(k) for k in ('brookside-window','brookside-repeat')]
if not all(results):raise SystemExit('At least one paced drive missed the 30 Hz budget')
