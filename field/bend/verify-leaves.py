"""Independent BDL1 replay. Use the actual Cherry mesh, not the leaf generator."""
import argparse,hashlib,json,struct
from pathlib import Path
import numpy as np
if not __debug__:raise RuntimeError('Enable assertions')
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--resources',type=Path,default=Path('Unity/Assets/Resources'))
ap.add_argument('--index',type=Path)
args=ap.parse_args()
r=args.resources
digest=lambda data:hashlib.sha256(data).hexdigest()
src=(r/'Cherry.bytes').read_bytes()
pk=(r/'LoopPackets.bytes').read_bytes()
assert digest(src)=='e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796'
assert digest(pk)=='f21aa333cb2a3c14f1882ebffb00d4bf33de1a90b30221d5771d475b753e8e76'
P,C=np.frombuffer(src,dtype='<f4',offset=76).reshape(2,-1,3,3)
# Identify leaf art independently from its six sRGB colours in cherry.mjs.
# The generator uses a repeated-vertex signature instead of colour.
def gamma(s):
    a=np.maximum(0,s)
    return np.where(a<.0031308,a*12.92,1.055*a**(1/2.4)-.055)
def codes(a,n,weights):
    return np.rint(gamma(a)*n).astype('i8')@np.array(weights)
rgb=codes(C[:,0],255,[65536,256,1])
palette=[0x96502c,0xbd7732,0xd08929,0x70372a,0xc1944a,0x986f3c]
is_leaf=np.isin(rgb,palette)&(C[:,0,0]>=0)
blades=np.flatnonzero(is_leaf).reshape(-1,8)
assert blades.shape==(7410,8) and (np.diff(blades,axis=1)==1).all()
assert (C[blades]==C[blades[:,0],0][:,None,None,:]).all()
assert (P[blades[:,0],0]==P[blades[:,7],2]).all()
assert (P[blades[:,3],0]==P[blades[:,7],0]).all()
assert len(np.unique(C[is_leaf,0],axis=0))==6
# Replay the DecodeSurface switch, including reserved RGB codes.
slot=np.zeros(len(P),int)
swatch=codes(C.mean(axis=1),31,[1,32,1024])
for k,n in enumerate([23+14*32+10*1024,31+31*1024,31*32,31*32+31*1024,31+31*32],1):
    slot[swatch==n]=k
for tag,n in [(-1,7),(-2,8),(-8,14),(-10,16),(-14,19),(-17,22),(-27,11),(-30,8)]:
    slot[C[:,0,0]==tag]=n
assert not slot[is_leaf].any()
colors,counts=np.unique(swatch[is_leaf],return_counts=True)
assert dict(zip(colors,counts))=={5358:10496,5458:9808,5689:9984,6615:9672,7602:9472,9815:9848}
manifest=json.loads(Path('scripts/field/stroll/private-streetside.json').read_text())
grilles={2:[4828],9:[3164,11583,15684,19832]}
def packet(i,ids):
    # Source vertices are not compacted before this transfer. Fronts, stones,
    # five inlets and drive 1083 have already relinquished render indices.
    visible=slot[ids]!=19
    def take(a,b,material):
        assert visible[a:b].all() and (slot[ids[a:b]]==material).all()
        visible[a:b]=False
    for first in grilles.get(i,[]):take(first,first+92,0)
    if i==7:take(2738,2896,8)
    for record in manifest['stats']:
        if record['owner']!='Cherry' or record['packet']!=i:continue
        take(*record['packetFaces'],{-2:8,-17:22}[record['slot']])
        if record.get('cheeks'):take(*record['cheeks'],0)
    return visible

def replay(index):
    tag,total,count,faces=struct.unpack_from('<4siii',index)
    assert (tag,total,count,faces)==(b'BDL1',len(src),17,59280)
    header=np.frombuffer(index,dtype='<i4',offset=16,count=count*2).reshape(-1,2)
    assert (header[:,1]%8==0).all() and sum(header[:,1])==faces
    assert header[:,1].min()>0 and header[:,1].max()<=8000
    outputs=[np.full(n,-1,dtype=int) for mask,n in header]
    ix=16+count*8
    pkpos=12
    owner=np.full(len(P),-1,dtype=int)
    retained=0
    for i in range(10):
        m,=struct.unpack_from('<I',pk,pkpos)
        rows=np.frombuffer(pk,dtype='<i4',count=m*2,offset=pkpos+4).reshape(-1,2)
        pkpos+=4+8*m
        ids=np.concatenate([np.arange(a,a+n) for a,n in rows])
        if i in (0,2):
            removed={0:39923,2:47641}[i]
            assert rows[0,1]==removed and not is_leaf[ids[:removed]].any()
            ids=ids[removed:]
        owner[ids]=i
        visible=packet(i,ids)
        runs,=struct.unpack_from('<I',index,ix)
        assert runs<=1600
        spans=np.frombuffer(index,dtype='<u2',offset=ix+4,count=4*runs).reshape(-1,4).astype(int)
        ix+=4+8*runs
        moved=np.zeros(len(ids),bool)
        end=0
        for first,n,group,dest in spans:
            assert first>=end and n>0 and first+n<=len(ids)
            end=first+n
            assert 0<=group<count and dest+n<=len(outputs[group])
            incoming=ids[first:end]
            assert is_leaf[incoming].all() and visible[first:end].all()
            assert (outputs[group][dest:dest+n]==-1).all()
            outputs[group][dest:dest+n]=incoming
            moved[first:end]=True
        assert np.array_equal(moved,is_leaf[ids])
        # Exercise an overlapping Array.Copy over retained source IDs, plus
        # the exact per-material 021 index remap. Every retained vertex ID
        # uniquely specifies its unchanged XYZ, UV, colour and flat normal.
        compact=ids.copy()
        used=0
        starts=np.flatnonzero((~moved)&np.r_[True,moved[:-1]])
        ends=np.flatnonzero((~moved)&np.r_[moved[1:],True])+1
        for a,b in zip(starts,ends):
            compact[used:used+b-a]=compact[a:b].copy()
            used+=b-a
        assert np.array_equal(compact[:used],ids[~moved])
        shifts=moved.cumsum()*3
        for layer in np.unique(slot[ids]):
            draws=np.flatnonzero(visible&(slot[ids]==layer))
            assert layer==0 or not moved[draws].any()
            active=draws[~moved[draws]]
            vertices=active[:,None]*3+[0,2,1]-shifts[active,None]
            actual=compact[vertices//3]*3+vertices%3
            expected=ids[active,None]*3+[0,2,1]
            assert np.array_equal(actual,expected)
            retained+=len(active)
    assert ix==len(index) and pkpos==len(pk)
    assert (owner[is_leaf]>=0).all() and (np.ptp(owner[blades],axis=1)>0).sum()==28
    assert np.array_equal(np.sort(np.concatenate(outputs)),blades.ravel())
    activeCounts={i:0 for i in [0,2,4,6]}
    for (mask,n),block in zip(header,outputs):
        assert (np.diff(block.reshape(-1,8),axis=1)==1).all()
        assert (np.diff(block)>0).all()
        q=P[block].astype(float).reshape(-1,24,3)
        # Every individual blade, including all 28 split across packets,
        # must lie in exactly one cluster, in its original face order.
        roots=(q[:,9]*1.24+q[:,2]*.77)/2.01
        assert len(np.unique(np.floor(roots[:,[0,2]]/24),axis=0))==1
        assert (np.ptp(q[:,:,[0,2]].reshape(-1,2),axis=0)<24.2).all()
        assert (np.floor(q[:,:,2]/144)==-8).all()
        owners=np.floor(q[:,:,0]/144)
        required=2*(owners==4).any(axis=1)+4*(owners==5).any(axis=1)
        assert (required==mask).all()
        for state in activeCounts:
            if state&mask==mask:activeCounts[state]+=int(n)//8
    assert activeCounts=={0:0,2:7359,4:33,6:7410} and retained==137139
    return activeCounts,retained

index=(args.index or r/'BendLeaves.bytes').read_bytes()
counts,retained=replay(index)
print('PASS Cherry transfer. Resident mask -> leaves',counts,'retained render faces',retained,'sha256',digest(index))
