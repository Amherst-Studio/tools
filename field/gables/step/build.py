from pathlib import Path
import os,subprocess,json
def build(folder):
 home=Path(__file__).resolve().parent
 root=Path(os.environ.get('AMHERST_DOTNET_TOOLS','/Applications/Unity/Hub/Editor/6000.7.0f1/Unity.app/Contents/Resources/Scripting'))
 tool=root/'DotNetSdk'
 csc=next(tool.glob('sdk/*/Roslyn/bincore/csc.dll'))
 ref=next(tool.glob('packs/Microsoft.NETCore.App.Ref/*/ref/net*/System.Runtime.dll')).parent
 version=next((tool/'shared/Microsoft.NETCore.App').iterdir()).name
 core=root/'Managed/UnityEngine/UnityEngine.CoreModule.dll'
 assert core.is_file()
 target=folder/core.name
 if not target.exists():target.symlink_to(core)
 assert target.resolve()==core.resolve()
 folder=folder.resolve()
 opts=dict(os.environ,DOTNET_CLI_HOME=str(folder),DOTNET_NOLOGO='1',DOTNET_CLI_TELEMETRY_OPTOUT='1',TMPDIR=str(folder))
 cscargs=[tool/'dotnet',csc,'-nologo','-noconfig','-target:exe','-parallel-','-out:Exercise.dll']
 cscargs+=['-r:'+str(ref/(name+'.dll')) for name in ['System.Runtime','System.Console','System.Runtime.InteropServices','netstandard','System.Memory']]
 cscargs+=['-r:'+str(core),home/'GablesStep.cs',home/'Exercise.cs.txt']
 subprocess.run(cscargs,check=True,cwd=folder,env=opts)
 (folder/'Exercise.runtimeconfig.json').write_text(json.dumps({'runtimeOptions':{'tfm':ref.name,'framework':{'name':'Microsoft.NETCore.App','version':version}}}))
 def run(packet,points):
  inp=''.join(' '.join(str(float(v))for v in p)+'\n'for p in points)
  result=subprocess.run([tool/'dotnet','Exercise.dll',str(packet.resolve())],cwd=folder,env=opts,input=inp,text=True,capture_output=True)
  if result.returncode:raise RuntimeError(result.stderr[:1300])
  return list(map(float,result.stdout.splitlines()))
 return run
