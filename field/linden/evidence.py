"""QA evidence from the signed Linden builds. Run from the project root."""
from pathlib import Path
from hashlib import sha256
import csv, json, re, math
if not __debug__: raise RuntimeError('Use assertions')
src=Path('scripts/field/linden')
def verify(base, app, expected):
    p=Path('output')/base
    lines=(p/'game.log').read_text(errors='replace')
    assert f'/Amherst {app}.app/Contents/' in lines
    assert not re.search('AMHERST failed|Exception:|AMHERST cast fault|Shader error:|AMHERST FilteredPaint fallback',lines)
    assert 'Metal 1920x1080 offscreen='+str(app!='LindenPond') in lines
    assert all(s in lines for s in expected),base
    return p,lines
def bundle(build):
    code=json.loads((src/(build+'.json')).read_bytes())
    files=sorted((src/build).glob('*.cs'))
    assert len(files)==sum(k.endswith('.cs') for k in code)==16
    for f in files:
        assert sha256(f.read_bytes()).hexdigest()==code['Unity/Assets/Amherst/'+f.name]
    return code
a=bundle('first')
b=bundle('pond')
assert a.keys()==b.keys() and [k for k in a if a[k]!=b[k]]==['Unity/Assets/Amherst/PondSkips.cs']
p,log=verify('linden-pond-pond','LindenPond',[
    'AMHERST both skips passed 5 and 7','AMHERST pond skip tour passed',
    'AMHERST beach approach 41 steps around','AMHERST skip timing, retry, timeout and records passed'])
names='south aim flight score journal north complete'.split()
assert sorted(q.stem for q in p.glob('*.png'))==sorted('skip-'+n for n in names)
assert len({sha256(q.read_bytes()).digest() for q in p.glob('*.png')})==7
p,log=verify('linden-release-traffic','Linden',['AMHERST Pine Street traffic passed in both directions'])
with (p/'linden-traffic.csv').open() as f:
    rows=[{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
assert len(rows)==72
for sign in (1,-1):
    tr=[r for r in rows if r['step']==sign]
    assert [x['frame'] for x in tr]==list(range(36))
    roll=0
    for i,r in enumerate(tr):
        assert all(map(math.isfinite,r.values()))
        assert 1.04<r['side_m']<1.89 and 0<=r['station_error_m']<.009
        assert 0<=r['step_m']<.46 and 0<=r['yaw_delta_deg']<2.2
        # Unity Mono serializes single precision positions to seven significant
        # digits. At z = -2562 m the saved coordinates resolve to one mm.
        if i:
            prev=tr[i-1]
            d=math.hypot(r['x']-prev['x'],r['z']-prev['z'])
            assert d>.16 and abs(r['step_m']-d)<.0011
            roll+=d
        assert abs(roll-r['wheel_m'])<.001
    print('Pine Street',sign,'maximum yaw',max(r['yaw_delta_deg'] for r in tr))
for label,app in [('before','Hawthorn'),('release','Linden')]:
    p,log=verify('linden-'+label+'-cast',app,['AMHERST cast passed 3 adults 2 vehicles 6 pairings 12 gait tests 2 drives'])
    qa=json.loads((p/'review/coverage.json').read_text())
    for k,v in dict(seated=12,standing=6,strides=12,drives=2,rimChecks=2,doorContacts=2,faults=[],missing=[],wrongSize=[]).items():
        assert qa[k]==v,(k,v)
    verify('linden-'+label+'-cherry',app,['AMHERST wheel replay passed'])
assert (p/'wheel-coupe.png').is_file()
print('Linden actor and vehicle evidence intact. LindenPond both beaches and journal passed in a native window.')
