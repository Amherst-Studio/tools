"""Check packed sash assignment, UV orientation, material isolation and weather inputs.
Run from project root. This does not replace player rendering checks.
"""
from pathlib import Path
from hashlib import sha256
import argparse,struct,json
import numpy as np
if not __debug__:raise RuntimeError('Keep assertions enabled')
cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('--assets',type=Path,default=Path('Unity/Assets'))
cli.add_argument('--shader',type=Path)
args=cli.parse_args()
prior=Path('.source-versions/junction-release-01/Unity/Assets/Resources')
live=args.assets/'Resources'
def sha(b):return sha256(b).hexdigest()
a=(prior/'MarketGlass.shader').read_bytes()
b=(args.shader or live/'MarketGlass.shader').read_bytes()
assert sha(a)=='91f814e1b23847421d17a12a547322265b07b28e3075f937df361242796ecd15'
assert sha(b)=='feec5e5a1af91b9d0af59ff2f9993e96e53db068fb4f4e1ceef7f12b5772436c'
start=b.index(b'    // Cherry Lane\'s nine lots')
end=b.index(b'    float4 Frag(',start)
insert=b[start:end]
assert insert.count(b'SAMPLE_TEXTURECUBE_LOD(')==1 and b'_Time' not in insert
c=b[:start]+b[end:]
for line in [b'   _Cherry("Cherry Lane",float)=0\n',b'    float _Cherry;\n',b'       if(_Cherry>.5)return CherryGlass(i,R,tangent,facing,ray,dist);\n']:
 assert c.count(line)==1
 c=c.replace(line,b'')
assert a==c,'Unexpected shader changes outside Cherry path'
mesh=(live/'Cherry.bytes').read_bytes()
index=(live/'LoopPackets.bytes').read_bytes()
n=struct.unpack_from('<I',mesh)[0];assert n==9
p,col=np.frombuffer(mesh,'<f4',offset=4+8*n).reshape(2,-1,3,3)
frozen=(prior/'Cherry.bytes').read_bytes()
assert frozen[:4+8*n]==mesh[:4+8*n]
original=np.frombuffer(frozen,'<f4',offset=4+n*8).reshape(2,-1,3,3)
changed=np.frombuffer(mesh,'<f4',offset=4+n*8).reshape(2,-1,3,3)
def sash(body):
 return body[:,body[1,:,0,0]==-8].tobytes()
assert sash(original)==sash(changed),'World position, UV, pane ID or ordering changed'
assert struct.unpack_from('<3I',index)==(0x3148434c,len(p),n+1)
oldIndex=(prior/'LoopPackets.bytes').read_bytes()
assert struct.unpack_from('<3I',oldIndex)==(0x3148434c,original.shape[1],n+1)
oldPos=12
seen=np.zeros(len(p),'u1')
pos=12
units=[];allids=[]
for i in range(n+1):
 count=struct.unpack_from('<I',index,pos)[0];pos+=4
 sections=[]
 for j in range(count):
  off,size=struct.unpack_from('<2I',index,pos);pos+=8
  assert size>0 and off+size<=len(p)
  seen[off:off+size]+=1
  sections.append(np.arange(off,off+size))
 packet=np.concatenate(sections)
 f=packet[col[packet,0,0]==-8]
 oldCount=struct.unpack_from('<I',oldIndex,oldPos)[0];oldPos+=4
 oldRanges=[]
 for j in range(oldCount):
  start,size=struct.unpack_from('<2I',oldIndex,oldPos);oldPos+=8
  oldRanges.append(np.arange(start,start+size))
 assert sash(original[:,np.concatenate(oldRanges)])==changed[:,f].tobytes(),'Changed assignment of glass to lot'
 assert np.all(col[f,:,0]==-8) and not len(f)%2
 assert (np.diff(f.reshape(-1,2),axis=1)==1).all()
 cur=p[f].astype(float).reshape(-1,6,3)
 cur[:,:,2]*=-1
 uv=col[f,:,1:].reshape(-1,6,2).astype(float)
 idx=np.floor(uv[:,0,0])
 assert np.all((idx>=0)&(idx<251))
 uv[:,:,0]-=idx[:,None]
 assert np.allclose(uv,[[.001,0],[.999,0],[.999,1],[.999,1],[.001,1],[.001,0]],atol=1e-5)
 assert np.array_equal(cur[:,0],cur[:,5]) and np.array_equal(cur[:,2],cur[:,3])
 # Match DecodeSurface's flipped winding. Each local UV frame is tested
 # separately, including the garage wing, side lights and garden doors.
 side=cur[:,1]-cur[:,0];vertical=cur[:,2]-cur[:,1]
 assert np.all(vertical[:,1]>.94) and np.all(np.abs(vertical[:,[0,2]])<1e-4)
 normal=np.cross(vertical,side);normal/=np.linalg.norm(normal,axis=1)[:,None]
 tangent=np.column_stack([normal[:,2],np.zeros(len(normal)),-normal[:,0]])
 axis=side/np.linalg.norm(side,axis=1)[:,None]
 assert np.allclose(tangent,-axis,atol=1e-6)
 assert np.allclose(cur[:,4]-cur[:,0],vertical,atol=1e-4)
 units.append(len(idx))
 allids.extend(idx.tolist())
assert units==[23,26,31,23,35,23,21,25,35,0] and np.all(seen==1)
assert pos==len(index) and oldPos==len(oldIndex)
keys=np.asarray(allids,dtype='f4')
def noise(x):return (29.75*((x*.131)%1)*((x*.257)%1))%1
drop=.28+.96*noise(keys+27)
light=noise(keys+13)>=.49
assert .28<=drop.min() and drop.max()<=1.24
assert 0<light.sum()<len(keys)
print(json.dumps(dict(sashes=len(keys),lots=units[:-1],island=units[-1],ids=len(set(allids)),
       eveningLit=int(light.sum()),shadeRange=drop[[drop.argmin(),drop.argmax()]].tolist(),
       sameSashStream=True,sameSashOwnership=True,priorShaderRestored=True),indent=2))
