"""Regenerate Puffer's woodland understory density from roof-points.py woodland.
The layer indicates patches of low returns beneath trees. It cannot identify
an individual plant, a species, or whether a return belongs to a fallen log.
"""
from pathlib import Path
import numpy as np
import json, struct, zlib

directory=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018')
cloud=np.load(directory/'woodland.npy',mmap_mode='r')
cover=Path('native/data/cover.bin').read_bytes()
index=json.loads(Path('native/data/cover.json').read_bytes())
origin=(-432,-3168)
width,height=576,576
x,z=cloud[:,:2].T
a,b=origin
valid=(x>=a-4)&(x<a+width+4)&(z>=b-4)&(z<b+height+4)
x,z,h,kind,last=cloud[valid].T
x,z=x-a+4,z-b+4
# On a steep shoulder the six-metre terrain can be well above a low
# return. Normalize against classified ground in a 3 m radius instead.
def bin1(east,south,values):
    n=width+8
    k=south.astype('i4')*n+east.astype('i4')
    return np.bincount(k,weights=values,minlength=n*(height+8)).reshape(-1,n)
g=kind==2
count=bin1(x[g],z[g],None)
elev=bin1(x[g],z[g],h[g])
raw=(kind==1)&(x>=4)&(z>=4)&(x<width+4)&(z<height+4)
x,z,h=x[raw],z[raw],h[raw]
i,j=x.astype('i4'),z.astype('i4')
sums=np.zeros_like(x,dtype='f8')
weights=np.zeros_like(sums)
for u in range(-3,4):
    for v in range(-3,4):
        d=(i+u+.5-x)**2+(j+v+.5-z)**2
        w=(d<9)/(.17+d)**1.65
        sums+=elev[j+v,i+u]*w
        weights+=count[j+v,i+u]*w
dy=h-sums/np.maximum(weights,1e-9)
good=(weights>.2)&(dy>.65)&(dy<3.9)
low=bin1(x[good],z[good],None)[4:-4,4:-4]
# Select from the mapped forest, keeping residential and maintained
# surfaces clear. Additional checks at runtime exclude paths and roads.
land=np.zeros(low.shape,dtype='u1')
for j in range(height//144):
    for i in range(width//144):
        key=f'{a//144+i},{b//144+j}'
        if key not in index:continue
        off,n=index[key]
        land[j*144:(j+1)*144,i*144:(i+1)*144]=np.frombuffer(zlib.decompress(cover[off:off+n]),dtype='u1').reshape(144,144)
forest=np.isin(land,[9,10,13])
low[~forest]=0
def patches(m):
    return m.reshape(height//4,4,width//4,4).sum(axis=(1,3))
# Score distinct square metres to avoid treating multiple echoes from
# a single trunk as a dense stand. Quantize to 0..16 occupied cells.
density=patches(low>0)
density[patches(forest)<8]=0
assert density.max()<=16 and (density>=2).sum()>100
data=struct.pack('<4i',a,b,width//4,height//4)+density.astype('u1').tobytes()
Path('Unity/Assets/Resources/LowReturns.bytes').write_bytes(data)
print('Input',len(h),'unclassified,',g.sum(),'classified ground,',int(low.sum()),'low in forest')
print('4 m patches with at least two occupied metres',int((density>=2).sum()),'of',density.size)
print('Distribution',np.bincount(density.ravel().astype(int)).tolist())
