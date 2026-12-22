"""Build one isolated property trial with the existing Unity import cache.
Run from the project root. The Gables manifest and the new release input
list are checked before the first swap. Each prior file moves back intact.
"""
import hashlib, json, os, re, runpy, subprocess, sys
from pathlib import Path
from uuid import UUID, uuid5
if not __debug__:raise RuntimeError('Assertions required')
if len(sys.argv)!=4:raise SystemExit('Use build.py .cache/trial AppSuffix fresh-version-name')
trial,key,label=Path(sys.argv[1]),sys.argv[2],sys.argv[3]
assert re.fullmatch(r'Hawthorn[A-Za-z0-9]*',key) and re.fullmatch(r'hawthorn-[a-z0-9-]+',label)
assert trial.parent==Path('.cache') and trial.resolve()==Path.cwd()/trial and trial.is_dir()
assert not Path('Unity/Temp/UnityLockfile').exists()
assert not (Path('.source-versions')/label).exists()
for name in ('Amherst Bridges.app',f'Amherst {key}.app'):
 assert not os.path.lexists(name),name
def snapshot(action,version):
 subprocess.run([sys.executable,'-IB','scripts/source-snapshot.py',action,version],check=True)
def digest(f):
 with f.open('rb') as source:return hashlib.file_digest(source,'sha256').hexdigest()
def copy(f,target):
 assert not os.path.lexists(target)
 target.parent.mkdir(exist_ok=True,parents=True)
 subprocess.run(['/bin/cp','-cp',f,target],check=True)
 assert digest(f)==digest(target)
version='gables-release-01'
snapshot('verify',version)
record=Path('.source-versions')/version/'version.json'
assert digest(record)=='2b17fe9c2bbb9f6d291a22c090f6a951c459e0307f6ce4e225b2645b96c8492c'
manifest=json.loads(record.read_bytes())['files']
# Tooling and release notes may have evolved since Gables. The source
# Unity project must still be exactly Gables. Check the entire live tree
# against its own pre-swap inventory, including current docs and utilities.
inventory=runpy.run_path('scripts/source-snapshot.py')['inventory']
before=inventory(Path.cwd())
def project(data):
 return {k:v for k,v in data.items() if k.startswith('Unity/')}
assert project(before)==project(manifest),'Unexpected Unity input changes'
asset=Path('Unity/Assets')
allowed=set()
for folder,names in [
 ('Resources','BendFronts.bytes BendLeaves.bytes Cherry.bytes CurbMargins.bytes LoopPackets.bytes LoopPlants.json YardSurface.bytes'),
 ('StreamingAssets/Amherst','index.bin walks.bin world.bin'),
 ('Amherst','BendFronts.cs BendHouses.cs Homecoming.cs Neighborhood.cs PlayCheck.cs Stroll.cs WorldData.cs')]:
 for name in names.split(): allowed.add(asset/folder/name)
added=set()
for name in ('GablesGarden','GablesStep','HawthornWalk'):
 cs=asset/'Amherst'/(name+'.cs')
 added.update((cs,cs.with_suffix('.cs.meta')))
def sid(f):
 return uuid5(UUID('43bad441-be67-4de5-a378-501323205232'),f.name).hex
run=trial/('build-'+key)
run.mkdir()
source=run/'trial'
saved=run/'protected'
made=run/'used'
sha={}
for f in sorted(allowed|added):
 assert f.resolve()==Path.cwd()/f
 if f in allowed:
  assert digest(f)==manifest[str(f)][1],('Changed source',f)
 else:
  assert str(f) not in manifest and not os.path.lexists(f),f
 dst=source/f
 if f.suffix=='.meta':
  dst.parent.mkdir(exist_ok=True,parents=True)
  with dst.open('x') as o:o.write('fileFormatVersion: 2\nguid: '+sid(f)+'\n')
 else:
  src=trial/f
  assert src.is_file() and src.resolve()==Path.cwd()/src
  copy(src,dst)
 sha[str(f)]=digest(dst)
 if f in allowed:assert sha[str(f)]!=manifest[str(f)][1],('Unexpected no-op',f)
with (run/'used.json').open('x') as out:json.dump(sha,out,indent=2,sort_keys=True)
log=Path('.cache/editor-Mac.log')
if log.exists():copy(log,run/'prior-editor.log')
touched=[]
try:
 for f in sorted(allowed|added):
  if f in allowed:
   assert digest(f)==manifest[str(f)][1],f
   (saved/f).parent.mkdir(exist_ok=True,parents=True)
   f.rename(saved/f)
  else:assert not os.path.lexists(f)
  touched.append(f)
  (source/f).rename(f)
 subprocess.run(['bash','scripts/next-court/build.sh',key],check=True)
 for f in touched:assert digest(f)==sha[str(f)],('Unexpected import edit',f)
 snapshot('save',label)
 snapshot('verify',label)
finally:
 # Retain the entire candidate, even if the editor touches it during import.
 for f in reversed(touched):
  if os.path.lexists(f):
   (made/f).parent.mkdir(exist_ok=True,parents=True)
   f.rename(made/f)
  if f in allowed:(saved/f).rename(f)
 for f in touched:
  if f in allowed:assert digest(f)==manifest[str(f)][1]
  else:assert not os.path.lexists(f)
 if log.exists():copy(log,run/'editor.log')
 print('Restored original Unity files and preserved the trial inputs.')
 assert inventory(Path.cwd())==before,'Live inputs differ after restoration'
print('Signed native trial and original project verified.')
