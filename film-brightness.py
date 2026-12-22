"""Test the actual encoded game recording for abrupt whole-frame changes.
No inference about the cause of a brightness change or live frame rate.
"""
from pathlib import Path
import sys,json,subprocess as sp,re
import numpy as np
film=Path(sys.argv[1])
expected=int(re.search(r'AMHERST captured (\d+) frames',film.with_name('run.txt').read_text())[1])
cmd=['ffmpeg','-loglevel','error','-threads','3','-i',str(film),'-vf','scale=160:90:flags=area,format=gray','-f','rawvideo','-']
values=[]
prev=None
with sp.Popen(cmd,stdout=sp.PIPE) as p:
    while True:
        block=p.stdout.read(160*90)
        if not block:break
        a=np.frombuffer(block,dtype='uint8').reshape(90,160).astype('int16')
        diff=a-prev if prev is not None else a-a
        values.append([a.mean(),a[:20].mean(),a[56:78,67:93].mean(),a[44:55,61:99].mean(),
                       (diff>35).mean()*100,(diff< -35).mean()*100])
        prev=a
assert p.returncode==0 and len(values)==expected
report={'frames':expected,'sample':'160x90 area average of decoded 1080p video','threshold':2.5}
for name,col in zip(('frame','upper_band','car_region','road_region','brighter_percent','darker_percent'),np.array(values).T):
    if name.endswith('_percent'):
        report[name]=round(float(col.max()),3)
        continue
    # A one-frame rise or dip must exceed both neighbours in the same direction.
    dif=np.diff(col)
    impulse=np.where(dif[1:]*dif[:-1]<0,np.minimum(np.abs(dif[1:]),np.abs(dif[:-1])),0)
    report[name]={'peak':round(float(impulse.max()),3),'frame':int(impulse.argmax())+1,
        'time_s':round(float((impulse.argmax()+1)/30),3),'above_threshold':int((impulse>report['threshold']).sum()),
        'flagged_frames':(np.flatnonzero(impulse>report['threshold'])+1).tolist()}
res=json.dumps(report,indent=2)
print(res)
film.with_name('brightness.json').write_text(res+'\n')
