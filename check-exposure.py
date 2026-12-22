"""Look for broad exposure jumps and brief reversals in a continuous player movie.
This is a regression check, not a photosensitivity or display certification.
"""
import subprocess as sp
import json,sys
from pathlib import Path
import numpy as np

path=Path(sys.argv[1])
info=json.loads(sp.check_output(['ffprobe','-v','error','-select_streams','v:0',
    '-show_entries','stream=width,height,r_frame_rate,nb_frames','-of','json',str(path)]))['streams'][0]
assert (info['width'],info['height'],info['r_frame_rate'])==(1920,1080,'30/1')
# Area filter rather than sparse point sampling. Every pixel contributes to
# one of 144 regions. Keep the direction of change to reject optical flow.
raw=sp.check_output(['ffmpeg','-nostdin','-v','error','-threads','3','-i',str(path),
    '-vf','scale=192:108:flags=area:in_range=tv:out_range=pc,format=gray','-f','rawvideo','-'])
n=int(info['nb_frames'])
cells=np.frombuffer(raw,np.uint8).reshape(n,9,12,16,12).mean((2,4)).reshape(n,-1)
assert n>=90 and cells.std()>2
mean=cells.mean(1)
delta=np.diff(cells,axis=0)
def peak(a):
    j=int(np.abs(a).argmax())
    return dict(value=round(float(a[j]),3),frame=j+1,seconds=round((j+1)/30,2))
def together(a):
    return np.maximum((a>=8).mean(1),(a<=-8).mean(1))
steps=together(delta)
flashes=np.zeros(n-1)
for d in range(1,5):
    first=delta[:-d]
    back=cells[1+d:]-cells[1:-d]
    # Same regions must both jump and recover at least eight code values.
    flashes[:-d]=np.maximum(flashes[:-d],np.maximum(
        ((first>=8)&(back<=-8)).mean(1),((first<=-8)&(back>=8)).mean(1)))
stat=dict(file=path.name,frames=n,cells=144,codeThreshold=8,areaThreshold=2/3,
    returnWindowFrames=4,largestMeanChange=peak(np.diff(mean)),largestSameDirectionShare=peak(steps),
    largestReversingShare=peak(flashes),broadSteps=np.flatnonzero(steps>=2/3).tolist(),
    broadPulses=np.flatnonzero(flashes>=2/3).tolist())
for k in ('broadSteps','broadPulses'):
    stat[k]=[x+1 for x in stat[k]]
path.with_suffix('.exposure.json').write_text(json.dumps(stat,indent=2)+'\n')
print(stat)
if stat['broadSteps'] or stat['broadPulses']:sys.exit('Review broad luminance change')
