"""Named, local source versions on APFS. No cleanup or in-place restore."""
from datetime import datetime, timezone
from pathlib import Path
import argparse, hashlib, json, re, subprocess, sys

root=Path(__file__).resolve().parent.parent
versions=root/'.source-versions'
parts=('src','scripts','public','native','Afterhours/refs','Afterhours/tools',
       'Unity/Assets','Unity/Packages','Unity/ProjectSettings',
       'package.json','package-lock.json','README.md','ARCHITECTURE.md',
       'CREDITS.md','AFTERHOURS.md','ASSET-STORAGE.md')
def require(condition,message):
    if not condition:raise SystemExit(message)
def local(path):
    require(not path.is_symlink() and path.resolve()==path,'Linked path excluded: '+str(path))
def inventory(where):
    files={}
    for part in parts:
        item=where/part
        local(item)
        for f in sorted(item.rglob('*') if item.is_dir() else [item]):
            local(f)
            if not f.is_file():continue
            key=f.relative_to(where).as_posix()
            with f.open('rb') as stream:
                h=hashlib.sha256()
                for b in iter(lambda:stream.read(1024*1024),b''):h.update(b)
            files[key]=[f.stat().st_size,h.hexdigest(),f.stat().st_mode&0o777]
    return files

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('mode',choices=('save','verify','compare'))
    parser.add_argument('label')
    opt=parser.parse_args()
    require(re.fullmatch('[a-z0-9][a-z0-9-]{0,63}',opt.label),'Use a short lowercase name')
    version=versions/opt.label
    local(versions);local(version)
    manifest=version/'version.json'
    if opt.mode=='save':
        require(sys.platform=='darwin','Use the Mac and its APFS volume for copy-on-write snapshots')
        require(not version.exists(),'Version already exists. Pick a new name.')
        source=inventory(root)
        version.mkdir(parents=True)
        for part in parts:
            target=version/part
            target.parent.mkdir(parents=True,exist_ok=True)
            subprocess.run(['/bin/cp','-cRp',root/part,target],check=True)
        require(source==inventory(version),'Copy or concurrent change detected. Snapshot unverified.')
        record=dict(version=1,utc=datetime.now(timezone.utc).isoformat(),
            editor=(version/'Unity/ProjectSettings/ProjectVersion.txt').read_text().splitlines()[0],
            files=source)
        with manifest.open('x') as stream:json.dump(record,stream,sort_keys=True,indent=1)
    else:
        local(manifest)
        source=json.loads(manifest.read_bytes())['files']
        current=inventory(version if opt.mode=='verify' else root)
        diff=[name for name in sorted(set(current)|set(source)) if current.get(name)!=source.get(name)]
        if diff:
            print(*diff,sep='\n')
            raise SystemExit(str(len(diff))+' changed files')
    print(opt.mode,opt.label,len(source),'files',sum(i[0] for i in source.values()),'bytes',
          hashlib.sha256(manifest.read_bytes()).hexdigest())
if __name__=='__main__':main()
