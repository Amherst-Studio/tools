"""Check actual Brookside captures with the shipped source version. No app or save access."""
from pathlib import Path
from hashlib import sha256
import re, json, struct
if not __debug__:
    raise SystemExit("Run without -O")
base=Path(__file__).resolve().parent
digest=lambda p:sha256(p.read_bytes()).hexdigest()
for key,expected in [('first','648904ed300e6cec83ddf179925949bee1b711cb3cbb222bdf4d02cb6c11d2f6'),
                     ('side','1a756ae0a08e6e92f21d2c8b453d3b7f70eee4d134bd2a9eaaeb2167a9259acf')]:
    manifest=base/(key+'.json')
    assert digest(manifest)==expected
    required={Path(k).name:v for k,v in json.loads(manifest.read_bytes()).items() if k.endswith('.cs')}
    assert {p.name:digest(p) for p in (base/key).iterdir()}==required
    print(key,len(required),'verified C# sources')
for n in ('GablesGarden.cs','SchoolBand.cs','Handling.cs'):
    assert digest(base/'side'/n)==digest(base/'first'/n)

def read(folder,needle,count):
    assert folder.resolve()==Path.cwd()/folder and folder.is_dir()
    log=(folder/'game.log').read_text()
    run=(folder/'run.txt').read_text().splitlines()
    assert run==[x for x in log.splitlines() if x.startswith('AMHERST')],folder
    assert '/Amherst LindenBrookside.app/Contents/Resources/Data/Managed' in log,folder
    assert not re.search(r'Shader error:|^ERROR: Shader|Exception:|AMHERST failed|AMHERST FilteredPaint fallback|AMHERST cast fault',log,re.I|re.M),folder
    assert 'Metal 1920x1080 offscreen='+str(folder.name!='brookside-release-pond') in log
    assert needle in log,folder
    files=sorted(folder.glob('*.png'))
    assert len(files)==count,(folder,len(files),count)
    for p in files:
        with p.open('rb') as f: head=f.read(24)
        assert head[:8]==bytes.fromhex('89504e470d0a1a0a') and struct.unpack('>II',head[16:24])==(1920,1080),p
    return len(files)
runs={
 'traffic':('AMHERST Pine Street traffic passed',3),
 'pond':('AMHERST both skips passed 5 and 7',10),
 'cast':('AMHERST cast passed 3 adults 2 vehicles 6 pairings',55),
 'stairs':('AMHERST Hawthorn walk passed samples=334',23),
 'strong':('AMHERST Strong drive passed coupe and GT',10),
 'ramp':('AMHERST Wildwood ramp drive passed raised=True',6),
 'cherry':('AMHERST wheel replay passed',7),
 'clean':('AMHERST drive clock clean=True warm=False',0),
 'warm':('AMHERST drive clock clean=True warm=True',0),
 'detail':('AMHERST wheel details',0),
 'crawl':('AMHERST wheel crawl entry',0),
 'homes':('AMHERST device',14),
 'school':('AMHERST device',5),
 'damp':('AMHERST Stroll damp active wet=1.000 rain=0.000',5),
 'middle':('AMHERST device',6),
 'mist':('AMHERST Stroll damp active wet=1.000 rain=0.000',6),
}
total=sum(read(Path('output/brookside-release-'+k),*v)for k,v in runs.items())
print(len(runs),'native runs,',total,'native captures at 1920 × 1080. Timing and strict image thresholds are checked separately.')
