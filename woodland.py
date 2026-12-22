"""Offline crown estimates for the renderer. Run after roof-points.py for
woodland, orchard, downtown, landmarks, college, avenues and schoolstreets.
Requires only NumPy and stdlib.
"""
import json,struct,zlib
from pathlib import Path
import numpy as np

clouds=Path('.cache/roof-scan/USGS_LPC_MA_ME_MA_QL1_UTM18_L1_2015_LAS_2018')
ground=np.memmap('native/data/survey.bin',dtype='<i2',mode='r',shape=(3900,5500))
index=json.loads(Path('native/data/cover.json').read_bytes())
cover=Path('native/data/cover.bin').read_bytes()
patches={}
def raster(district,extend_only=False):
    cloud=np.load(clouds/(district+'.npy'),mmap_mode='r')
    x,z=cloud[:,:2].T
    x0,z0=int(x.min()//144),int(z.min()//144)
    x1,z1=int(x.max()//144)+1,int(z.max()//144)+1
    w,h=(x1-x0)*144,(z1-z0)*144
    top=np.zeros((h,w),dtype='i2')
    count=np.zeros((h,w),dtype='i2')
    multi=np.zeros_like(count)
    # Normalize against the same terrain grid used by the game, before
    # road grading. Use first/intermediate returns as foliage evidence.
    for start in range(0,len(x),400000):
        chunk=cloud[start:start+400000]
        east,south,y,_,last=chunk[chunk[:,3]==1].T
        u,v=(east+10800)/6,(south+9300)/6
        i,j=u.astype('i4'),v.astype('i4')
        u,v=u-i,v-j
        base=(1-v)*((1-u)*ground[j,i]+u*ground[j,i+1])+v*((1-u)*ground[j+1,i]+u*ground[j+1,i+1])
        dz=y-base*.05
        valid=(dz>=2.8)&(dz<=41)
        coords=(np.floor(south[valid]).astype('i4')-z0*144,np.floor(east[valid]).astype('i4')-x0*144)
        np.maximum.at(top,coords,np.rint(dz[valid]*10).astype('i2'))
        np.add.at(count,coords,1)
        np.add.at(multi,coords,(last[valid]==0).astype('i2'))
    # Rolling neighborhoods avoid individual utility wires and isolated
    # high returns. The second highest metre in a 5 by 5 window is more
    # robust than the raw maximum.
    def sum5(arr):
        v=np.pad(arr,((3,2),(3,2))).cumsum(axis=0).cumsum(axis=1)
        return v[5:,5:]-v[:-5,5:]-v[5:,:-5]+v[:-5,:-5]
    hits=sum5(count)
    leaf=sum5(multi)
    area=sum5(top>0)
    high=np.zeros_like(top)
    second=high.copy()
    padded=np.pad(top,2)
    for j in range(5):
        for i in range(5):
            layer=padded[j:j+h,i:i+w]
            np.maximum(second,np.minimum(high,layer),out=second)
            np.maximum(high,layer,out=high)
    for z in range(z0,z1):
        for x in range(x0,x1):
            tile=(x,z)
            key=f'{x},{z}'
            if key not in index:continue
            offset,length=index[key]
            land=np.frombuffer(zlib.decompress(cover[offset:offset+length]),dtype='u1').reshape(144,144)
            tree=np.isin(land,[9,10,13])
            a,b=144*(x-x0),144*(z-z0)
            s=np.s_[b:b+144,a:a+144]
            valid=tree&(hits[s]>=9)&(leaf[s]>=3)&(area[s]>=6)&(second[s]>=45)&(top[s]>0)
            if not valid.any():continue
            rows,cols=np.nonzero(valid)
            gx,gz=(cols+.5)/7.2,(rows+.5)/7.2
            n=gx.astype(int)+gz.astype(int)*20
            d=(gx%1-.5)**2+(gz%1-.5)**2
            score=second[s][valid]*.34+top[s][valid]*.23+area[s][valid]*1.4+np.minimum(leaf[s][valid],37)*.42-105*d
            # Randomize equal peaks deterministically. Store coordinates
            # as metre centres in their tile, height at 20 cm resolution.
            score+=np.random.default_rng(x*97+z+10000).uniform(0,22,len(n))
            entries=patches.setdefault(tile,{})
            previous=set(entries) if extend_only else set()
            for k in np.argsort(score):
                if d[k]>.213 or n[k] in previous:continue
                local=(rows[k],cols[k])
                height=int(round(second[s][local]/2))
                if n[k] not in entries or score[k]>entries[n[k]][0]:
                    entries[n[k]]=(score[k],int(cols[k]),int(rows[k]),height)
    print(district,len(cloud),'returns',sum(map(len,patches.values())),'cumulative patches')

for district in ['orchard','woodland','landmarks','downtown','college']:raster(district)
raster('avenues',extend_only=True)
raster('schoolstreets',extend_only=True)
rows=[]
heights=[]
for (x,z),entries in sorted(patches.items()):
    if not entries:continue
    block=bytearray(1200)
    for n,(_,i,j,y) in entries.items():
        assert int((i+.5)/7.2)+int((j+.5)/7.2)*20==n
        block[n*3:n*3+3]=bytes([i,j,y])
        heights.append(y*.2)
    rows.append(struct.pack('<hh',x,z)+block)
payload=b'ELM1'+struct.pack('<I',len(rows))+b''.join(rows)
assert 12000<len(heights)<55000
Path('Unity/Assets/Resources/Crowns.bytes').write_bytes(payload)
print(len(payload),'bytes',len(rows),'tiles',len(heights),'patches. P10, P50, P90 heights in metres',np.percentile(heights,[10,50,90]))
