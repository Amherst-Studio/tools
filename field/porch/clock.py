"""One player at a time from the project root. python3 -B scripts/field/porch/clock.py 'App.app' fresh-key clean"""
import argparse,fcntl,os,plistlib,re,subprocess,sys
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('app',type=Path)
parser.add_argument('key')
parser.add_argument('mode',choices=('shots','clean','warm','warmshots'))
a=parser.parse_args()
if not re.fullmatch('[a-z0-9-]+',a.key):parser.error('use lowercase key')
app=a.app.resolve()
if app.suffix!='.app':parser.error('pass a local signed .app')
# Descriptor released even on failure, no stale lockfile.
guard=open(__file__,'rb')
fcntl.flock(guard,fcntl.LOCK_EX|fcntl.LOCK_NB)
subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
exe=app/'Contents/MacOS'/plistlib.loads((app/'Contents/Info.plist').read_bytes())['CFBundleExecutable']
p=Path('output').resolve()/a.key
p.mkdir()
flags=['-amherstTest','-eastDrive','-wheelReplay','-checkPaint','-offscreenTour','-timingProbe','-force-metal','-screen-fullscreen','0','-screen-width','320','-screen-height','180','-driveClock','-logFile',str(p/'game.log')]
clean=a.mode in ('clean','warm')
warm=a.mode in ('warm','warmshots')
if clean:flags+=['-clockClean']
if warm:flags+=['-clockWarm']
with (p/'terminal.log').open('wb') as f:
 subprocess.run([exe,*flags],stdout=f,stderr=subprocess.STDOUT,check=True,env=dict(os.environ,AMHERST_OUTPUT=str(p)))
log=(p/'game.log').read_text(errors='replace')
if f'AMHERST drive clock clean={clean} warm={warm}' not in log:raise SystemExit('Missing drive clock or mode mismatch')
if 'AMHERST wheel replay passed' not in log:raise SystemExit('Wheel replay failed')
print('\n'.join(line for line in log.splitlines() if line.startswith('AMHERST ')),flush=True)
if not clean:subprocess.run([sys.executable,'-B','scripts/field/east/drive.py',p],check=True)
subprocess.run([sys.executable,'-B',Path(__file__).with_name('report.py'),p],check=True)
