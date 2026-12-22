"""CPU-only preflight for the Brook canopy candidate. Run with Python + NumPy.
  .cache/alignment/tools/bin/python -IB preflight.py canopy.patch .source-versions/linden-brook-01
Only the two input paths are read. The original C# and interpolation checks
are embedded verbatim. Uses /usr/bin/patch and the local .NET SDK specified
in the checker. No live project edits, Unity launch or Metal compilation.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def require(ok,message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


PATCH="48cb17ee3b930643b005070c56fee6a0951a4f9e12e79788e57843ca3f6c6fee"
FILES={
    "Amherst/Woodland.cs":(
        "40917e68577861a24fc6eaec448029d6a1471e43e4646f9090f557616181c15a",
        "d8db2f4c92d6830f8380e93d9f866ae404866852213a728a7faa0c84b2ba96cc"),
    "Resources/GroundMix.shader":(
        "6eb510ee02e85196b91ee2c271bd3ea7eb612988667bbb23e2b6933a1b388361",
        "d010328e0ef0a55a13956f143eb91e48a111a8353c9dabb2f2ac34e439ddef58"),
}
INDEX="20c928fb08049871625e82fd9693fdb5a7eab55ca1d47fd653fc3027cc8094d7"
PAGE_INPUT="f498f395fd5e4f2b562d903a5679304d5c9452075278c9cc2d530a2536a5c43b"
ORACLES={
    "check.py":"427dadad9bb83fe38e353b97f32b848ab620733a8b828c102a77d9de06eecdb8",
    "coverage.py":"e0417a06ac94846ff872978b583a608228ff89380e6f9d6db8b32458b920ceaf",
}


def place(path,content):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("xb") as dst:
        dst.write(content)


def stage(base,patch,scratch):
    require(digest(patch)==PATCH,"unreviewed canopy patch")
    original=scratch/".source-versions/linden-brook-01/Unity/Assets"
    target=scratch/"Unity/Assets"
    for name,(before,after) in FILES.items():
        data=(base/name).read_bytes()
        require(digest(data)==before,"baseline changed: "+name)
        place(original/name,data)
        place(target/name,data)
    # The approved diff contains only two fixed filenames. Apply those
    # bytes once inside a fresh directory, never to the provided baseline.
    subprocess.run(["/usr/bin/patch","-s","-f","-F","0","-p1"],input=patch,cwd=scratch,check=True)
    for name,(before,after) in FILES.items():
        data=(target/name).read_bytes()
        require(digest(data)==after,"unexpected patched output: "+name)
        place(scratch/Path(name).name,data)
        print("Verified",name,after,flush=True)
    # Keep the original offsets and only copy the byte ranges consumed
    # by the oracles. No full world copy or symlink to the input snapshot.
    rel=Path("StreamingAssets/Amherst")
    data=(base/rel/"index.bin").read_bytes()
    require(digest(data)==INDEX,"unexpected map index")
    place(original/rel/"index.bin",data)
    index=json.loads(data)
    witness=hashlib.sha256()
    with (base/rel/"world.bin").open("rb") as src, (original/rel/"world.bin").open("xb") as dst:
        for x in range(1,8):
            for y in range(-11,-4):
                start,size,_=index[f"{x},{y}"]
                src.seek(start)
                block=src.read(min(409600,size))
                require(len(block)==min(409600,size),"short world data")
                witness.update(block)
                dst.seek(start)
                dst.write(block)
    require(witness.hexdigest()==PAGE_INPUT,"unexpected packet data in the 49 sampled tiles")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("patch",type=Path)
    parser.add_argument("baseline",type=Path,help="snapshot root or Unity/Assets")
    args=parser.parse_args()
    base=args.baseline.resolve(strict=True)
    if (base/"Unity/Assets").is_dir():
        base=base/"Unity/Assets"
    require((base/"Amherst/Woodland.cs").is_file(),"expected snapshot root or Assets directory")
    # The caller can select an isolated parent directory with TMPDIR.
    # TemporaryDirectory guarantees a fresh exclusive directory per run.
    with tempfile.TemporaryDirectory(prefix="brook-canopy-") as out:
        scratch=Path(out)
        stage(base,args.patch.read_bytes(),scratch)
        env=dict(os.environ,TMPDIR=out,DOTNET_CLI_HOME=out,DOTNET_CLI_TELEMETRY_OPTOUT="1",
                 OPENBLAS_NUM_THREADS="1",OMP_NUM_THREADS="1")
        for name,source in (("check.py",CHECK_SOURCE),("coverage.py",COVERAGE_SOURCE)):
            data=source.encode()
            require(digest(data)==ORACLES[name],"embedded check changed: "+name)
            place(scratch/name,data)
            subprocess.run([sys.executable,"-IB",name],cwd=scratch,env=env,check=True)
    print("PASS — CPU evidence only. Native images and GPU timing are separate checks.")


# Existing standalone oracles, unmodified. Both run in the isolated workspace.
CHECK_SOURCE = '"""Standalone C# CPU oracle for .cache/brook-stream. No engine or GPU."""\n' + r"""import json,os,subprocess,struct,zlib
from pathlib import Path
p=Path(__file__).resolve().parent
work=p/'work';work.mkdir(exist_ok=True)
tool=Path('/Applications/Unity/Hub/Editor/6000.7.0f1/Unity.app/Contents/Resources/Scripting/DotNetSdk')
csc=next(tool.glob('sdk/*/Roslyn/bincore/csc.dll'))
ref=next(tool.glob('packs/Microsoft.NETCore.App.Ref/*/ref/net*/System.Runtime.dll')).parent
env=dict(os.environ,DOTNET_CLI_HOME=str(work),DOTNET_NOLOGO='1',DOTNET_CLI_TELEMETRY_OPTOUT='1',TMPDIR=str(work))
src=(p/'Woodland.cs').read_text()
method=src[src.index('        static bool CanopyField('):src.index('        void StampRoots(')]
before=Path('.source-versions/linden-brook-01/Unity/Assets/Amherst/Woodland.cs').read_text()
old=before[before.index('            System.Array.Clear(contactField'):before.index('            groundContact.LoadRawTextureData')]
new=src[src.index('            System.Array.Clear(contactField'):src.index('            groundMix.SetFloat("_CanopyField"')]
assert old.replace('int id=j*288+i;', 'int id=2*(j*288+i);')==new
(work/'Oracle.cs').write_text('using System;\nclass Oracle {\n'+method+'''
static int Cell(byte[] pixels,int x,int y){
    x=Math.Clamp(x,0,143);y=Math.Clamp(y,0,143);
    int code=pixels[8*(x+y*288)+3];
    return code==9||code==10||code==13?1:0;
}
static void Main(){
    byte[] pixels=new byte[288*288*4],halo=new byte[152*152],field=new byte[288*288*2];
    int checks=0;
    using var raw=Console.OpenStandardInput();
    for(int n=0;n<49;n++){
        int j=0;
        while(j<pixels.Length){int k=raw.Read(pixels,j,pixels.Length-j);if(k==0)throw new Exception("input");j+=k;}
        for(int i=0;i<field.Length;i+=2)field[i]=(byte)(i+n);
        if(!CanopyField(pixels,halo,field))throw new Exception("Rejected");
        for(int y=-2;y<=145;y++)for(int x=-2;x<=145;x++){
            int expect=Cell(pixels,x,y)+Cell(pixels,x+2,y+1)+Cell(pixels,x-2,y-1)+Cell(pixels,x+1,y-2)+Cell(pixels,x-1,y+2);
            int count=(int)MathF.Round(5*(field[2*((x+2)+(y+2)*288)+1]/255f));
            if(expect!=count)throw new Exception("Count");
            checks++;
        }
        for(int i=0;i<field.Length;i+=2)if(field[i]!=(byte)(i+n))throw new Exception("Changed contact red");
        pixels[pixels.Length-1]^=1;
        if(CanopyField(pixels,halo,field))throw new Exception("Missing coverage fallback");
    }
    Array.Clear(field);
    if(!CanopyField(null,halo,field)||Array.Exists(field,x=>x!=0))throw new Exception("Empty upload");
    Console.WriteLine($"Validated {checks} counts at every class and halo coordinate on all 49 pages. Red preserved. Missing and nonuniform fallback passed.");
}
}
''')
refs=['-r:'+str(ref/(n+'.dll')) for n in ['System.Runtime','System.Console','System.Memory','netstandard']]
subprocess.run([tool/'dotnet',csc,'-nologo','-noconfig','-parallel-','-target:exe','-out:Oracle.dll',*refs,'Oracle.cs'],check=True,cwd=work,env=env)
version=next((tool/'shared/Microsoft.NETCore.App').iterdir()).name
(work/'Oracle.runtimeconfig.json').write_text(json.dumps({'runtimeOptions':{'tfm':ref.name,'framework':{'name':'Microsoft.NETCore.App','version':version}}}))
base=Path('.source-versions/linden-brook-01/Unity/Assets/StreamingAssets/Amherst')
I=json.loads((base/'index.bin').read_text())
with (base/'world.bin').open('rb')as f, subprocess.Popen([tool/'dotnet','Oracle.dll'],cwd=work,env=env,stdin=subprocess.PIPE)as proc:
 for x in range(1,8):
  for y in range(-11,-4):
   off,size,n=I[f'{x},{y}'];f.seek(off)
   b=zlib.decompressobj().decompress(f.read(min(409600,size)),430000)
   r=4+struct.unpack('<i',b[:4])[0];pixels=b[r:r+288*288*4]
   assert len(pixels)==288*288*4
   proc.stdin.write(pixels)
 proc.stdin.close()
 assert proc.wait()==0
"""

COVERAGE_SOURCE = '"""Compare canopy interpolation formulae, including jitter that leaves the page.\nRun with .cache/alignment/tools/bin/python -IB .cache/brook-stream/coverage.py.\nThis is a Float32 CPU comparison, not a Metal or rendered-image measurement.\n"""\n' + r"""import json,struct,zlib
from pathlib import Path
import numpy as np
base=Path('.source-versions/linden-brook-01/Unity/Assets/StreamingAssets/Amherst')
index=json.loads((base/'index.bin').read_text())
offsets=((0,0),(2,1),(-2,-1),(1,-2),(-1,2))
rng=np.random.default_rng(1121)
p=rng.uniform(-1.267,145.267,size=(2,65536)).astype('f')
p[:,:16]=np.array([[-1.267,-.5,.5,145.267]*4,[-1.267]*4+[-.5]*4+[.5]*4+[145.267]*4],dtype='f')
def sample(t,x,y,halo):
 sx,sy=x-.5,y-.5
 ix,iy=np.floor(sx),np.floor(sy)
 fx,fy=sx-ix,sy-iy
 a,b=ix.astype(int)+halo,iy.astype(int)+halo
 def tap(j,i):
  u,v=a+i,b+j
  if halo:
   assert np.min(u)>=0 and np.max(u)<148 and np.min(v)>=0 and np.max(v)<148
   return t[v,u]
  return t[np.clip(v,0,143),np.clip(u,0,143)]
 def lerp(u,v,w):return u+(v-u)*w
 return lerp(lerp(tap(0,0),tap(0,1),fx),lerp(tap(1,0),tap(1,1),fx),fy)
with (base/'world.bin').open('rb')as f:
 for key in ('6,-7','5,-6','4,-8','5,-7'):
  off,size,_=index[key];f.seek(off)
  b=zlib.decompressobj().decompress(f.read(min(409600,size)),430000)
  raw=np.frombuffer(b,np.uint8,count=288**2*4,offset=4+struct.unpack('<i',b[:4])[0]).reshape(288,288,4)
  a=raw[::2,::2,3]
  assert np.all(raw[:,:,3]==np.repeat(np.repeat(a,2,axis=0),2,axis=1))
  trees=np.isin(a,[9,10,13]).astype('f')
  halo=np.pad(trees,4,'edge')
  counts=sum(halo[2+v:150+v,2+u:150+u] for u,v in offsets)
  packed=(counts*51).astype('u1')
  decoded=np.round(np.float32(5.)*(packed.astype('f')/255))
  old=sum(sample(trees,p[0]+u,p[1]+v,0) for u,v in offsets)*np.float32(.2)
  new=sample(decoded,p[0],p[1],2)*np.float32(.2)
  err=np.abs(old-new)
  print(key,len(err),old.dtype,'max abs',err.max(),'mean abs',err.mean())
  assert np.max(err)<1e-5
"""


if __name__=="__main__":
    try:
        main()
    except (OSError,ValueError,KeyError,subprocess.CalledProcessError) as error:
        sys.exit(f"Canopy preflight failed: {error}")
