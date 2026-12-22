"""Print the Gables archive patch after independent freeze verification.

Pass the approved 64-character manifest SHA-256 from the source snapshot
report. No files are written. This never infers the expected hash from the
candidate or a current checkout. Run from project root with assertions.
"""
from pathlib import Path
from difflib import unified_diff
from hashlib import sha256
import json, re, sys

if not __debug__:raise RuntimeError('Enable assertions')
assert len(sys.argv)==2 and re.fullmatch('[0-9a-f]{64}',sys.argv[1]),'Pass verified Gables manifest SHA-256'
path=Path('scripts/field/gables/check.py')
archive=Path('.source-versions/gables-release-01')
raw=(archive/'version.json').read_bytes()
assert sha256(raw).hexdigest()==sys.argv[1], 'Gables manifest mismatch'
files=json.loads(raw)['files']
assert files[str(path)][1]=='80a0d76b672ea7224147fd4d6506d63d3cf7dd2b63feff3c84ca5fb0be50491f'
assert (archive/path).read_bytes()==path.read_bytes()
assert sha256(path.read_bytes()).hexdigest()==files[str(path)][1]
assert files['Unity/Assets/Resources/Cherry.bytes'][1]=='e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796'
assert files['Unity/Assets/Amherst/BendHouses.cs.meta'][1]=='018fbcaf0c1afcf50be8a8468b87e24d035e9a126d82a8db7e85327e4167e94c'
assert len([p for p in files if p.startswith('Unity/Assets/')])==752
old=path.read_text()
changes=[
 ('Verify Gables against frozen Bend.','Verify frozen Gables against frozen Bend.'),
 ("assets=Path('Unity/Assets')",f"""endpoint=Path('{archive}')
gablesManifest=(endpoint/'version.json').read_bytes()
assert sha256(gablesManifest).hexdigest()=='{sys.argv[1]}'
gablesFiles=json.loads(gablesManifest)['files']
assert len(gablesFiles)=={len(files)}
assets=Path('Unity/Assets')"""),
 ("root=base if control else Path('.')","root=base if control else endpoint"),
 ("live=prior if control else assets","""live=prior if control else endpoint/assets
    if not control:
        for name,(_,pin,_) in gablesFiles.items():
            if name.startswith(('scripts/field/gables/', 'scripts/field/bend/')):
                assert digest(endpoint/name)==pin,('damaged archive',name)"""),
 ("if not control:assert digest(Path(path))", "if not control:assert digest(endpoint/path)"),
 ("assert digest(code)==releaseCode,'different managed build'", """assert digest(code)==releaseCode,'different managed build'
        assert digest(player/'data.unity3d')=='9e53f26661b2401e6d2c1af21c6e7ecb11875c1cc753873d098480bb121724bc'"""),
 ("'Gables candidate'","'frozen Gables'")]
new=old
for before,after in changes:
    assert new.count(before)==1,before
    new=new.replace(before,after)
compile(new,str(path),'exec')
sys.stdout.writelines(unified_diff(old.splitlines(True),new.splitlines(True),'a/'+str(path),'b/'+str(path)))
