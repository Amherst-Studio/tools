"""Crown candidates from non-ground laser returns on the Cherry Lane island.
The crown maximum is an approximation to the tree location, not a trunk survey.
"""
from pathlib import Path
import json,math
import numpy as np
project=json.loads(Path('src/loop-roofs.json').read_text())['project']
cloud=np.load(Path('.cache/roof-scan')/project/'orchard.npy',mmap_mode='r')
x,z,y,c,last=cloud.T
within=(x-681.45)**2+(z+1073.5)**2<26.9**2
x,z,y=cloud[within&(c==1),:3].astype('f8').T
grid=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
u,v=(x+10800)/6,(z+9300)/6
i,j=u.astype(int),v.astype(int)
u-=i;v-=j
h=y-((grid[j,i]*(1-u)+grid[j,i+1]*u)*(1-v)+(grid[j+1,i]*(1-u)+grid[j+1,i+1]*u)*v)*.05
cells={}
for a,b,k in zip(x,z,h):
    if not 4.1<k<32:continue
    cells.setdefault((int(a/2),int(b/2)),[]).append((k,a,b))
peaks=[]
for pts in cells.values():
    if len(pts)<5:continue
    # Discard isolated spikes. The mean of the top three positions dampens
    # scanning-line bias and stays inside the sampled island.
    top=np.array(sorted(pts)[-3:])
    k,a,b=top.mean(axis=0)
    if np.ptp(top[:,0])>4.5:continue
    peaks.append((k,a,b))
trees=[]
for k,a,b in sorted(peaks,reverse=True):
    if any(math.hypot(a-u,b-v)<max(4.2,.317*height) for u,v,height in trees):continue
    trees.append([round(float(e),2) for e in [a,b,k]])
print('Non-ground sample',len(h),'crowns',len(trees),'heights',trees[0][-1],trees[-1][-1])
Path('src/loop-trees.json').write_text(json.dumps(trees,indent=1)+'\n')
