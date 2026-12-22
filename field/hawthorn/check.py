"""Offline Hawthorn acceptance. Run from the repository root with assertions.
An isolated Assets overlay is checked against Gables. --player additionally
verifies an installed local macOS player. --control checks original Gables.
--restored also proves the working Unity project has returned to Gables.
"""
import argparse, json, plistlib, re, runpy, struct, subprocess, zlib
from pathlib import Path
from hashlib import file_digest, sha256
import numpy as np

if not __debug__: raise RuntimeError('Run with Python assertions enabled')
base=Path('.source-versions/gables-release-01')
assets=Path('Unity/Assets')
prior=base/assets
sha=lambda b:sha256(b).hexdigest()
def digest(path):
    with path.open('rb') as f:return file_digest(f,'sha256').hexdigest()
def paths(folder):
    assert folder.is_dir() and not folder.is_symlink(),folder
    return {p.relative_to(folder) for p in folder.rglob('*') if p.is_file()}
def pinned(p,sig):
    assert p.is_file() and not p.is_symlink() and digest(p)==sig,('unexpected input',str(p))
    return p

manifest='2b17fe9c2bbb9f6d291a22c090f6a951c459e0307f6ce4e225b2645b96c8492c'
def reference():
    raw=(base/'version.json').read_bytes()
    assert sha(raw)==manifest,'unrecognized Gables snapshot'
    return json.loads(raw)['files']
frozen=reference()
def trusted(name):
    return pinned(base/name,frozen[str(name)][1])
bend=runpy.run_path(str(trusted('scripts/field/bend/check.py')))

# Independent pins for the studied pack. The raw draft roof texture V
# coordinates deliberately differ from the finished packet below.
amherst='StreamingAssets/Amherst/'
changes={
 'Resources/Cherry.bytes':'9110369b74845f2a75c427f77a11b433cf2b12895f2bb8f2544f679a93cb5b9b',
 'Resources/LoopPackets.bytes':'53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8',
 'Resources/LoopPlants.json':'85b3c1a4089d4fecab655d7354901925669a97961d8816ba5219165e11ac338c',
 'Resources/YardSurface.bytes':'f340d6aa0651e9efc5503774728a52cb68de7b9fe4f04fcb7f12ba10d13ecc3e',
 'Resources/CurbMargins.bytes':'45128572d08961d40d88c06292ad68bdbfa37f4d7b91af6754925a169b476ac9',
 'Resources/BendFronts.bytes':'b967350c1e60e7372234ce023e035f0ffdbfa51f1712b86d1ed07c7649602a05',
 'Resources/BendLeaves.bytes':'a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d',
 amherst+'world.bin':'5feaea5dd85ae2a93b871aff20911721bbcf250d80eea63c1a5cccccdf881878',
 amherst+'index.bin':'20c928fb08049871625e82fd9693fdb5a7eab55ca1d47fd653fc3027cc8094d7',
 amherst+'walks.bin':'8e5e55d5093f28509f388291cba1c9de3774444c475027f223781785c1daf85e',
 'Amherst/BendFronts.cs':'5cb087e4ac597cdbe277cbca16f7e7d2134d5cbc86aa2d0edaf0b4ea3eb11565',
 'Amherst/BendHouses.cs':'2e5a3194ac7564b3513e3384540a60fc1e5fddb445cb6d5693e236a960aa1b42',
 'Amherst/GablesStep.cs':'cbefc59eb66e6752d4e804625dc838396c62dcd0fc893de89a703419a268f4f8',
 'Amherst/GablesGarden.cs':'9775b092969a2ee31f4c6479729af6475cd9ee8d41fa2c4fc43bb03ee56d3835',
 'Amherst/Neighborhood.cs':'63dcd67b36631c40794de36bb4cb8686f63a8e68a63c45b4322c942966038478',
 'Amherst/Stroll.cs':'1c0758eb0137dd18cb2bcaef8f713934a4bfc0d75695ac9cfd7980a1ed8dbc10',
 'Amherst/WorldData.cs':'8a57dbc8fe12323bf3fe41d994c4b1a6317d7601d24322158e3d0aa8b7f326c2',
 'Amherst/HawthornWalk.cs':'4a350a18136b67e17bf35971bc74aa06d365f6c9af044b4a6df19035402bfca2',
 'Amherst/PlayCheck.cs':'6ef6a4facd9e6ff1b2ec8b1f11384fb7832ee9d62212ac1cf526c72752f8f90a',
 'Amherst/Homecoming.cs':'131cd0b60c9222a21e1c7629be09b674d74506a8092016e7ae41cb942f16d758',
}
gablesCode='0da1996091d560f862bef62c787e63c927fcc7f10758ee337bbbf97b09f96922'
gablesData='9e53f26661b2401e6d2c1af21c6e7ecb11875c1cc753873d098480bb121724bc'
trialCode='de03c29e6e9d364c87f0a9484bbf1e13cd9828a433ced6d4baf3b5d5eb1d8983'
trialData='6873a960746bdbd0a920782a0bf2fdd1be1cfbab3303116591d6b4741047b075'

trial=Path('.source-versions/hawthorn-native-01')
trialManifest='5e3a2aa2ffd07a234172381079b81b3d0b70a3850334f90381d0b85d5aa39168'

def snapshot(live):
    raw=(trial/'version.json').read_bytes()
    assert sha(raw)==trialManifest, 'unrecognized Hawthorn snapshot'
    native=json.loads(raw)['files']
    assert len(native)==2369 and sum(row[0] for row in native.values())==1471993095
    assert not frozen.keys()-native.keys()
    expected={str(assets/k):v for k,v in changes.items()}
    metas={name+'.meta' for name in expected if name not in frozen}
    assert len(metas)==3
    delta={k for k,v in native.items()if frozen.get(k)!=v}
    assert delta==expected.keys()|metas,delta
    for name,(_,sig,_) in native.items():
        if name in expected:assert expected[name]==sig
        if name in metas or not name.startswith('Unity/Assets/'):
            pinned(trial/name,sig)
    assert set(str(assets/p)for p in paths(live))=={k for k in native if k.startswith('Unity/Assets/')}
    return dict(name=trial.name,files=len(native),sha256=trialManifest,approvedDelta=len(delta))

def inventory(live,control=False,restored=False):
    originals={Path(k).relative_to(assets):row[1] for k,row in frozen.items() if k.startswith('Unity/Assets/')}
    assert len(originals)==752 and paths(prior)==originals.keys(),'Gables Asset inventory'
    overrides={} if control else {Path(k):v for k,v in changes.items()}
    addition=overrides.keys()-originals.keys()
    meta={Path(str(p)+'.meta') for p in addition}
    complete=originals|overrides
    provided=paths(live)
    if live.resolve()==Path(".cache/hawthorn-ready/Unity/Assets").resolve():
        provided.discard(Path("Amherst/Neighborhood.cs.orig"))
    assert overrides.keys()<=provided,('missing Hawthorn inputs',sorted(overrides.keys()-provided))
    assert provided<=complete.keys()|meta,('unknown trial assets',sorted(provided-complete.keys()-meta))
    if control or live.resolve()==assets.resolve():
        assert complete.keys()<=provided,('incomplete project',sorted(complete.keys()-provided))
    if restored:
        assert paths(assets)==originals.keys(),'working Assets not restored'
    resolved={}
    for key,pin in sorted(complete.items()):
        if key in originals:
            trusted(assets/key)
            if restored:pinned(assets/key,originals[key])
        # Exactly the named deltas are mandatory. Sparse overlays may omit
        # originals, never replacements. Full copied originals must match.
        source=(live if key in provided else prior)/key
        if source!=prior/key:pinned(source,pin)
        resolved[str(key)]=source
    for file in sorted(provided&meta):
        text=(live/file).read_text()
        assert re.search(r'^guid: [0-9a-f]{32}$',text,re.M) and 'fileFormatVersion: 2' in text,file
    locked=0
    for name in frozen:
        if name.startswith(('Unity/Packages/','Unity/ProjectSettings/','src/','native/')):
            trusted(name)
            if restored:pinned(Path(name),frozen[name][1])
            locked+=1
    return resolved,dict(original=len(originals),files=len(resolved),
                         requiredChanges=sorted(str(p)for p in overrides),
                         settingsAndGeography=locked,workingProjectRestored=restored)

class Embedded:
    """Overlay adapter for the frozen, independently pinned UnityFS reader."""
    def __init__(self,files):self.files=files
    def __truediv__(self,path):return self if path=='Resources' else self.files[path]
    def rglob(self,pattern):
        assert pattern=='*'
        return [v for k,v in self.files.items() if k.startswith('Resources/')]

def world(files):
    # The compressed stream moved at only one block. Validate all byte
    # ranges and the before/after solid record without a second world copy.
    index=json.loads(files[amherst+'index.bin'].read_bytes())
    old=json.loads((prior/(amherst+'index.bin')).read_bytes())
    assert list(index)==list(old)and len(index)==32700
    with (prior/(amherst+'world.bin')).open('rb')as a,files[amherst+'world.bin'].open('rb')as b:
        for cell,(p,n,d)in old.items():
            q,m,e=index[cell]
            assert a.tell()==p and b.tell()==q
            left,right=a.read(n),b.read(m)
            if cell!='5,-8':
                assert d==e and n==m and left==right,('unrelated world change',cell)
                continue
            assert sha(right)=='43e4d2245b332555f7507d660a392bbd4a8f71ad55e3a2658269393b8c14eb63'
            before,after=map(zlib.decompress,(left,right))
            assert len(before)==d and len(after)==e
            h,j=(4+int.from_bytes(x[:4],'little') for x in (before,after))
            assert (h,j)==(533,1544)and before[h:]==after[j:] and e-j==288*288*4+495*72
            x,y=json.loads(before[4:h]),json.loads(after[4:j])
            assert x[0]==y[0] and x[2:]==y[2:] and x[1][:4]==y[1][:4]
            assert (len(x[1]),len(y[1]))==(6,8)
            assert len(y[1][4][-1])==44 and y[1][5][3]==y[1][6][3]==.104
            assert y[1][7][:4]==[720.7370277,-1113.82506439,.17,.17]
        assert not a.read(1)and not b.read(1)
    return dict(totalCells=len(index),modified='5,-8',unchangedCells=32699,
                terrainFacesPreserved=495,solidCount=8)

def front_meshes(path):
    # Verify that the loader receives every near/far LOD in its proper
    # ground cell. Specifically, the tiny east drive tail and *both*
    # opposite-facing seam pairs must survive the final Unity import.
    data=path.read_bytes()
    assert struct.unpack_from('<4si',data)==(b'BFR2',14)
    at=8
    def section(tag):
        nonlocal at
        size,=struct.unpack_from('<I',data,at)
        assert size>0 and size%72==0
        x,c=np.frombuffer(data,'<f4',count=size//4,offset=at+4).reshape(2,-1,3,3)
        at+=4+size
        assert np.isfinite(x).all() and np.isfinite(c).all()
        if tag:assert np.all(c[:,:,0]==tag)
        else:assert np.all(c>=0)
        return x
    buckets=[(8,-15),(8,-16),(9,-16),(10,-15),(10,-16)]
    counts={-2:[305,569,386,0,2],-17:[142,169,131,162,25],0:[322,358,284,320,60]}
    seen=set()
    total=0
    for i in range(14):
        cx,cz,hx,hz,tag=struct.unpack_from('<5i',data,at)
        at+=20
        assert (cx,cz)==(hx//2,hz//2) and tag in counts
        key=(buckets.index((hx,hz)),tag)
        assert key not in seen
        seen.add(key)
        for lod in range(10):
            x=section(tag)
            total+=len(x)
            if not lod:assert len(x)==counts[tag][key[0]]
            assert x[:,:,0].min()>=hx*72 and x[:,:,0].max()<=(hx+1)*72
            assert x[:,:,2].min()>=hz*72 and x[:,:,2].max()<=(hz+1)*72
    assert len(seen)==14 and (3,-2)not in seen
    for tag,n in ((-17,4),(-2,2)):
        for sign in (1,-1):
            x=section(tag)
            assert len(x)==n and np.all(x[:,:,0]==720)
            assert np.all(sign*np.cross(x[:,1]-x[:,0],x[:,2]-x[:,0])[:,0]>0)
    assert at==len(data)
    return dict(buckets=len(seen),triangles=total,seamFaces=12,levels=10)

def parcel(files):
    res=lambda key:files['Resources/'+key+'.bytes']
    mesh=np.memmap(res('Cherry'),mode='r',dtype='<f4',offset=76).reshape(2,-1,3,3)
    assert mesh.shape==(2,314039,3,3)
    pk=np.fromfile(res('LoopPackets'),dtype='<i4')
    assert tuple(pk[:3])==(0x3148434c,314039,10)
    runs=[];p=3
    for _ in range(10):
        n=pk[p];p+=1
        runs.append(np.concatenate([np.arange(a,a+b) for a,b in pk[p:p+2*n].reshape(n,2)]))
        p+=2*n
    assert p==len(pk)and np.array_equal(np.sort(np.concatenate(runs)),np.arange(314039))
    faces=runs[8]
    assert np.array_equal(faces[:35371],np.arange(174614,209985))
    tags=mesh[1,faces,0,0]
    assert np.array_equal(np.flatnonzero(tags==-2),np.arange(29130,29347))
    assert np.array_equal(np.flatnonzero(tags==-17),np.arange(30995,31041))
    assert np.count_nonzero(tags==-30)==22
    assert np.array_equal(np.flatnonzero(tags==-30)[-2:],np.arange(27916,27918))
    roof=mesh[1,174614:203744].reshape(-1,3)
    slate=roof[roof[:,0]==-10]
    assert len(slate)==231 and np.all((slate[:,2]>=.03)&(slate[:,2]<=.90)), 'unfinished roof UVs'
    fronts=front_meshes(res('BendFronts'))
    assert struct.unpack('<4siii',res('BendLeaves').read_bytes()[:16])==(b'BDL1',res('Cherry').stat().st_size,17,59280)
    return dict(packet=8,structure=4591,parcelFaces=35371,shellFaces=29130,
                stairCaps=22,drive=217,path=46,fronts=fronts,roofUVs=231)

# Verify the compiled contact predicates as well as their C# sources.
# The additional 4591 guard follows 4571 and is the seventh OR term.
def compiled_contacts(code):
    value=lambda n:struct.pack('<Bf',0x22,n)
    def rings(x,z,w,h,n):
        assert code.count(value(x))==1
        i=code.index(value(x))
        assert code[i-7:i]==code[i+29:i+36] and code[i+7:i+14]==code[i+43:i+50]
        assert code[i+14:i+19]==value(z)
        assert code[i+21:i+27]==bytes([0x11,11,0x8e,0x69,0x1f,n])
        assert code[i+36:i+41]==value(w) and code[i+50:i+55]==value(h)
        assert code[i+57:i+63]==bytes([0x11,11,0x8e,0x69,0x1f,18])
        return i
    a=rings(625.4,1069.3,627,1037,24)
    b=rings(549.89,1612.64,505.8,1607.35,10)
    assert b-a==104 and code[a-20:a-17]==bytes.fromhex('1a 33 5a') and code[a-10:a-7]==bytes.fromhex('1d 33 50')
    assert code[b-21:b-18]==bytes.fromhex('19 33 5b') and code[b-11:b-7]==bytes.fromhex('1f 0b 33 50')
    c=b+112
    assert code[c-29:c-26]==bytes.fromhex('19 33 47')
    assert code[c-19:c-7]==bytes.fromhex('1f f6 33 3c 11 0b 8e 69 1f 1e 33 34')
    assert code[c-7:c]==code[b-7:b] and code[c+18:c+25]==code[b+7:b+14]
    assert code[c:c+6]==value(486.00638)+b'\x59'
    assert code[c+25:c+31]==value(1344.31718)+b'\x58'
    assert code[c+11:c+16]==value(.002)==code[c+36:c+41]
    d=c+84
    assert code[d-29:d-26]==bytes.fromhex('1a 33 47')
    assert code[d-19:d-7]==bytes.fromhex('1f f8 33 3c 11 0b 8e 69 1f 09 33 34')
    assert code[d-7:d]==code[c-7:c] and code[d+18:d+25]==code[c+18:c+25]
    assert code[d:d+6]==value(706.54404)+bytes([0x59])
    assert code[d+25:d+31]==value(1015.92849)+bytes([0x58])
    assert code[d+11:d+16]==value(.002)==code[d+36:d+41]
    e=d+84
    assert code[e-29:e-26]==bytes.fromhex('1b 33 47')
    assert code[e-19:e-7]==bytes.fromhex('1f f8 33 3c 11 0b 8e 69 1f 16 33 34')
    assert code[e-7:e]==code[d-7:d] and code[e+18:e+25]==code[d+18:d+25]
    assert code[e:e+6]==value(725.79048)+bytes([0x59])
    assert code[e+25:e+31]==value(1126.45399)+bytes([0x58])
    assert code[e+11:e+16]==value(.002)==code[e+36:e+41]
    assert code[b+348:b+369]==bytes.fromhex('11 0c 11 0d 60 11 0e 60 11 0f 60 11 10 60 11 11 60 11 12 60 7d')
    def vector(x,z):
        head=value(x)+value(z)+b'\x73'
        assert code.count(head)==1
        i=code.index(head)
        assert value(.0001)in code[i+15:i+42]
        return i
    at=vector(542.26062,1602.06897)
    assert code[at-27:at-24]==bytes.fromhex('19 33 3f')
    assert code[at-17:at]==bytes.fromhex('1f 0b 33 34 11 05 1f 0f 33 2e 11 04 18 33 29 11 06')
    # The same additions also split the two 3515 guards. Keep the Strong
    # Street pole and every previous root gate intact on both sides.
    left=vector(132.50545,-400.695)
    measured=vector(502.5,-1333.5)
    root=vector(11.5,196.5)
    released=vector(501.84595,-1341.10083)
    right=vector(133.39632,-404.66211)
    assert measured-left==92 and root-left==169 and released-left==220 and right-left==270
    assert code[measured-27:measured-17]==bytes.fromhex('1f f6 33 08 11 05 1f 09 fe 01')
    for p,j in ((measured,14),(released,13)):
        assert code[p-8:p]==bytes([17,4,31,j,51,41,17,6])
        assert code[p+11:p+15]==code[root+11:root+15]==code[left+11:left+15]

def compiled_anchors(dll,control):
    methods=('TakeBendHouse','UpdateBendHouses','CopyBendLeafRange','ReadHomes','LoadBendFronts',
       'TransferBendFronts','LoadBendLeaves','TransferBendLeaves','DrawBendLeaves',
       'CreateBendRidge','PublishBendRidge','FitBendEdge','StrollDampReady','LoadStrollExtras',
       'LoadWalkMargins','DrawWalkMargins','TransferWalkEnds','StrollMesh','LoadStroll',
       'UpdateStroll','DrawStroll','StrollWalk','InitPorch','UpdatePorch','DrawPorchGround',
       'SplitPorch','DrawEastGround','SplitEast','ReadApproach','ReadEastApproach',
       'DressSiding','DriveClock','SaveTrace','EastLoopLine')
    guards=('Bend owner count','Bend house registration ','Bend house winding ',
       'Incomplete Bend house ','Bend footing tag ','Bend footing shape ','Cherry shell ',
       'BendFronts','BendLeaves','BendEdge','BendPage','StrollExtras','-strollDamp',
       'StrollVerge','StrollStone','StrollWalk','-strollRain','-strollWalk','-strollFilm',
       'Stroll walk transfer','PorchDistance','Expected 175 PRC1 after LAP1',
       '175 ownership conflict','175 silhouette count','Stale 175 packet ranges',
       'Incomplete 175 index partition','-driveClock','-clockWarm','-clockClean','-eastWalk',
       '-eastDrive','-eastRear','-ridgeWalk','-hearthWalk','_Cherry','Hearth','Cherry',
       'LoopPackets','LoopPlants')
    if control:
        guards+=('Expected BFR1',)
        bend['east']['compiled_contacts'](dll)
    else:
        methods+=('ReadGablesApproach','GablesSurface','TransferGablesGarden','HawthornWalk','HawthornAim')
        guards+=('Expected BFR2','Incomplete BFR2 slots','Drive 1090 ends',
            'Unexpected 4591 surface quantity','Unexpected 4591 surface position',
            'Unexpected 4591 stair order','Incomplete 4591 paving or stairs',
            'Degenerate 4591 face ','Changed garden owner ','Garden outside half cell',
            'Collapsed garden face','-hawthornWalk','Hawthorn isolated 1080p',
            'AMHERST Hawthorn walk passed ')
        assert 'Expected BFR1'.encode('utf-16-le')not in dll
        compiled_contacts(dll)
    for name in methods:assert name.encode()+b'\0' in dll,('missing method',name)
    for name in guards:assert name.encode('utf-16-le')in dll,('missing guard',name)
    return dict(methods=len(methods),guards=len(guards))

def signed(app,files,control):
    expected='Amherst Gables.app' if control else 'Amherst Hawthorn.app'
    assert app.name==expected and not app.is_symlink()and app.resolve().is_relative_to(Path.cwd()),('wrong player',app)
    folder=app/'Contents'
    info=plistlib.loads((folder/'Info.plist').read_bytes())
    assert info['CFBundleIdentifier']=='local.amherst.homecoming' and info['CFBundlePackageType']=='APPL'
    assert info['CFBundleExecutable']=='Amherst'
    arch=subprocess.check_output(['lipo','-archs',folder/'MacOS/Amherst'],text=True).strip().split()
    assert arch==['arm64'],arch
    subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
    signature=subprocess.run(['codesign','--display','-vvv',app],capture_output=True,check=True,text=True).stderr
    assert 'Identifier=local.amherst.homecoming' in signature and 'Signature=adhoc' in signature
    identity=re.search(r'^CDHash=([0-9a-f]{40})$',signature,re.M).group(1)
    expectedCD='b138b370993f743a812840d438e379a93079fe3e' if control else '66a4a329e4229bd5d3f10ef20c56f852a199516c'
    assert identity==expectedCD,('unexpected player signature',identity)
    checks=runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
    data=folder/'Resources/Data'
    stream={k:v for k,v in files.items()if k.startswith('StreamingAssets/') and not k.endswith('.meta')}
    assert len(stream)==23
    got={str(Path('StreamingAssets')/p)for p in paths(data/'StreamingAssets')if p.suffix!='.meta'}
    assert stream.keys()==got,('stream inventory',stream.keys()^got)
    for k,path in sorted(stream.items()):pinned(data/k,digest(path))
    raw=(data/'Managed/Assembly-CSharp.dll').read_bytes()
    methods=compiled_anchors(raw,control)
    dll=sha(raw);archive=digest(data/'data.unity3d')
    assert dll==(gablesCode if control else trialCode),('wrong compiled code',dll)
    assert archive==(gablesData if control else trialData),('wrong UnityFS bundle',archive)
    # Use the frozen reader to verify 72 named TextAssets by full payload
    # and to extract and compare both BC1 road textures at every mip.
    embedded=bend['compiled'](data,Embedded(files))
    assert len(embedded['embeddedBytes'])==72
    assert embedded['atlasBC1']==bend['streetPin']
    bend['hearth']['glass_in_player'](data,False)
    center=sha(bend['ridge']['central'](data))
    assert center=='28604d808399e618c5a1563a911324ec93a3c55e1b62b6bb69b02638f9f23db3'
    return dict(path=str(app),arch=arch,signature='ad hoc',cdhash=identity,assembly=dll,
                data=archive,unityFS=checks,streams=len(stream),centralBC1=center,
                code=methods,**embedded)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets','--pack',type=Path,help='Hawthorn trial Unity/Assets folder')
    parser.add_argument('--control',action='store_true',help='audit original Gables instead')
    parser.add_argument('--restored',action='store_true',help='also compare working source to Gables')
    parser.add_argument('--player',type=Path,help='add signed package acceptance')
    args=parser.parse_args()
    if args.control and args.assets:parser.error('The Gables control uses its signed snapshot')
    live=prior if args.control else args.assets or trial/assets
    files,summary=inventory(live,args.control,args.restored)
    report=dict(mode='Gables control'if args.control else 'Hawthorn trial',
                baseline=base.name,assets=str(live),inventory=summary)
    if not args.control:
        report.update(world=world(files),subject=parcel(files))
        if live.resolve()==(trial/assets).resolve():report['snapshot']=snapshot(live)
    report['signedPlayer']=signed(args.player,files,args.control) if args.player else None
    return report

if __name__=='__main__':print(json.dumps(main(),indent=2,allow_nan=False))
