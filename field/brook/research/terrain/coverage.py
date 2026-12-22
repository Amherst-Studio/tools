"""Compare canopy interpolation formulae, including jitter that leaves the page.
Run with .cache/alignment/tools/bin/python -IB scripts/field/brook/research/terrain/coverage.py.
This is a Float32 CPU comparison, not a Metal or rendered-image measurement.
"""
import json,struct,zlib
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
