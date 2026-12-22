"""From repo root, --control replays the 25 historical warnings, or supply the Linden prefix."""
from pathlib import Path
import csv, sys, hashlib, struct, zlib, re, subprocess

if not __debug__: raise SystemExit("Assertions required")
control = Path('output/hawthorn-release-stairs')
guard = Path('scripts/field/hawthorn/walk/verify.py')
shots = (10,20,36,37,85,93)
old_ticks = (8,9,10,11,12,18,19,20,21,22,23,24,32,33,34,35,36,37,38,39,40,80,85,92,93)
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(guard) == '41d95018454883de558951fd2626a9111faf7ff4c4d697cefd8b6393ba35521d'
assert sha(control/'hawthorn-walk.csv') == '58ba298a9e3a391fe90a2c830d7fe7d1ae1ccdaf7a56dd1379b1a1ea9311134c'

def png(path):
    b = path.read_bytes()
    assert b[:8] == b'\x89PNG\r\n\x1a\n' and b[12:16]==b'IHDR' and struct.unpack_from('>II',b,16)==(1920,1080),path
    offset=8
    stream=bytearray()
    while offset<len(b):
        size=struct.unpack_from('>I',b,offset)[0]
        end=offset+8+size
        tag=b[offset+4:offset+8]
        assert struct.unpack_from('>I',b,end)[0]==zlib.crc32(b[offset+4:end]),path
        if tag==b'IDAT': stream.extend(b[offset+8:end])
        offset=end+4
    assert offset==len(b) and tag==b'IEND' and b[24]==8 and b[25] in (2,6) and b[28]==0,path
    decoded=zlib.decompress(stream)
    assert len(decoded)==1080*(1+1920*(3 if b[25]==2 else 4)),path
    return hashlib.sha256(decoded).digest()

def support(q): return min(float(q['heelToeL']),float(q['heelToeR']))

def verify(where, app, previous=None):
    subprocess.run([sys.executable,'-IB',str(guard),str(where)], check=True)
    log=(where/'game.log').read_text()
    run=(where/'run.txt').read_text()
    assert '/Amherst '+app+'.app/Contents/Resources/Data/Managed' in log,where
    assert re.search(r'^AMHERST device .* Metal 1920x1080 offscreen=True .*ValleyHDRP', run, re.M),where
    assert not re.search(r'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback',log,re.M),where
    with (where/'hawthorn-walk.csv').open() as f:
        rows=list(csv.DictReader(f))
    flags=[(q['route'],int(q['tick'])) for q in rows if not -.025<=support(q)<=.10]
    mark='AMHERST Hawthorn walk passed samples=334 shots=17 '
    summary=[s for s in log.splitlines() if s.startswith(mark)]
    assert len(summary)==1 and summary[0] in run,where
    assert summary[0].endswith('framing=0 contactFlags='+str(len(flags))+(' soleShots=6' if previous else '')),summary
    names=['hawthorn-'+q['shot']+'.png' for q in rows if q['shot']]
    assert len(names)==len(set(names))==17
    if previous:
        names+=['hawthorn-sole-%03d.png'%i for i in shots]
    assert len(set(png(where/name) for name in names))==len(names),where
    assert len(rows)==334 and all(q['route']==('front' if i<221 else 'rear') for i,q in enumerate(rows))
    if previous is None:
        assert flags==[('rear',i) for i in old_ticks] and support(rows[221+36])==-.13278
        print('Hawthorn control matched',len(flags),'known warnings. Worst rear tick 36 = -132.78 mm.',flush=True)
        return rows
    assert rows[0].keys()==previous[0].keys()
    for old,q in zip(previous,rows):
        for col in q:
            if col in ('heelToeL','heelToeR','shoe'): continue
            assert old[col]==q[col],(q['route'],q['tick'],col,old[col],q[col])
    for i in shots:
        a,b=previous[221+i],rows[221+i]
        print(f"rear {i:03} support mm {1000*support(a):.2f} -> {1000*support(b):.2f}, shoe shift {1080*(float(b['shoe'])-float(a['shoe'])):+.1f}px")
    for route in ('front','rear'):
        tile=[q for q in rows if q['route']==route]
        print(route,'support mm',tuple(round(f(map(support,tile))*1000,2) for f in (min,max)),
              'peak vertical screen step (shoe, head) px',tuple(round(1080*max(abs(float(a[c])-float(b[c])) for a,b in zip(tile,tile[1:])),2) for c in ('shoe','head')))
    assert not flags,flags
    print('Linden 334/334 original paths, framing, 17 original + 6 new native shots, zero supporting-foot warnings. Check actual silhouettes for visible contacts.')

prior=verify(control,'Hawthorn')
target=sys.argv[1] if len(sys.argv)>1 else 'output/linden-release'
revision=sys.argv[2] if len(sys.argv)>2 else 'Linden'
assert revision in ('Linden','LindenBrook','LindenBrookside')
if target!='--control': verify(Path(target+'-stairs'),revision,prior)
