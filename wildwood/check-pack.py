"""Compare a native Wildwood release with the immutable Grove world."""
from pathlib import Path
import argparse, hashlib, json, struct, subprocess, zlib
from filecmp import cmp

if not __debug__: raise RuntimeError('Assertions must be enabled')
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--player',type=Path)
args=ap.parse_args()
assets=Path('Unity/Assets')
grove=Path('.source-versions/grove-release-01')/assets
page=Path('StreamingAssets/Amherst')
sha=lambda b:hashlib.sha256(b).hexdigest()
def inventory(d):
    return {p.relative_to(d) for sub in ('Resources','StreamingAssets') for p in (d/sub).rglob('*') if p.is_file()}
files=inventory(grove)
assert files==inventory(assets),files^inventory(assets)
allowed=set(map(Path,('Resources/Places.bytes','Resources/RoadRules.json','Resources/CurbMargins.bytes',
    'Resources/DistantStreets.jpg','Resources/GroundMix.shader','Resources/MarketGlass.shader','StreamingAssets/Credits.txt')))
allowed.update(page/(name+'.bin') for name in ['world','index','routes','walks','paint'])
changed={p for p in files if not cmp(assets/p,grove/p,shallow=False)}
assert changed==allowed,changed^allowed
root=assets/page
if args.player:
    subprocess.run(['codesign','--verify','--deep','--strict',args.player],check=True)
    root=args.player/'Contents/Resources/Data'/page
    for f in files:
        if f.parts[0]=='StreamingAssets' and f.suffix!='.meta':
            assert cmp(assets/f,root.parent.parent/f,shallow=False),f
    subprocess.run(['node','scripts/wildwood/check-legacy-bus.mjs',root],check=True,stdout=subprocess.DEVNULL)
def site(d):
    b=(d/'Resources/Places.bytes').read_bytes()
    size=struct.unpack_from('<I',b)[0]
    assert size%72==0
    return size//72,b[4+size:]
prior,rest=site(grove)
now,other=site(assets)
assert rest==other,'Other campus geometry changed'
assert prior==38335 and now>prior
def split(b,n):
    d=zlib.decompressobj()
    buf=d.decompress(b)+d.flush()
    assert d.eof and not d.unused_data and len(buf)==n
    i=4+struct.unpack_from('<I',buf)[0]
    j=i+288*288*4
    assert j<len(buf) and (len(buf)-j)%72==0
    return json.loads(buf[4:i]),buf[i:j],buf[j:]
a,b=[json.loads((d/'index.bin').read_bytes()) for d in (grove/page,root)]
assert list(a)==list(b) and len(a)==32700
# Recreate both school-side contact layers. Check each packed XYZ and
# material stream independently and keep all earlier world triangles.
west=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {createHash} from 'node:crypto'
import {schoolFrame,wildProps} from './scripts/school-sites.mjs'
import {westPad} from './scripts/wildwood/pad.mjs'
import {westWalk} from './scripts/wildwood/connector.mjs'
import {Model} from './src/models.js'
const parts=[westPad,westWalk].map(make=>make(new Model(),schoolFrame('wild')))
const sha=k=>createHash('sha256').update(Buffer.from(Float32Array.from(parts.flatMap(p=>p[k])).buffer)).digest('hex')
console.log(JSON.stringify({xyz:sha('pos'),rgb:sha('col'),n:parts.reduce((s,q)=>s+q.pos.length/9,0),solids:wildProps.get('0,2')}))
"""]))
assert len(west['solids'])==8 and west['n']>474
kept=0
changes=[]
with (grove/page/'world.bin').open('rb') as f,(root/'world.bin').open('rb') as g:
    for key,(off,n,size) in a.items():
        start,m,total=b[key]
        assert (off,start)==(f.tell(),g.tell()) and min(n,m,size,total)>0
        u,v=f.read(n),g.read(m)
        assert len(u)==n and len(v)==m
        if key not in ('0,1','0,2','1,1'):
            assert u==v and size==total,key
            continue
        old,field,mesh=split(u,size)
        new,current,geo=split(v,total)
        changes.append(key)
        assert old[2:]==new[2:] and len(old[0])==len(new[0])
        if key=='0,2':
            assert field==current and len(mesh)==2428*72
            assert old[1][1]==[104.8938283431258,290.5186608505039,4.96,.94,-.675,[]]
            assert new[1]==old[1][:1]+west['solids']
            assert old[0][:7]+old[0][8:]==new[0][:7]+new[0][8:]
            p,q=old[0][7],new[0][7]
            assert p[0]==q[0]==18 and p[4:]==q[4:]
            assert q[1:4]==[95.68302898433403,3.5823061126917706,303.8473545288838]
            assert len(geo)==len(mesh)+west['n']*72
            h,j=len(mesh)//2,len(geo)//2
            assert mesh[:h]==geo[:h] and mesh[h:]==geo[j:j+h]
            assert sha(geo[h:j])==west['xyz'] and sha(geo[j+h:])==west['rgb']
            kept+=2428
            continue
        cars=[i for i,(x,y) in enumerate(zip(old[0],new[0])) if x!=y]
        assert cars==([9,10,11,12,13] if key=='0,1' else [6]),cars
        for i in cars:
            x,y=old[0][i],new[0][i]
            # Grove inferred paint from world position. The new field pins
            # those exact six old colors even when moving to another bay.
            finish=[7,5,10,7,0][i-9] if key=='0,1' else 7
            assert x[0]==y[0] and x[5:]+[finish]==y[5:] and 44<=x[0]<=49
        if key=='1,1':
            assert field==current and geo==mesh and old[1]==new[1]
            kept+=len(geo)//72
            continue
        assert old[1][:6]+old[1][7:]==new[1][:6]+new[1][7:]
        assert new[1][6]==[102.49194765730532,256.21034431063157,.44,.44,-.675,[]]
        assert field[3::4]==current[3::4]
        assert sha(field)=='252f581b42202b4ca962b2c7323eac558ed661e2216290640e4b65b801dabef1'
        assert sha(current)=='e5125f1dc3dc89262c7af01ae1507fd0f9cd020954c64d173dcba1b870629594'
        assert len(mesh)==15013*72 and len(geo)==(14001+276)*72
        h,j=len(mesh)//2,len(geo)//2
        bus=1012*36
        assert sha(mesh[:bus]+mesh[h:h+bus])=='d3dd9a53b25ac503d715a93475beac4b9a4afd19ae5cef637298f584911f16fc'
        assert mesh[bus:h]==geo[:h-bus] and mesh[h+bus:]==geo[j:j+h-bus]
        kept+=14001
    assert not f.read(1) and not g.read(1)
assert sorted(changes)==['0,1','0,2','1,1']
print(json.dumps(dict(player=str(args.player or 'source'),protectedFiles=len(files-allowed),unchangedCells=len(a)-len(changes),
    changedCells=changes,retainedFaces=kept,removedBus=1012,addedWalkFaces=276+west['n'],movedTrees=1,westFixtures=8,relocatedCars=6,
    movedPole=1,classificationChanges=0,priorSchoolFaces=prior,schoolFaces=now),indent=2))
