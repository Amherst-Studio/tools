"""Capture or rebuild the code-only overlay on a frozen Hawthorn world.
Keep the working Gables editor project unchanged after a single exclusive build.
"""
import argparse, subprocess, hashlib, json, re, os, sys, runpy
from pathlib import Path
from uuid import UUID, uuid5
if not __debug__:raise RuntimeError('Use assertions')
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('source',type=Path,help='sparse *.cs directory directly under scripts/field/linden')
parser.add_argument('key',help='new player suffix, for example Linden')
parser.add_argument('label',help='unused source version')
parser.add_argument('--prepare',action='store_true',help='no Unity build')
parser.add_argument('--brook',action='store_true',help='use the frozen LindenPond baseline')
args=parser.parse_args()
key,label=args.key,args.label
assert re.fullmatch(r'Linden[A-Za-z0-9]*',key) and re.fullmatch(r'linden-[a-z0-9-]+',label)
if args.brook:
 assert key.startswith('LindenBrook') and label.startswith('linden-brook-')
here=Path('scripts/field/brook' if args.brook else 'scripts/field/linden')
assert args.source.parent==here and args.source.resolve()==Path.cwd()/args.source and args.source.is_dir()
assert not os.path.lexists('Unity/Temp/UnityLockfile')
assert not os.path.lexists(Path('.source-versions')/label)
for name in ('Amherst Bridges.app',f'Amherst {key}.app'):assert not os.path.lexists(name),name
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def version(name,sha):
 v=Path('.source-versions')/name
 assert v.resolve()==Path.cwd()/v and digest(v/'version.json')==sha
 return v,json.loads((v/'version.json').read_bytes())['files']
_,live=version('gables-release-01','2b17fe9c2bbb9f6d291a22c090f6a951c459e0307f6ce4e225b2645b96c8492c')
if args.brook:
 model,base=version('linden-pond-01','a87b16f4944cccc35cb7a1e40ccd99acc25d04dcc054b79705d51b8635cb6217')
else:
 model,base=version('hawthorn-native-01','5e3a2aa2ffd07a234172381079b81b3d0b70a3850334f90381d0b85d5aa39168')
inv=runpy.run_path('scripts/source-snapshot.py')['inventory']
def project(data):return {k:v for k,v in data.items() if k.startswith('Unity/')}
assert inv(model.resolve())==base
before=inv(Path.cwd())
assert project(live)==project(before) and project(live).keys()<=project(base).keys()
root=Path('.cache')/label
assert not os.path.lexists(root) and root.resolve()==Path.cwd()/root
root.mkdir()
saved=root/'original'
source=root/'inputs'
used=root/'used'
def copy(f,target):
 assert not os.path.lexists(target) and f.is_file() and not f.is_symlink()
 target.parent.mkdir(exist_ok=True,parents=True)
 subprocess.run(['/bin/cp','-cp',f,target],check=True)
 assert digest(f)==digest(target)
def stage_overlay(directory, destination, baseline):
 files={f.name:f for f in directory.iterdir()}
 expected=None
 if directory.name=='first':
  shared=directory.with_name({'linden':'pond','brook':'side'}[directory.parent.name])
  assert shared.is_dir() and shared.resolve()==Path.cwd()/shared
  expected=json.loads(directory.with_suffix('.json').read_bytes())
  for target in expected:
   name=Path(target).name
   if name.endswith('.cs') and name not in files:files[name]=shared/name
 code={}
 for name,f in sorted(files.items()):
  assert re.fullmatch('[A-Z][a-zA-Z0-9]+[.]cs',name)
  p=Path('Unity/Assets/Amherst')/name
  copy(f,destination/p)
  code[str(p)]=digest(f)
  if str(p) in baseline:assert code[str(p)]!=baseline[str(p)][1]
  else:
   guid=uuid5(UUID('43bad441-be67-4de5-a378-501323205232'),p.name).hex
   meta=str(p)+'.meta'
   assert meta not in baseline
   with (destination/meta).open('x') as o:o.write('fileFormatVersion: 2\nguid: '+guid+'\n')
   code[meta]=digest(destination/meta)
 assert len(code)>5
 if expected is not None:assert code==expected,'First release overlay does not match its manifest'
 return code
code=stage_overlay(args.source,source,base)
with (root/'changes.json').open('x') as out:json.dump(code,out,indent=2,sort_keys=True)
delta=dict(code)
for k,v in project(base).items():
 if live.get(k)!=v and k not in delta:
  copy(model/k,source/k)
  delta[k]=v[1]
for k,s in delta.items():
 p=Path(k)
 assert digest(source/p)==s and p.resolve()==Path.cwd()/p
 if k in live:assert digest(p)==live[k][1]
 else:assert not os.path.lexists(p)
print('Ready',len(code),'code inputs,',len(delta),'total changes against working copy.')
if args.prepare:sys.exit()
log=Path('.cache/editor-Mac.log')
if log.exists():copy(log,root/'before.log')
touched=[]
try:
 for k in sorted(delta):
  p=Path(k)
  if k in live:
   assert digest(p)==live[k][1]
   (saved/p).parent.mkdir(exist_ok=True,parents=True)
   p.rename(saved/p)
  else:assert not os.path.lexists(p)
  touched.append(p)
  (source/p).rename(p)
 subprocess.run(['bash','scripts/next-court/build.sh',key],check=True)
 if args.brook:
  # Replace only NEW, byte-identical local data files with independent
  # copy-on-write clones. Never touch published players or executables.
  app=Path(f'Amherst {key}.app')
  signed=['codesign','--verify','--deep','--strict']
  reference=Path('Amherst LindenPond.app')
  for bundle in [reference,app]:
   assert bundle.resolve()==Path.cwd()/bundle
   subprocess.run(signed+[bundle],check=True)
  shared={}
  datum=Path('Contents/Resources/Data')
  folder=datum/'StreamingAssets/Amherst'
  clone=root/'clone'
  for rel in [datum/'data.unity3d',*(p.relative_to(app) for p in sorted((app/folder).glob('*.bin')))]:
   a,b=reference/rel,app/rel
   if b.stat().st_size<4*1024*1024:continue
   assert a.resolve()==Path.cwd()/a and b.resolve()==Path.cwd()/b
   if a.stat().st_mode!=b.stat().st_mode or a.stat().st_size!=b.stat().st_size:continue
   sig=digest(b)
   if sig!=digest(a):continue
   copy(a,clone)
   assert digest(clone)==sig and not clone.samefile(a)
   os.replace(clone,b)
   assert digest(b)==sig and not b.samefile(a)
   shared[str(rel)]=[b.stat().st_size,sig]
  subprocess.run(signed+[app],check=True)
  with (root/'copies.json').open('x') as out:json.dump(shared,out,indent=2)
  print('Verified',len(shared),'independent APFS data copies of',sum(v[0] for v in shared.values()),'bytes')
 for p in touched:assert digest(p)==delta[str(p)],p
 for action in ('save','verify'):
  subprocess.run([sys.executable,'-IB','scripts/source-snapshot.py',action,label],check=True)
finally:
 for p in reversed(touched):
  if os.path.lexists(p):
   (used/p).parent.mkdir(exist_ok=True,parents=True)
   p.rename(used/p)
  if str(p) in live:(saved/p).rename(p)
 if log.exists():copy(log,root/'editor.log')
 assert inv(Path.cwd())==before,'Check working inputs after build'
 print('Verified restoration of',len(before),'files.')
