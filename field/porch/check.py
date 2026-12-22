"""Eastbank to frozen Porchlight. Verify signed coverage from the project root.
--control requires frozen Eastbank. --player APP checks the bundle against
every source stream and embedded TextAsset. --pack FILE checks only PRC1
against immutable Eastbank geometry and grade inputs.
"""
import argparse,json,runpy,struct,subprocess,zlib
from pathlib import Path
from hashlib import file_digest,sha256
from collections import Counter
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Enable assertions')
base=Path('.source-versions/eastbank-release-01')
endpoint=Path('.source-versions/porchlight-release-01')
porchRaw=(endpoint/'version.json').read_bytes()
assert sha256(porchRaw).hexdigest()=='17b1e3869ae7ebf2bd4bbc8e40371ca301c6a58dc94da73d2a2fc3be7153af67'
porchFiles=json.loads(porchRaw)['files']
assert len(porchFiles)==2145
assets=Path('Unity/Assets')
prior=base/assets
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='d8baec440f659e05abae0f0557a06979b294a491606bc722572643fb678172ce'
frozen=json.loads(raw)['files']
assert len(frozen)==2117

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Eastbank reference',str(name))
    return path

east=runpy.run_path(str(trusted('scripts/field/east/check.py')))
core,hearth,node,ridge=(east[k] for k in ('core','hearth','node','ridge'))

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==712 and paths(prior)==expected
    stream={p for p in expected if p.parts[0]=='StreamingAssets' and p.suffix!='.meta'}
    assert len(stream)==23
    changes={}if control else hooks
    extra=set(map(Path,changes))-expected
    meta={Path(str(p)+'.meta')for p in extra}
    actual=paths(live)
    assert expected|extra<=actual and actual<=expected|extra|meta,('missing or unrelated inputs',(expected|extra)-actual,actual-expected-extra-meta)
    if player:
        assert meta<=actual
        found={Path('StreamingAssets')/p for p in paths(player/'StreamingAssets')if p.suffix!='.meta'}
        assert stream==found,('stream inventory',stream^found)
    for p in sorted(expected|extra):
        if p in expected:
            trusted(assets/p)
            original=frozen[str(assets/p)][1]
        else:original=None
        approved=changes.get(str(p),original)
        current=approved if control else digest(live/p)
        assert current==approved,('scope mismatch',str(p))
        if player and p in stream:
            assert digest(player/p)==current,('stale signed stream',p)
    sources={k for k in frozen if k.startswith(('src/','native/'))}
    root=base if control else endpoint
    assert len(sources)==111
    for name in sorted(sources):
        trusted(name)
        if not control:assert digest(root/name)==frozen[name][1],('changed geography input',name)
    return dict(changed=sorted(k for k in changes if Path(k)in expected),
                added=sorted(map(str,extra)),retained=len(expected)-len(changes)+len(extra),
                identicalSources=len(sources),streamCount=len(stream),verifiedInPlayer=bool(player))

def parcel(live):
    res=live/'Resources'
    mesh,ids=hearth['packet'](res)
    starts=np.flatnonzero((ids==2)&np.r_[True,ids[:-1]!=2])
    assert len(starts)==111 and starts[0]==53384
    assert np.flatnonzero(ids[starts[0]:]!=2)[0]==47641
    source=mesh[:,ids==2]
    assert source.shape==(2,56404,3,3)
    lengths=[(0,24336),(24336,24391),(33798,36544),(44996,45168)]
    pins=['d2f6429db39dacad456556fb2b12baa365f134a76d8b3061a766f21d70b59b8e',
          '7dae152eb62219aae07a6f96fbd2db15e5e8b1ca1d88217d975711b3f531603f',
          '922b6407639564e0a97906619e9c92637789124c7b8d45968ac66df7783324bc',
          '4f33c9c4d18310f50648a5ef12180ebed079b3ffe5f4f40b6504ba30cafd662c']
    for (l,r),pin in zip(lengths,pins):
        assert sha256(source[:,l:r].tobytes()).hexdigest()==pin
    # Resolve threshold, rear wall, deck and selected materials from the
    # signed index, and account for the dedicated lap mesh exactly once.
    overlay=(res/'Hearth.bytes').read_bytes()
    assert overlay[:4]==b'HRT1'
    k=4
    sections=[]
    for _ in range(4):
        n,=struct.unpack_from('<I',overlay,k)
        k+=4
        sections.append(overlay[k:k+n]);k+=n
    assert k==len(overlay)
    lap,gallery,garden,meadow=sections
    assert struct.unpack_from('<4s3I',lap)==(b'LAP1',688,2048,512)
    assert len(gallery)==9719*72 and len(garden)==5878*72 and len(meadow)==42450
    index=np.frombuffer(lap,'<u4',688*11,16).reshape(688,11)
    faces=index[:,1].astype(int)
    assert np.all(index[:,0]==2)and np.all(np.diff(faces)>0)and faces.max()<24336
    assert np.array_equal(index[:,2:5].view('<f4'),source[0,faces,0])
    shell=np.r_[0:24336,33798:36544]
    near=np.r_[24336:33798,36544:47641]
    remaining=np.arange(47641,56404)
    drawn=np.setdiff1d(shell,faces)
    assert np.array_equal(np.sort(np.r_[drawn,faces,near,remaining]),np.arange(56404))
    tag=source[1,:,0,0]
    special=lambda i:Counter(tag[i][tag[i]<0].tolist())
    assert special(drawn)=={-10:8,-8:62}and not special(faces)
    assert (tag[near]==-17).sum()==55 and (tag[near]==-2).sum()==172
    return source,dict(packetFaces=len(tag),firstRunStart=int(starts[0]),runs=len(starts),retainedShell=len(drawn),
                       clapboards=len(faces),gallery=9719,near=len(near),loopFragments=len(remaining))

def identity(live):
    # Match Unity's rounded decimeter Address. The original 39 stamp is
    # still the source of the street number. No additional owner is legal.
    folder=live/'StreamingAssets/Amherst'
    index=ridge['ledger'](folder)
    start,size,raw=index['4,-8']
    with (folder/'world.bin').open('rb')as f:
        f.seek(start);buf=zlib.decompress(f.read(size))
    assert len(buf)==raw
    labels=json.loads(buf[4:4+int.from_bytes(buf[:4],'little')])[0]
    assert [p for p in labels if p[0]==39]==[[39,662,-12.367,-1016,-2.851,1.475,1,1.282]]
    sky=np.fromfile(live/'Resources/Skyline.bytes',dtype='<f4').reshape(-1,8)
    match=lambda xz:np.flatnonzero(np.all(np.rint(xz*10)==[6620,-10160],axis=1)).tolist()
    assert match(sky[:,[0,2]])==[21317]
    assert np.array_equal(sky[21317],np.array([662,-12.367,-1016,-2.851,23.6,6.25,14.1,1],dtype='f'))
    homes=(live/'Resources/HomeSites.bytes').read_bytes()
    assert struct.unpack_from('<4sI',homes)==(b'HSE1',22417)
    assert not match(np.frombuffer(homes,'<f4',offset=8).reshape(22417,7)[:,1:3])
    return dict(identicalCells=len(index),oldSkylineIndex=21317,label=39)

def heights():
    js="""import{height}from './scripts/graded-height.mjs'
const grid=Array.from({length:19},(_,j)=>Array.from({length:13},(_,i)=>height(648+6*i,-1080+6*j)))
process.stdout.write(JSON.stringify(grid))"""
    return np.array(json.loads(subprocess.check_output([node,'--input-type=module','-e',js],cwd=base)))

def floor(grid,dx,dz,x,z):
    i,j=np.floor(x/dx).astype(int)*dx,np.floor(z/dz).astype(int)*dz
    t,v=(x-i)/dx,(z-j)/dz
    i,j=(i-648)//6,(j+1080)//6
    a,b,c,d=grid[j,i],grid[j,i+dx//6],grid[j+dz//6,i],grid[j+dz//6,i+dx//6]
    return np.where(t+v<=1,a*(1-t-v)+b*t+c*v,d*(t+v-1)+b*(1-v)+c*(1-t))-.54

def grade(grid,p,dx,dz):
    xyz=p[0].astype(float)
    lifts=np.where(p[1,:,:,0]==-2,.026,.036)
    assert np.all((xyz[:,:,0]>648)&(xyz[:,:,0]<720)&(xyz[:,:,2]>-1080)&(xyz[:,:,2]< -1008))
    return np.max(np.abs(xyz[:,:,1]-floor(grid,dx,dz,xyz[:,:,0],xyz[:,:,2])-lifts))

def burial(grid,support,dx,dz):
    # The grid is piecewise linear. Find every boundary crossing of a
    # wall edge, including the diagonal x/dx + z/dz integer cut.
    depth=[]
    for u,v in support[0,::2,:2].astype(float):
        a=np.array([u[0]/dx,u[2]/dz])
        b=np.array([v[0]/dx,v[2]/dz])
        t=[0.,1.]
        for q,r in zip([*a,a.sum()],[*b,b.sum()]):
            for c in range(int(np.floor(min(q,r)))+1,int(np.ceil(max(q,r)))):
                t.append((c-q)/(r-q))
        points=u+np.asarray(t)[:,None]*(v-u)
        depth.extend(floor(grid,dx,dz,points[:,0],points[:,2])-points[:,1])
    return min(depth)

hooks={
    'Amherst/DriveClock.cs':'682f1c48e79cf42b73a68b97aa98552d7556d054e64f67161ac3645b738ae659',
    'Amherst/ManualDriveCheck.cs':'e50bfaf25da1b58293c4abd92b5317cf0b033afd51504c8bb6b6ec5970a102b2',
    'Amherst/Hearth.cs':'e56dc76f4a62c0d9398804530d11f6abcc6c24830a2aa4e8c6be21448ce72b67',
    'Amherst/HearthSiding.cs':'916cce032e738fee47d91574c1aa9c03aedbca3c4d2948248c0ff1a36bf5ec64',
    'Amherst/Neighborhood.cs':'46b36323e06e8c163ba8d31cbf0b11e6ad4b431b19a50520e4872036d5e0d636',
    'Amherst/PorchDistance.cs':'ec5f80d20d41897c716238520c8dac84b097d6c221163e153a9e24f89808bcf3',
    'Amherst/Skyline.cs':'7a3ee20f139cc8851f8e4e3027b45022b752a4e4bf8552f1e8bfed8cb5e06357',
    'Resources/PorchDistance.bytes':'b4bf297ca6d5648589c2cfe795171c54d9aa6d376b45460cea851e7c1d212a83',
}

def sidecar(path,source):
    w=path.read_bytes()
    assert struct.unpack_from('<4s5I',w)==(b'PRC1',24336,33798,36544,44996,47641)
    assert len(w)==187192
    def shape(mesh,slot):
        pts=mesh[0,mesh[1,:,0,0]==slot][:,:,[0,2]]
        return sh.union_all(sh.polygons(pts.astype(float)))
    def section():
        nonlocal pos
        size,=struct.unpack_from('<I',w,pos);pos+=4
        assert size>0 and size%72==0
        page=np.frombuffer(w,'<f4',size//4,pos).reshape(2,-1,3,3)
        pos+=size
        assert np.isfinite(page).all()
        return page
    pos=24
    pages=[section()for _ in range(9)]
    support=section()
    assert pos==len(w)
    assert support.shape==(2,204,3,3)
    assert np.all((support[1]>=0)&(support[1]<=1))
    assert np.all(support[0,::2,:2,1]==np.float32(-15.09))
    assert np.all(support[0,::2,2,1]>support[0,::2,1,1])
    fixed=np.concatenate((source[0,:24336],source[0,33798:36544]),axis=0)
    xz=lambda p:set(map(tuple,p.reshape(-1,3)[:,[0,2]].tolist()))
    assert xz(support[0])<=xz(fixed),'unsupported wall'
    # Vertical faces only. Every edge endpoint has an exact near XZ match.
    p=support[0].astype(float)
    assert np.all(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,1]==0)
    areas={-2:shape(source,-2),-17:shape(source,-17)}
    assert abs(areas[-2].area-116.85874)<.00001 and abs(areas[-17].area-20.30457)<.00001
    height=heights()
    worst=0;minimum=1000
    counts=[]
    for i,page in enumerate(pages):
        dx,dz=[6,12,36][i%3],[6,12,36][i//3]
        assert set(page[1,:,:,0].flat)=={-2,-17}
        assert (page[1,:,:,0]==page[1,:,0,0,None]).all()
        for tag,baseArea in areas.items():
            assert shape(page,tag).symmetric_difference(baseArea).area<.00015
        worst=max(worst,grade(height,page,dx,dz))
        minimum=min(minimum,burial(height,support,dx,dz))
        counts.append(len(page[0]))
    assert counts==[227,283,287,291,227,265,315,273,227]
    assert worst<.000002 and minimum>.31
    assert digest(path)==hooks['Resources/PorchDistance.bytes']
    return dict(groundFaces=counts,supportFaces=len(p),minBurialMeters=minimum,maxHeightErrorMeters=worst)

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    if control:
        assert digest(code)=='2db68710290845cefda83601d2ef2bd783e41aae7af0477a3f1222b6c2559953'
        assert digest(player/'data.unity3d')=='1ea50703d459dd3a872f04bc3c0850611cc42c2e61fa0ee94d21b916943d95dd'
        return east['signed'](app,player,live,False)
    assert digest(code)=='8bf9b18c41554efc0fdbadbcf3886bd983690c0a00a24f0544abfb3345c64fab'
    assert digest(player/'data.unity3d')=='23c54c73df51084e1906bfa34b479f2f635d13f216fc940149d0243ba3c69244'
    dll=code.read_bytes()
    for name in ('InitPorch','UpdatePorch','DrawPorchGround','SplitPorch','DrawEastGround','SplitEast',
                 'ReadApproach','ReadEastApproach','DressSiding','DriveClock','SaveTrace','EastLoopLine'):
        assert name.encode()+bytes(1)in dll,('missing compiled hook',name)
    for name in ('PorchDistance','Expected 175 PRC1 after LAP1','175 ownership conflict',
                 '175 silhouette count','Stale 175 packet ranges','Incomplete 175 index partition',
                 '-driveClock','-clockWarm','-clockClean','-eastWalk','-eastDrive','-eastRear',
                 '-ridgeWalk','-hearthWalk','_Cherry','Hearth','Cherry','LoopPackets','LoopPlants'):
        assert name.encode('utf-16-le')in dll,('stale Porchlight player',name)
    east['compiled_contacts'](dll)
    hearth['glass_in_player'](player,False)
    result=core['compiled'](player,live)
    assert len(result['embeddedBytes'])==65
    assert result['atlasBC1']=='326fd17a6eb70eafd9c56bf17b23d69bdee0ca20e6e97ecbf8e44e6580b63f67'
    chart=sha256(ridge['central'](player)).hexdigest()
    assert chart=='28604d808399e618c5a1563a911324ec93a3c55e1b62b6bb69b02638f9f23db3'
    return dict(path=str(app),centralBC1=chart,**result)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--player',type=Path)
    cli.add_argument('--pack',type=Path)
    args=cli.parse_args()
    if args.pack:
        if args.player or args.control:cli.error('--pack checks only a staged sidecar')
        return dict(mode='isolated PRC1',sidecar=sidecar(args.pack,parcel(prior)[0]))
    control=args.control
    app=args.player
    live=prior if control else endpoint/assets
    if not control:
        for name,(_,pin,_)in porchFiles.items():
            if name.startswith('scripts/field/porch/') or name.startswith('Unity/Assets/') and name.endswith('.meta'):
                assert digest(endpoint/name)==pin,('damaged Porchlight reference',name)
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    audit=inventory(live,player,control)
    source,account=parcel(live)
    geometry=identity(live)
    if not control:geometry.update(sidecar=sidecar(live/'Resources/PorchDistance.bytes',source))
    actual=signed(app,player,live,control)if player else None
    return dict(mode='Eastbank control'if control else 'frozen Porchlight',
                baseline=base.name,assets=audit,geometry=geometry,cherry=account,signedPlayer=actual)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
