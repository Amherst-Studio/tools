"""Extract the single uninterrupted crossing and walk to the rightmost green door."""
from pathlib import Path
from itertools import groupby
from operator import itemgetter
import csv,sys,subprocess as sp,json,math
if not __debug__:raise RuntimeError("Enable assertions")
folder=Path(sys.argv[1])
frames=folder/'frames'
trace=folder/'wild-walk.csv'
with trace.open() as f: rows=list(csv.DictReader(f))
assert len(rows)==1485 and len(list(frames.glob('*.jpg')))==len(rows)
assert "AMHERST Wildwood walk passed frames=1485 shots=6 doors=4" in (folder/'run.txt').read_text()
for i,row in enumerate(rows):
    assert int(row['frame'])==i and (frames/f'{i:04d}.jpg').stat().st_size>8192
    assert all(math.isfinite(float(v)) for k,v in row.items() if k not in ('shot','key'))
    assert abs(float(row['stepY']))<.025 and .03<float(row['foot'])<float(row['head'])<.98
    if i:assert .053<float(row['advance'])<.056
if len(sys.argv)>2:
    with (Path(sys.argv[2])/'wild-walk.csv').open() as f:old=list(csv.DictReader(f))
    assert len(rows)==len(old)
    for a,b in zip(rows,old):
        assert a['shot']==b['shot'] and a['key']==b['key']
        for name in ('east','south','floor','eyeEast','eyeSouth','eyeY'):
            assert abs(float(a[name])-float(b[name]))<.0001,(a['frame'],name)
runs=[(key,list(xs)) for key,xs in groupby(rows,itemgetter('key'))]
assert [k for k,x in runs[:10]]==['None','W','A','S','W','D','W','D','W','S']
start=int(runs[4][1][0]['frame'])
end=int(runs[9][1][0]['frame'])
part=rows[start:end]
assert float(part[0]['v'])<-35 and float(part[-1]['v'])>.95
assert abs(float(part[-1]['u'])+44.1645)<.04
assert {'wild-east-pole','wild-front','wild-cut'}<={r['shot'] for r in part}
out=folder/'walk.mp4'
sp.run(['ffmpeg','-nostdin','-n','-v','error','-framerate','30','-start_number',str(start),'-i',str(frames/'%04d.jpg'),'-frames:v',str(len(part)),'-c:v','libx264','-threads','3','-crf','16','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(out)],check=True)
data=json.loads(sp.check_output(['ffprobe','-v','error','-show_entries','stream=width,height,r_frame_rate,nb_frames,duration','-of','json',str(out)]))['streams']
assert len(data)==1
v=data[0]
assert (v['width'],v['height'],v['r_frame_rate'],int(v['nb_frames']))==(1920,1080,'30/1',len(part))
print(json.dumps(dict(first=start,last=end-1,meters=round(sum(float(r['advance']) for r in part[1:]),3),video=v,completeTraceFrames=len(rows),compared=len(sys.argv)>2),indent=2))
