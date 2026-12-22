"""Verify a signed, code-only Linden release from the repository root.
--changes is a JSON object mapping Unity/Assets/Amherst/*.cs and *.cs.meta
paths to SHA-256. First run records hashes. Supply --dll and --cdhash on replay.
"""
import argparse,json,plistlib,re,runpy,subprocess
from pathlib import Path
from hashlib import sha256

if not __debug__:raise RuntimeError('Assertions required')
def sha(b):return sha256(b).hexdigest()
def unique(pairs):
    out=dict(pairs)
    assert len(pairs)==len(out),'duplicate JSON key'
    return out
def read(path):return json.loads(path.read_bytes(),object_pairs_hook=unique)
guard=Path('scripts/field/hawthorn/check.py')
assert sha(guard.read_bytes())=='bf93c0f7bc28483bd876609241c7c3c5a9a0efee59c116151e92e3ba897f9426'
h=runpy.run_path(str(guard))
old=h['trial']
digest=h['digest']
assert digest(old/'version.json')==h['trialManifest']
baseline=read(old/'version.json')
bend=h['bend']
assets=Path('Unity/Assets')

def snapshot(root):
    here=(Path.cwd()/'.source-versions').absolute()
    root=(here/root if root.parent==Path('.') else root.absolute())
    assert root.parent==here and root.resolve()==root and re.fullmatch('[a-z0-9][a-z0-9-]{0,63}',root.name),root
    manifest=root/'version.json'
    assert not manifest.is_symlink()
    data=read(manifest)
    assert data['editor']==baseline['editor'] and data['version']==1
    # Include every regular file in the snapshot, even outside the usual
    # project globs. Unexpected links or extras are never silently ignored.
    actual={}
    for item in root.rglob('*'):
        assert not item.is_symlink(),item
        if item.is_dir() or item==manifest:continue
        assert item.is_file(),item
        st=item.stat()
        actual[item.relative_to(root).as_posix()]=[st.st_size,digest(item),st.st_mode&0o777]
    expected=data['files']
    mismatch=[k for k in expected.keys()|actual.keys() if expected.get(k)!=actual.get(k)]
    assert not mismatch,('snapshot mismatch',sorted(mismatch)[:10])
    return root,actual,digest(manifest)

def delta(root,now,approved):
    orig=baseline['files']
    assert approved and isinstance(approved,dict)
    assert all(re.fullmatch(r'Unity/Assets/Amherst/[A-Za-z0-9_]+\.cs(?:\.meta)?',k)
               and re.fullmatch('[a-f0-9]{64}',v) for k,v in approved.items())
    assert any(k.endswith('.cs') for k in approved)
    assert not orig.keys()-now.keys(),('removed snapshot files',sorted(orig.keys()-now.keys()))
    changed={k for k,v in now.items() if orig.get(k)!=v}
    docs={'README.md','ARCHITECTURE.md','ASSET-STORAGE.md'}
    other={k for k in changed if k.startswith('scripts/') or k in docs}
    jobs={}
    if 'package.json' in changed:
        pkg=h['pinned'](old/'package.json',orig['package.json'][1])
        a,b=read(pkg),read(root/'package.json')
        sa,sb=a.pop('scripts'),b.pop('scripts')
        assert a==b and sa.items()<=sb.items(),'existing scripts or package settings changed'
        jobs={k:sb[k]for k in sorted(sb.keys()-sa.keys())}
        assert jobs and all(isinstance(v,str)for v in jobs.values())
        other.add('package.json')
    changes=changed-other
    assert changes==approved.keys(),('incorrect change list',sorted(changes^approved.keys()))
    for k,v in approved.items():
        assert now[k][1]==v and (k not in orig or orig[k][1]!=v),('unapproved digest',k)
        mate=k.removesuffix('.meta')
        assert mate in now and mate+'.meta' in now and now[k][2]==0o644,k
    return dict(approved=approved,nonPlayer=sorted(other),addedScripts=jobs)

def player(app,files):
    folder=app/'Contents'
    info=plistlib.loads((folder/'Info.plist').read_bytes())
    assert (info['CFBundleIdentifier'],info['CFBundleExecutable'],info['CFBundlePackageType'])==('local.amherst.homecoming','Amherst','APPL')
    arch=subprocess.check_output(['lipo','-archs',folder/'MacOS/Amherst'],text=True).split()
    assert arch==['arm64']
    subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
    sig=subprocess.run(['codesign','--display','-vvv',app],capture_output=True,check=True,text=True).stderr
    assert {'Identifier=local.amherst.homecoming','Signature=adhoc'}<=set(sig.splitlines())
    cdhash=re.search(r'^CDHash=([a-f0-9]{40})$',sig,re.M).group(1)
    checks=runpy.run_path(str(h['trusted']('scripts/check-unityfs.py')))['check'](app)
    data=folder/'Resources/Data'
    archive=digest(data/'data.unity3d')
    assert archive==h['trialData'],('changed Hawthorn UnityFS archive',archive)
    stream={k:v for k,v in files.items()if k.startswith('StreamingAssets/')and not k.endswith('.meta')}
    actual={str(Path('StreamingAssets')/p) for p in h['paths'](data/'StreamingAssets')}
    assert len(stream)==23 and stream.keys()==actual,('stream inventory',stream.keys()^actual)
    for k,v in stream.items():h['pinned'](data/k,digest(v))
    raw=(data/'Managed/Assembly-CSharp.dll').read_bytes()
    methods=h['compiled_anchors'](raw,False)
    packed=bend['compiled'](data,h['Embedded'](files))
    assert len(packed['embeddedBytes'])==72 and packed['atlasBC1']==bend['streetPin']
    bend['hearth']['glass_in_player'](data,False)
    center=sha(bend['ridge']['central'](data))
    assert center=='28604d808399e618c5a1563a911324ec93a3c55e1b62b6bb69b02638f9f23db3'
    return dict(path=str(app),arch=arch,signature='ad hoc',cdhash=cdhash,dll=sha(raw),
                contacts=methods,archive=archive,unityFS=checks,streams=len(stream),
                centralBC1=center,embeddedCount=len(packed['embeddedBytes']),**packed)

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    for key in ('player','snapshot','changes'):cli.add_argument('--'+key,type=Path,required=True)
    for key in ('dll','cdhash','manifest'):cli.add_argument('--'+key)
    args=cli.parse_args()
    app=args.player.absolute()
    assert app.resolve()==app and re.fullmatch(r'Amherst Linden[A-Za-z0-9]*\.app',app.name),app
    root,now,manifest=snapshot(args.snapshot)
    if args.manifest:assert manifest==args.manifest
    changes=delta(root,now,read(args.changes))
    files={str(Path(k).relative_to(assets)):root/k for k in now if k.startswith('Unity/Assets/')}
    world,subject=h['world'](files),h['parcel'](files)
    result=player(app,files)
    assert result['dll']!=h['trialCode'] and result['cdhash']!='66a4a329e4229bd5d3f10ef20c56f852a199516c','stale Hawthorn player'
    for key in ('dll','cdhash'):
        if getattr(args,key):assert result[key]==getattr(args,key),(key,result[key])
    return dict(baseline=old.name,snapshot=root.name,manifest=manifest,files=len(now),
                changesSHA256=digest(args.changes),changes=changes,world=world,subject=subject,signedPlayer=result)

if __name__=='__main__':print(json.dumps(main(),indent=2,allow_nan=False))
