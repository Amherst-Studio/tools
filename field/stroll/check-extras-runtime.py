"""Audit live rendering transfers, all SXR1 variants and the mixed driveway end guards.
Run from repository root using Python with numpy. No editor or player is launched.
Optional first argument points at the Unity/Assets directory under test.
"""
import sys, struct
from collections import Counter
from pathlib import Path
import numpy as np

if not __debug__: raise RuntimeError('Enable assertions')
root=Path(sys.argv[1] if len(sys.argv)>1 else 'Unity/Assets')
r=root/'Resources'
def decode(b):
    assert len(b)>0 and len(b)%72==0
    return np.frombuffer(b,dtype='<f4').reshape(2,-1,3,3)
def triples(m):
    return Counter(q.tobytes() for q in m.swapaxes(0,1))
ch=(r/'Cherry.bytes').read_bytes()
f=decode(ch[4+8*int.from_bytes(ch[:4],'little'):])
raw=(r/'LoopPackets.bytes').read_bytes()
assert raw[:4]==b'LCH1'
# Packet 2 has a separate 175 shell and landing part before TransferStones.
runs={
    2:[(4828,92,0,204386)],
    7:[(2738,158,-2,163952)],
    9:[(19832,92,0,247826),(15684,92,0,233346),(11583,92,0,218866),(3164,92,0,189922)]
}
off=12;src=Counter()
for i in range(10):
    count=struct.unpack_from('<I',raw,off)[0];off+=4
    spans=np.frombuffer(raw,dtype='<u4',count=2*count,offset=off).reshape(count,2)
    off+=count*8
    if i not in runs:continue
    ids=np.concatenate([np.arange(int(p),int(p+k))for p,k in spans])
    if i==2:
        assert spans[0,1]==47641
        ids=ids[47641:]
    tags=f[1,ids,0,0]
    selected=np.flatnonzero(np.isin(tags,[-2,-30]) if i==7 else tags>=0)
    original=np.column_stack([3*selected,3*selected+2,3*selected+1])
    group=original.copy();keep=np.ones(len(selected),dtype=bool)
    for j,n,tag,source in runs[i]:
        assert np.array_equal(ids[j:j+n],np.arange(source,source+n))
        faces=f[:,source:source+n]
        assert (faces[1,:,:,0]==tag).all() if tag else (faces[1]>=0).all()
        index=np.flatnonzero(group[:,0]==3*j)
        assert len(index)==1
        q=index[0];claim=group[q:q+n]
        assert np.array_equal(claim,3*np.arange(j,j+n)[:,None]+[0,2,1])
        group=np.delete(group,np.s_[q:q+n],axis=0)
        keep[(selected>=j)&(selected<j+n)]=False
        src.update(triples(faces))
    assert np.array_equal(group,original[keep])
assert off==len(raw) and sum(src.values())==618

buf=(r/'StrollExtras.bytes').read_bytes()
assert struct.unpack_from('<4sI',buf)==(b'SXR1',5)
off=8;triangles=0;small=0
def load(tag):
    global off,triangles,small
    n=struct.unpack_from('<I',buf,off)[0];off+=4
    m=decode(buf[off:off+n]);off+=n
    assert 3*m.shape[1]<65536 and np.isfinite(m).all()
    if tag:assert (m[1,:,:,0]==tag).all()
    else:
        assert (m[1]>=0).all() and (m[1]<=1).all()
        # All grate faces have one true RGB color. None is a material marker.
        assert (m[1]==m[1,:,:1]).all() and (m[1]<.65).all()
    p=m[0]*np.array([1,1,-1],'f4')
    normal=np.cross(p[:,2]-p[:,0],p[:,1]-p[:,0])
    size=np.linalg.norm(normal,axis=1)
    assert (size>0).all()
    assert np.max(abs(np.linalg.norm(normal/size[:,None],axis=1)-1))<2e-7
    triangles+=m.shape[1];small+=int((size<=1e-5).sum())
    return m
seen={};actual=Counter()
expected={(-2,9,-15):1,(-2,10,-15):122,(-2,10,-16):35,(0,9,-15):276,(0,9,-16):184}
for _ in range(5):
    cx,cz,hx,hz,tag=struct.unpack_from('<5i',buf,off);off+=20
    id=(tag,hx,hz)
    assert cx==hx//2 and cz==hz//2==-8 and id in expected and id not in seen
    parts=[load(tag)for _ in range(10)]
    seen[id]=parts
    near=parts[0];assert near.shape[1]==expected[id]
    actual.update(triples(near))
    for m in parts:
        for axis,h in ((0,hx),(2,hz)):
            assert m[0,:,:,axis].min()>=72*h and m[0,:,:,axis].max()<=72*(h+1)
        if not tag:assert set(map(tuple,m[1,:,0]))==set(map(tuple,near[1,:,0]))
assert actual==src and seen.keys()==expected.keys()

# End geometry exists exactly once over the shared opening, never on a
# neighboring driveway or when both terrains agree on near/far ownership.
def join(m):
    v=m[0].reshape(-1,3)
    return np.unique(v[v[:,0]==720],axis=0)
edge=join(seen[-2,9,-15][0])
assert edge.shape==(2,3) and np.array_equal(edge,join(seen[-2,10,-15][0]))
for sign in [1,-1]:
    end=load(-2);p=end[0]
    assert p.shape==(2,3,3) and (p[:,:,0]==720).all()
    assert (sign*np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,0]>0).all()
    for _,y,z in edge:
        levels=np.unique(p[:,:,1][p[:,:,2]==z])
        assert len(levels)==2 and levels[1]==y
        for h in [9,10]:
            for part in seen[-2,h,-15][1:]:
                xx=join(part)
                assert levels[0]<xx[xx[:,2]==z,1].min()<y
assert off==len(buf)
for mask in range(8):
    alive=lambda x:bool(mask&(1<<(x-3)))
    mixed=mask&6
    assert (mixed==2)==(alive(4)and not alive(5))
    assert (mixed==4)==(alive(5)and not alive(4))
    for g in range(9):
        for (tag,hx,hz),parts in seen.items():
            live=alive(hx//2)
            selected=parts[0 if live else 1+g]
            assert selected.shape[1]>0 and (selected is parts[0])==live
print(dict(transferred=sum(actual.values()),meshes=52,triangles=triangles,
           tinyUnitNormals=small,activeMasks=8,farVariants=9,edgeMeters=float(np.ptp(edge[:,2])),
           vertexIndexBytes=triangles*3*34))
