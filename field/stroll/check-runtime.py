"""Run from repo root with numpy. Audit the renderer partition, including mixed residency.
Pass a candidate Unity/Assets path to check another resource set."""
import json, struct, sys, zlib
from collections import Counter
from pathlib import Path
import numpy as np

if not __debug__: raise RuntimeError('Enable assertions')
a=Path(sys.argv[1] if len(sys.argv)>1 else 'Unity/Assets')
s=a/'StreamingAssets/Amherst'
r=a/'Resources'
ix=json.loads((s/'index.bin').read_bytes())

def decode(b):
    assert len(b)%72==0
    return np.frombuffer(b,dtype='<f4').reshape(2,-1,3,3)
def triples(m):
    return Counter(q.tobytes()for q in m.swapaxes(0,1))
def tile(x):
    p,n,d=ix[f'{x},-8']
    with (s/'world.bin').open('rb')as f:
        f.seek(p);b=zlib.decompress(f.read(n))
    assert len(b)==d
    return decode(b[4+int.from_bytes(b[:4],'little')+288**2*4:])

# Prove the worker removes only the 39 SWL1 transfers. Full vertices
# have exclusive ownership. Compact in the same runs as TransferWalkEnds.
moved=Counter()
for x,n in [(4,5),(5,34)]:
    src=tile(x)
    pos=src[0,:,:,0];tag=src[1,:,0,0]
    selected=np.flatnonzero(np.isin(tag,[-28,-32])&(pos.max(1)<=144*x)&(pos.min(1)<144*x))
    assert len(selected)==n and (tag[selected]==-28).all()
    moved.update(triples(src[:,selected]))
    dst=src.copy()
    for j,k in enumerate(selected):
        end=selected[j+1]if j+1<n else src.shape[1]
        dst[:,k-j:end-j-1]=dst[:,k+1:end].copy()
    assert dst[:,:-n].tobytes()==np.delete(src,selected,axis=1).tobytes()
    # Each material list uses independent triplets in ascending face order.
    idx=np.delete(np.arange(src.shape[1]),selected)
    remapped=idx-np.searchsorted(selected,idx)
    assert np.array_equal(remapped,np.arange(dst.shape[1]-n))

rows=[];liveWalk=Counter();triangles=0
for name,magic,n,tag in [('Walk',b'SWL1',10,-28),('Stone',b'SST1',6,-14)]:
    b=(r/f'Stroll{name}.bytes').read_bytes()
    assert struct.unpack_from('<4sI',b)==(magic,n)
    off=8
    def load():
        global off,triangles
        size=struct.unpack_from('<I',b,off)[0];off+=4
        v=decode(b[off:off+size]);off+=size
        assert v.shape[1]>0 and np.all(v[1,:,:,0]==tag)and np.isfinite(v).all()
        u,w=v[0,:,1]-v[0,:,0],v[0,:,2]-v[0,:,0]
        assert (np.linalg.norm(np.cross(u,w),axis=1)>0).all()
        triangles+=v.shape[1]
        return v
    for _ in range(n):
        cx,cz,hx,hz=struct.unpack_from('<4i',b,off);off+=16
        assert cz==hz//2==-8 and 3<=hx//2<=cx<=5
        if name=='Stone':
            assert cx==hx//2
            load()
        grid=[load().shape[1] for _ in range(9)]
        if name=='Walk' and cx!=hx//2:
            liveWalk.update(triples(load()))
        rows.append((name,cx,hx,hz,grid))
    if name=='Stone':
        for _ in range(2):
            ends=load()
            assert ends.shape[1]==210 and np.all(ends[0,:,:,0]==720)
    assert off==len(b)
assert moved==liveWalk and len(moved)==39
assert len(set(tuple(t[:4]) for t in rows))==16

ch=(r/'Cherry.bytes').read_bytes()
faces=decode(ch[4+8*int.from_bytes(ch[:4],'little'):])
idx=(r/'LoopPackets.bytes').read_bytes()
off=12;totals=[]
for i in range(10):
    n=struct.unpack_from('<I',idx,off)[0];off+=4
    q=np.frombuffer(idx,dtype='<u4',count=2*n,offset=off).reshape(n,2)
    off+=n*8
    totals.append(sum(int((faces[1,p:p+k,0,0]==-14).sum())for p,k in q))
assert totals==[269,239,300,136,824,0,0,306,104,886]and off==len(idx)
def axis(d):return 0 if abs(d)<504 else 1 if abs(d)<1296 else 2
for c in range(-18,16):
    for h in [7,8,9,10,-15,-16]:
        center=144*c+72
        assert len({axis(72*h+t-center)for t in [.001,36,71.999]})==1
for mask in range(8):
    mixed=mask&6
    live=lambda c:bool(mask&(1<<(c-3)))
    assert (mixed==2)==(live(4) and not live(5))
    assert (mixed==4)==(live(5) and not live(4))
    for name,cx,hx,hz,grid in rows:
        near=live(hx//2)
        original=live(cx) and name=='Walk' and cx==hx//2
        sidecar=near and(name=='Stone'or cx!=hx//2)
        assert int(original)+int(sidecar)+int(not near)==1
print(dict(moved=len(moved),stone=sum(totals),rows=len(rows),residency=8,uploadedTriangles=triangles,estimatedVertexIndexBytes=triangles*3*34))
