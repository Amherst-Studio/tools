"""Validate staged C# registrations against packed data without touching live code.
Run from repository root with the GIS Python and -IB scripts/field/bend/distance/check.py.
"""
from pathlib import Path
import re,json,subprocess,csv,math
here=Path(__file__).resolve().parent
if not __debug__:raise RuntimeError('enable assertions')
A=Path('Unity/Assets/Amherst')
from tempfile import TemporaryDirectory
import sys
scratch=TemporaryDirectory(prefix='bend-distance-')
stage=Path(scratch.name)
for f in ['Neighborhood.cs','Rooflines.cs','Skyline.cs','Stroll.cs','BendFronts.cs']:
    (stage/f).write_bytes((A/f).read_bytes())
(stage/'BendHouses.cs').write_bytes((here/'BendHouses.cs').read_bytes())
for patch in ['hooks.patch','feet.patch']:
    subprocess.run(['patch','-s','-p4','-f','-i',str(here/patch)],cwd=stage,check=True)
def tokens(file,*parts):
    text=(stage/file).read_text()
    i=0
    for p in parts:
        assert text.count(p)==1,(file,p)
        i=text.index(p,i)+len(p)
tokens('Neighborhood.cs','ReadApproach(buffers);','TransferStones(i,buffers);','TransferBendFronts(i,buffers);',
       'TransferBendLeaves(i,buffers);','TakeBendHouse(i,firstRun,raw,buffers);','var part=UploadSurface(buffers,-3);')
tokens('Neighborhood.cs','cherry.SetActive(onLoop);','StreamRing(player,center,immediate);','UpdateStroll();','UpdateBendHouses();')
tokens('Rooflines.cs','!occupied.Add(key)','if(key==EastAddress)','if(bendHouses.TryGetValue(key,out var owner))',
       'if(owner.kit!=id||!owner.house)','bendOwners++;','continue;\n                    }\n                    var pose=',
       'group.sites.Add(','if(bendOwners!=7||bendOwners!=bendHouses.Count)')
tokens('Skyline.cs','ReadHomes(homes);','ReadStorefronts(homes);','!homes.Add(PorchAddress)','if(homes.Contains(address))continue;')
tokens('BendHouses.cs','CopyBendLeafRange(src,0,dst,0,a);','if(selected!=n)','CopyBendLeafRange(src,a,src,0,b-a);',
       'CopyBendLeafRange(src,c,src,b-a,src.vertexCount-c);','src.vertexCount-=n;',
       'var mesh=UploadSurface(dst,-3);','var obj=Make(transform,','WorldData.Cell(point)','bool show=close||(!testHideDistance&&Distance(previous,item.owner)<=FarCells);')
cs=(stage/'BendHouses.cs').read_text()
def table(pattern):
    return {int(i):list(map(int,items.split(','))) for i,items in re.findall(pattern,cs)}
house=table(r'(\d+)=>\(([-0-9,]+)\)')
feet=table(r'(\d+)=>new\[\]\{([0-9,]+)\}')
data=json.loads(subprocess.check_output(['node',str(here/'audit.mjs')]))
assert data==json.loads((here/'counts.json').read_text())
lots=[r for r in data if 'faces' in r]
assert set(house)==set(feet)=={r['packet'] for r in lots}=={1,3,4,5,6,7,8}
assert sum(len(x['feet']) for x in lots)==87
before=after=vertices=indices=extra=0
for r in lots:
    p=r['packet']
    x,z=(round(float(n)*10) for n in r['key'].split(','))
    assert house[p]==[x,z,r['kit'][0]['id'],r['num'],r['end'],r['a'],r['b']]
    assert feet[p]==r['feet']==sorted(set(r['feet']))
    faces=r['faces']
    remainder=sum(r['yard'].values())
    src=r['total']-r['moved']
    assert all(0<n*3<65536 for n in (src-faces,faces+8*len(r['feet'])))
    before+=src*96+(faces+remainder)*(6 if src*3<=65535 else 12)
    after+=src*96+(faces+remainder)*6
    extra+=len(r['feet'])*8*102
    vertices+=src
    indices+=faces+remainder
assert before==after+6*28009
camera=here.parent/'radius.csv'
for row in csv.reader(camera.open()):
    x,z=map(float,row[1:3])
    old=math.hypot(x-674,z+1075)<795
    assert old==('out' not in row[0])
    assert all(max(abs(math.floor(x/144)-r['cell'][0]),abs(math.floor(z/144)-r['cell'][1]))<=9 for r in lots)
print(dict(houses=len(lots),beforeBytes=before,afterBytes=after,feetBytes=extra,
           faces=sum(r['faces']for r in lots),nearDrawIncrease=sum(r['extraNearDraws']for r in lots),
           farDraws=sum(len(r['materials'])for r in lots),proxyFaces=sum(r['kit'][0]['faces']for r in lots)))
subprocess.run([sys.executable,'-IB',str(here.parent/'check-fronts-runtime.py'),str(A.parent),str(stage)],check=True)
scratch.cleanup()
