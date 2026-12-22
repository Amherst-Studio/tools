"""Verify Gables against frozen Bend. Run from project root with assertions.
Use --control for the original. Use --player APP for strict signed acceptance.
"""
import re,argparse,json,runpy,struct,subprocess
from pathlib import Path
from hashlib import file_digest,sha256
from collections import Counter
import numpy as np

if not __debug__:raise RuntimeError('Enable assertions')
base=Path('.source-versions/bend-release-01')
assets=Path('Unity/Assets')
prior=base/assets
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='364963561dc96415b767c56c2245945a195ae614c596886961cdd00ddbe70b84'
frozen=json.loads(raw)['files']
assert len(frozen)==2280

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Bend reference',str(name))
    return path

bend=runpy.run_path(str(trusted('scripts/field/bend/check.py')))
core,hearth,stroll,porch,ridge,node=(bend[k]for k in ('core','hearth','stroll','porch','ridge','node'))

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==750 and paths(prior)==expected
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
    root=base if control else Path('.')
    assert len(sources)==111
    for name in sorted(sources):
        trusted(name)
        if not control:assert digest(root/name)==frozen[name][1],('changed geography input',name)
    return dict(changed=sorted(k for k in changes if Path(k)in expected),
                added=sorted(map(str,extra)),retained=len(expected)-len(changes)+len(extra),
                identicalSources=len(sources),streamCount=len(stream),verifiedInPlayer=bool(player))

def integrated():
    # Original reviewed proposals are part of the signed Bend snapshot.
    # Apply their exact context in memory. No writes or unbounded search.
    src={name:trusted(f'Unity/Assets/Amherst/{name}').read_text().splitlines(keepends=True)
        for name in ('Neighborhood.cs','Rooflines.cs')}
    root='scripts/field/bend/distance'
    src['BendHouses.cs']=trusted(f'{root}/BendHouses.cs').read_text().splitlines(keepends=True)
    for change in ('hooks.patch','feet.patch'):
        patch=trusted(f'{root}/{change}').read_text().splitlines(keepends=True)
        i=0
        while i<len(patch):
            if patch[i].startswith('--- '):
                name=Path(patch[i].strip().split()[1]).name
                assert patch[i+1].strip()=='+++ b/Unity/Assets/Amherst/'+name
                i+=2
            assert patch[i].startswith('@@ ')
            i+=1
            before=[];after=[]
            while i<len(patch) and not patch[i].startswith(('--- ','@@ ')):
                line=patch[i]
                assert line[0] in ' +-'
                if line[0]!='+':before.append(line[1:])
                if line[0]!='-':after.append(line[1:])
                i+=1
            seq=src[name]
            matches=[k for k in range(len(seq)) if seq[k:k+len(before)]==before]
            assert len(matches)==1,(change,name,len(matches))
            k=matches[0]
            seq[k:k+len(before)]=after
    return {name:''.join(lines)for name,lines in src.items()}

approved=integrated()
hooks={'Amherst/'+name:sha256(data.encode()).hexdigest()for name,data in approved.items()}
releaseCode='0da1996091d560f862bef62c787e63c927fcc7f10758ee337bbbf97b09f96922'

def registry(live,rows):
    # Unity addresses round to the nearest decimeter and store +Z south.
    res=live/'Resources'
    root=live/'StreamingAssets/Amherst'
    xy=np.fromfile(res/'Cherry.bytes','<f4',offset=4,count=18).reshape(9,2)
    def key(v):return tuple(int(i)for i in np.rint(np.array(v,dtype='f')*10))
    unique={key(v)for v in xy}
    assert len(unique)==9
    poses={}
    index=ridge['ledger'](root)
    with (root/'world.bin').open('rb')as f:
        for cell in ('4,-8','5,-8'):
            start,n,size=index[cell]
            f.seek(start)
            meta=core['cell'](f.read(n),size)[0]
            for pose in meta[0]:
                k=key(pose[1:4:2])
                if k in unique:
                    assert k not in poses
                    poses[k]=np.array(pose,dtype='f')
    assert unique==poses.keys()
    sky=np.fromfile(res/'Skyline.bytes','<f4').reshape(-1,8)
    sites=np.fromfile(res/'HomeSites.bytes','<f4',offset=8).reshape(22417,7)
    sills=(root/'sills.bin').read_bytes()
    assert sills[:4]==b'SIL1'
    entries=list(struct.iter_unpack('<iifffif',sills[8+int.from_bytes(sills[4:8],'little'):]))
    doors={v[:2] for v in entries}
    assert len(doors)==len(entries)==len(sites)
    for i,(v,record)in enumerate(zip(xy,rows)):
        k=key(v)
        assert record['packet']==i and key(list(map(float,record['key'].split(','))))==k
        pose=poses[k]
        assert np.array_equal(v,pose[1:4:2])
        assert record['cell']==np.floor(v/144).astype(int).tolist()
        silhouettes=sky[np.all(np.rint(sky[:,[0,2]]*10)==k,axis=1)]
        houses=sites[np.all(np.rint(sites[:,1:3]*10)==k,axis=1)]
        assert len(silhouettes)==1 and silhouettes[0,7]==1
        assert np.array_equal(silhouettes[0,:4],pose[1:5])
        if i==2:
            assert k==(6620,-10160) and not len(houses)and k not in doors
        else:
            assert len(houses)==1 and k in doors
            assert np.array_equal(houses[0],np.delete(pose,2)) and pose[0]==record['kit'][0]['id']
    assert all(not r['shops']and not r['roofs']for r in rows)
    return dict(cherryAddresses=len(unique),sharedSillCount=len(doors),separate=[0,2])

def material(tags):
    layers=np.array([0,7,8,6,9,0,12,13,14,15,16,17,18,6,19,20,21,22,17,12,23,24,25,26,27,28,29,11,30,31,8,29,30])
    slot=layers[np.maximum(-tags[:,0],0).astype(int)]
    linear=np.maximum(tags.astype(float),0)
    rgb=np.rint(np.where(linear<.0031308,12.92*linear,1.055*linear**(1/2.4)-.055)*31)
    for j,color in enumerate(((23,14,10),(31,0,31),(0,31,0),(0,31,31),(31,31,0)),1):
        slot[(tags[:,0]>=0)&np.all(rgb==color,axis=1)]=j
    return slot

def pieces(live,code):
    root='scripts/field/bend/distance/'
    rows=json.loads(trusted(root+'counts.json').read_bytes())
    # This reconstructs the selected house/deck spans from their original
    # district emitters. The archived measurements themselves are pinned.
    generated=subprocess.check_output([node,root+'audit.mjs'],cwd=base)
    assert json.loads(generated)==rows
    summary=registry(live,rows)
    mesh,ids=hearth['packet'](live/'Resources')
    leaves,_=bend['leaves'](live/'Resources/BendLeaves.bytes',live,mesh,ids)
    fronts=json.loads(trusted('scripts/field/stroll/private-streetside.json').read_bytes())['stats']
    def table(pattern):
        return {int(i):list(map(int,items.split(',')))for i,items in re.findall(pattern,code)}
    houses=table(r'(\d+)=>\(([-0-9,]+)\)')
    feet=table(r'(\d+)=>new\[\]\{([0-9,]+)\}')
    assert set(houses)==set(feet)=={1,3,4,5,6,7,8}
    report={}
    for i in sorted(houses):
        row=rows[i]
        x,z,kit,first,end,deck,after=houses[i]
        assert [x,z]==[round(float(q)*10)for q in row['key'].split(',')]
        assert [kit,first,end,deck,after]==[row['kit'][0]['id'],row['num'],row['end'],row['a'],row['b']]
        assert feet[i]==row['feet']
        owned=np.flatnonzero(ids==i)
        assert len(owned)==row['total']and not leaves[owned[:first]].any()
        assert np.array_equal(owned[:first],row['first']+np.arange(first))
        blocks=[owned[:end],owned[deck:after]]
        signature=sha256()
        for block in blocks:
            signature.update(mesh[:,block].tobytes())
        assert signature.hexdigest()==row['sha']
        # Leaves compact the vertex array. Earlier walk, curb and drive
        # transfers clear only their indices. Check both operations before
        # remapping the two disjoint intervals by material.
        kept=owned[~leaves[owned]]
        source=mesh[:,kept]
        layer=material(source[1,:,0,:])
        available=layer!=19
        for item in fronts:
            if item['packet']==i:
                for part in ('packetFaces','cheeks'):
                    if part in item:
                        l,r=item[part]
                        assert available[l:r].all()
                        available[l:r]=False
        old=np.arange(len(kept))
        house=(old<end)|((old>=deck)&(old<after))
        assert available[house].all()and house.sum()==row['faces']
        shell=np.concatenate(blocks)
        yard=kept[~house]
        new=np.where(house,np.where(old<end,old,old-deck+end),
                     np.where(old<deck,old-end,old-len(shell)))
        assert np.array_equal(shell[new[house]],kept[house])
        assert np.array_equal(yard[new[~house]],kept[~house])
        def slots(mask):return {str(k):v for k,v in Counter(layer[mask].tolist()).items()}
        assert slots(house)==row['materials']and slots(available&~house)==row['yard']
        assert np.all(np.diff(new[house])==1)and np.all(np.diff(new[~house])==1)
        for foot in feet[i]:
            panels=deck+foot+np.arange(4,12)
            assert np.all(layer[panels]==0)and np.all(house[panels])
            pairs=source[0,panels].reshape(4,6,3)
            assert np.all(pairs[:,0,1]==pairs[:,1,1])and np.all(pairs[:,2,1]>pairs[:,0,1])
            assert np.array_equal(pairs[:,0],pairs[:,5])
            assert np.all(np.abs(stroll['normals'](source[:,panels])[:,1])<1e-6)
        assert row['maxPostGap']<1.66 and row['maxNearPostGap']<-.091
        report[i]=dict(record=row['record'],deck=row['deck'],kit=kit,shell=end,boards=after-deck,
                       extraPostFaces=8*len(feet[i]),materials=row['materials'])
    assert [sum(r[k]for r in report.values())for k in ('shell','boards','extraPostFaces')]==[22138,29070,696]
    return dict(**summary,registered=report)

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    if control:
        assert digest(code)=='3052ddebfbf71e919196b58728f3c57f0dad871c988500e02ec48cc3a1412b75'
        assert digest(player/'data.unity3d')=='9e53f26661b2401e6d2c1af21c6e7ecb11875c1cc753873d098480bb121724bc'
    else:
        dll=code.read_bytes()
        for label in ('bendHouses','TakeBendHouse','UpdateBendHouses','TransferBendLeaves',
                      'TransferBendFronts','CopyBendLeafRange','ReadHomes'):
            assert label.encode()+bytes(1) in dll,('missing compiled Gables hook',label)
        for text in ('Bend owner count','Bend house registration ','Bend house winding ',
                     'Incomplete Bend house ','Bend footing tag ','Bend footing shape ','Cherry shell '):
            assert text.encode('utf-16-le') in dll,('missing Gables guard',text)
        assert digest(code)==releaseCode,'different managed build'
    # Embedded geometry, labels, chapter text, compressed atlas, and all
    # predecessor code paths use precisely the unchanged Bend inputs.
    result=bend['signed'](app,player,live,False)
    return dict(code=digest(code),**result)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    app=args.player
    player=None
    control=args.control
    live=prior if control else assets
    if app:
        assert app.resolve().is_relative_to(Path.cwd())and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    audit=inventory(live,player,control)
    for path in frozen:
        if path.startswith(('Unity/Packages/','Unity/ProjectSettings/')):
            trusted(path)
            if not control:assert digest(Path(path))==frozen[path][1],('changed configuration',path)
    if not control:
        for name,text in approved.items():
            assert (live/'Amherst'/name).read_bytes()==text.encode(),('unreviewed code',name)
        assert digest(live/'Amherst/BendHouses.cs.meta')=='018fbcaf0c1afcf50be8a8468b87e24d035e9a126d82a8db7e85327e4167e94c'
    source,account=porch['parcel'](live)
    geometry=porch['identity'](live)
    geometry.update(stroll['check'](live,live/'Resources'))
    geometry.update(bend['additional'](live,live/'Resources'))
    geometry.update(porch=porch['sidecar'](live/'Resources/PorchDistance.bytes',source))
    geometry.update(houses=pieces(live,approved['BendHouses.cs']))
    actual=signed(app,player,live,control)if player else None
    return dict(mode='Bend control'if control else 'Gables candidate',baseline=base.name,
                assets=audit,geometry=geometry,cherry=account,signedPlayer=actual)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
