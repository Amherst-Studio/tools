"""From the project root, verify the frozen source and signed LindenBrook game.
Use --control to exercise the signed LindenPond baseline. Otherwise --changes
must pin all C# or metadata additions/replacements relative to linden-pond-01.
First run records the candidate hashes. Supply --manifest --dll --cdhash on replay.
"""
import argparse,json,re,runpy
from hashlib import sha256
from pathlib import Path

if not __debug__:raise RuntimeError('Enable Python assertions')
base=Path('.source-versions/linden-pond-01')
manifest0='a87b16f4944cccc35cb7a1e40ccd99acc25d04dcc054b79705d51b8635cb6217'
dll0='bbaf2ea3dd004f495ee80843ae43f263165c7be6a91dfa2afcecc87f53801225'
cd0='8f2c0e335c5538afdab7282f2efb1c0f03f5359b'
source=base/'scripts/field/linden/check.py'
assert base.resolve()==Path.cwd()/base and not source.is_symlink()
assert sha256(source.read_bytes()).hexdigest()=='f4547fddeb6bb49bbaf7fcb69aeedfbc0df67611da61003c9c5980aeec38c6d8'
# Use the exact snapshot and package readers that checked LindenPond. Only
# the permitted source delta and the new release identity differ here.
linden=runpy.run_path(str(source))
read,digest,h=(linden[k]for k in ('read','digest','h'))
assert digest(base/'version.json')==manifest0
original=read(base/'version.json')
files0=original['files']
assert len(files0)==2424

def delta(root,now,approved):
    assert isinstance(approved,dict) and approved
    assert all(re.fullmatch(r'Unity/Assets/Amherst/[A-Za-z0-9_]+\.cs(?:\.meta)?',k)
               and isinstance(v,str) and re.fullmatch('[a-f0-9]{64}',v) for k,v in approved.items())
    assert any(k.endswith('.cs')for k in approved)
    assert files0.keys()<=now.keys(),('removed source files',sorted(files0.keys()-now.keys()))
    changed={k for k,v in now.items() if files0.get(k)!=v}
    docs={'README.md','ARCHITECTURE.md','ASSET-STORAGE.md'}
    other={k for k in changed if k.startswith('scripts/')or k in docs}
    jobs={}
    if 'package.json' in changed:
        pkg=h['pinned'](base/'package.json',files0['package.json'][1])
        a,b=read(pkg),read(root/'package.json')
        sa,sb=a.pop('scripts'),b.pop('scripts')
        assert a==b and sa.items()<=sb.items(),'existing script or package settings changed'
        jobs={k:sb[k]for k in sorted(sb.keys()-sa.keys())}
        assert jobs and all(isinstance(v,str)and v for v in jobs.values())
        other.add('package.json')
    assert changed-other==approved.keys(),('incorrect change list',sorted((changed-other)^approved.keys()))
    for k,v in approved.items():
        assert now[k][1]==v and (k not in files0 or files0[k][1]!=v),('unapproved digest',k)
        mate=k.removesuffix('.meta')
        assert mate in now and mate+'.meta' in now and now[k][2]==0o644,k
    return dict(approved=approved,nonPlayer=sorted(other),addedScripts=jobs)

def signed(app,files,control):
    expected='Amherst LindenPond.app' if control else 'Amherst LindenBrook.app'
    assert app.resolve()==app and app.name==expected,('wrong player',app)
    result=linden['player'](app,files)
    code=(app/'Contents/Resources/Data/Managed/Assembly-CSharp.dll').read_bytes()
    assert sha256(code).hexdigest()==result['dll']
    names=('HawthornSole','HawthornCadence','CarSurface','ReleaseCarSurfaces',
           'LindenTraffic','ReadSkips','TickPondSkips','PondSkipTour','DrawPondSkips')
    keys=('amherst.puffers.skips.v1','-pondSkipTour','AMHERST skip timing, retry, timeout and records passed')
    for name in names:assert name.encode()+b'\0' in code,('missing compiled hook',name)
    for key in keys:assert key.encode('utf-16-le') in code,('missing compiled key',key)
    result['lindenHooks']=list(names)
    if control:
        assert result['dll']==dll0 and result['cdhash']==cd0
    else:
        assert result['dll'] not in (dll0,h['trialCode'],'7987bf7339f061af5802fb9642a6dd9ada6121f616b6e0588da403b3150cc960')
        assert result['cdhash'] not in (cd0,'66a4a329e4229bd5d3f10ef20c56f852a199516c','0b9e7a0a98d7b28eac34ce1661e33020d9a354c6')
    return result

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    for k in ('player','snapshot','changes'):cli.add_argument('--'+k,type=Path)
    for k in ('dll','cdhash','manifest'):cli.add_argument('--'+k)
    args=cli.parse_args()
    if args.control:
        if args.snapshot or args.changes:cli.error('Control uses frozen linden-pond-01')
        args.snapshot=base
        args.player=args.player or Path('Amherst LindenPond.app')
    elif not all((args.player,args.snapshot,args.changes)):
        cli.error('Provide --player, --snapshot and --changes')
    root,now,manifest=linden['snapshot'](args.snapshot)
    if args.manifest:assert manifest==args.manifest,('unexpected manifest',manifest)
    report=dict(baseline=base.name,baselineSHA256=manifest0,snapshot=root.name,manifest=manifest,files=len(now))
    if args.control:
        assert manifest==manifest0 and now==files0
    else:
        report['changes']=delta(root,now,read(args.changes))
        report['changesSHA256']=digest(args.changes)
    files={str(Path(k).relative_to('Unity/Assets')):root/k for k in now if k.startswith('Unity/Assets/')}
    # The single historical cell delta in world() is relative to Gables.
    # Relative to LindenPond all cells are byte-identical by the manifest.
    report['unchangedWorldCells']=h['world'](files)['totalCells']
    report['subject']=h['parcel'](files)
    result=signed(args.player.absolute(),files,args.control)
    for key in ('dll','cdhash'):
        if getattr(args,key):assert result[key]==getattr(args,key),(key,result[key])
    return dict(**report,signedPlayer=result)

if __name__=='__main__':print(json.dumps(main(),indent=2,allow_nan=False))
