"""Record an actual player drive at a fixed simulation rate. No frame files."""
import argparse,os,re,subprocess as sp,sys,time
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('key',type=str)
parser.add_argument('mode',choices=['henry','pine','pond','state','market','rotary','bridge','tunnel','rocky','garage','pleasant'])
args=parser.parse_args()
if not re.fullmatch('[A-Za-z0-9_-]+',args.key):parser.error('Choose a short output name')
root=Path(__file__).resolve().parent.parent
os.chdir(root)
player='Amherst Bridges.app' if os.getenv('AMHERST_PREVIEW')=='bridges' else 'Amherst.app'
sp.run(['codesign','--verify','--deep','--strict',player],check=True)
out=root/'output'/args.key
out.mkdir()
logfile=out/'player.log'
pipe=out/'frames.fifo'
movie=out/(args.mode+'.mp4')
# Only this script creates the pipe and its private output folder.
os.mkfifo(pipe,0o600)
cmd=[player+'/Contents/MacOS/Amherst','-amherstTest','-offscreenTour','-timingProbe','-filmDrive',
     '-verify-'+args.mode,'-force-metal','-screen-fullscreen','0','-screen-width','320','-screen-height','180',
     '-logFile',str(logfile)]
encode=['ffmpeg','-nostdin','-loglevel','error','-f','rawvideo','-pixel_format','rgb24',
        '-video_size','1920x1080','-framerate','30','-i',str(pipe),'-an','-vf',
        'vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:v','libx264','-preset','veryfast','-crf','20','-maxrate','14M','-bufsize','28M','-threads','4','-movflags','+faststart',str(movie)]
procs=[]
try:
    with (out/'capture.log').open('w') as log:
        encoder=sp.Popen(encode,stdout=log,stderr=log)
        procs.append(encoder)
        player=sp.Popen(cmd,env=dict(os.environ,AMHERST_OUTPUT=str(out)),stdout=log,stderr=log)
        procs.append(player)
        start=time.monotonic()
        while player.poll() is None:
            if encoder.poll() not in [None,0]:raise RuntimeError('Encoder stopped')
            if logfile.exists():
                content=logfile.read_text(errors='replace')
                if re.search('Exception:|AMHERST failed|error: shader',content,re.I):raise RuntimeError('Inspect '+str(logfile))
            if time.monotonic()-start>540:raise TimeoutError('Capture timeout')
            time.sleep(.5)
        if player.returncode!=0:raise RuntimeError('Player returned '+str(player.returncode))
        if encoder.wait(timeout=12)!=0:raise RuntimeError('Encoding failed')
    lines=[s for s in logfile.read_text().splitlines() if s.startswith('AMHERST ')]
    (out/'run.txt').write_text('\n'.join(lines)+'\n')
    assert any('offscreen '+args.mode+' drive passed' in s for s in lines)
    expected=int(re.search(r'AMHERST captured (\d+) frames','\n'.join(lines))[1])
    actual=int(sp.check_output(['ffprobe','-loglevel','error','-select_streams','v:0','-show_entries',
                  'stream=nb_frames','-of','csv=p=0',str(movie)]))
    assert actual==expected
    print(actual,'frames, %.2f seconds'%(actual/30),movie)
finally:
    for proc in procs:
        if proc.poll() is None:
            proc.terminate()
            try:proc.wait(timeout=5)
            except sp.TimeoutExpired:proc.kill();proc.wait()
    if pipe.is_fifo():pipe.unlink()
