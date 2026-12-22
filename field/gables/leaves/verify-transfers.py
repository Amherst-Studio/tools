"""Independent 4591 trial replay. Based on the Bend BDL1 verifier.
No current player is expected to use this packet. Run from the project root.
"""
import argparse,hashlib,json,struct,sys
import shapely as sh
from pathlib import Path
import numpy as np
if not __debug__:raise RuntimeError('Enable assertions')
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--resources',type=Path,required=True)
ap.add_argument('--manifest',type=Path,required=True)
ap.add_argument('--index',type=Path)
ap.add_argument('--yard',type=Path)
args=ap.parse_args()
r=args.resources
digest=lambda data:hashlib.sha256(data).hexdigest()
src=(r/'Cherry.bytes').read_bytes()
pk=(r/'LoopPackets.bytes').read_bytes()
assert digest(src)=='dff0e78090f40c38704403cfc781fd39c9dfc5b487c143dd0c2a08fe8c86e6bc'
assert digest(pk)=='53b54d915eea7ecb3a8056ac1c8becffa88877de6066f53c02c736bad16329e8'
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
swatch=codes(C[:,0],31,[1,32,1024])
for k,n in enumerate([23+14*32+10*1024,31+31*1024,31*32,31*32+31*1024,31+31*32],1):
    slot[swatch==n]=k
for tag,n in [(-1,7),(-2,8),(-8,14),(-10,16),(-14,19),(-15,20),(-17,22),(-27,11),(-30,8)]:
    slot[C[:,0,0]==tag]=n
assert not slot[is_leaf].any()
colors,counts=np.unique(swatch[is_leaf],return_counts=True)
assert dict(zip(colors,counts))=={5358:10496,5458:9808,5689:9984,6615:9672,7602:9472,9815:9848}
manifest=json.loads(args.manifest.read_text())
assert manifest['version']=='BFR2' and manifest['cherry']==digest(src) and manifest['packets']==digest(pk)
assert sorted((q['slot'],q['packetFaces']) for q in manifest['stats'] if q['packet']==8)==[(-17,[30995,31041]),(-2,[29130,29347])]
assert [q['cheeks']for q in manifest['stats'] if q['packet']==8 and q['slot']==-17]==[[31041,31093]]
grilles={2:[4828],9:[3164,11583,15684,19832]}
def packet(i,ids):
    # Source vertices are not compacted before this transfer. Fronts, stones,
    # five inlets and drive 1083 have already relinquished render indices.
    visible=slot[ids]!=19
    assert int((~visible).sum())==[269,239,300,136,824,0,0,306,104,886][i]
    if i==8:
        keep=ids[(slot[ids]==8)|(slot[ids]==22)]
        assert len(keep)==285 and np.isin(C[keep,0,0],[-17,-30,-2]).all()
    else:
        assert not ((ids>=174614)&(ids<209985)).any()
    def take(a,b,material):
        assert visible[a:b].all() and (slot[ids[a:b]]==material).all()
        visible[a:b]=False
    for first in grilles.get(i,[]):take(first,first+92,0)
    if i==7:take(2738,2896,8)
    for record in manifest['stats']:
        if record['owner']!='Cherry' or record['packet']!=i:continue
        take(*record['packetFaces'],{-2:8,-17:22}[record['slot']])
        if record.get('cheeks'):take(*record['cheeks'],0)
    if i==8:assert visible[np.flatnonzero(C[ids,0,0]==-30)].all()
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
    assert activeCounts=={0:0,2:7359,4:33,6:7410} and retained==161046
    return activeCounts,retained

index=(args.index or r/'BendLeaves.bytes').read_bytes()
counts,retained=replay(index)
assert digest(index)=='a601f762401336c22ee4933c1ae2c568c7f3c1db4be1a49b55118563229a530d' 
print('PASS Cherry transfer. Resident mask -> leaves',counts,'retained render faces',retained,'sha256',digest(index))

# Compare complete integer float words to catch an altered sign of zero
# as well as any changed UV, position, material, ordering or ownership.
canonical=Path('.source-versions/bend-release-01/Unity/Assets/Resources')
old=(canonical/'Cherry.bytes').read_bytes()
assert digest(old)=='e0f6da1d27eced124e85efc3f2827f65508f439e0a35423ea21cba1475643796'
assert src[:76]==old[:76]
oldgeom=np.frombuffer(old,dtype='<u4',offset=76).reshape(2,-1,3,3)
newgeom=np.frombuffer(src,dtype='<u4',offset=76).reshape(2,-1,3,3)
assert np.array_equal(oldgeom[:,:174614],newgeom[:,:174614])
assert np.array_equal(oldgeom[:,186078:],newgeom[:,209985:])
assert (r/'East.bytes').read_bytes()==(canonical/'East.bytes').read_bytes()
assert digest((r/'East.bytes').read_bytes())=='d749d016bed5e96605bdb7384a12a12c46a33071283186e6d73cba58dbc9bf28'
# Verify every single neighboring drive, path and raised contact.
outside=np.arange(len(P))<174614
assert [int(((C[:,0,0]==v)&outside).sum())for v in (-2,-17,-30)]==[1492,667,8]
assert not np.isin(C[209985:,0,0],[-2,-17,-30]).any()
# 7741 changes are limited to the old deck proxies and its probes.
plants0=(canonical/'LoopPlants.json').read_bytes()
assert digest(plants0)=='e65bc8980422251e27cf37b815fe80ae45ae2cb9427fe378b6eb2483a85f1a9a'
plants=(r/'LoopPlants.json').read_bytes()
assert digest(plants)=='85b3c1a4089d4fecab655d7354901925669a97961d8816ba5219165e11ac338c'
oldlots=json.loads(plants0);newlots=json.loads(plants)
change=newlots['lots']['stairs'][7];prior=oldlots['lots']
assert change['id']==prior['stairs'][7]['id']==7741
assert change['steps']==9 and abs(change['drop']-.186)<1e-8
prior['stairs'][7]=change
prior['floors']=prior['floors'][:41]+prior['floors'][50:]
prior['rails']=prior['rails'][:56]+prior['rails'][62:]
assert newlots==oldlots,'other fixed details or contacts changed'
sys.path.insert(0,'scripts/field/ridge')
from guard63 import projected_heights
grade=projected_heights(Path('.'))
def lift(a,b):
    return np.array([y-grade(x,z)for x,y,z in P[a:b].astype(float).reshape(-1,3)])
def verify_top(a,b,tag,offset,area):
    assert (C[a:b,:,0]==tag).all()
    assert np.max(abs(lift(a,b)-offset))<.00001
    tri=sh.polygons(P[a:b,:,::2].astype(float))
    assert np.all(sh.area(tri)>0)
    footprint=sh.union_all(tri)
    assert abs(footprint.area-area)<.0005 and abs(footprint.area-sh.area(tri).sum())<.00001
    return footprint
drive=verify_top(203744,203961,-2,.026,171.96082)
walk=verify_top(205609,205655,-17,.036,10.331629)
reveal=lift(205655,205707)
assert np.max(np.minimum(abs(reveal-.036),abs(reveal+.039)))<.00001
cap=np.flatnonzero((C[:,0,0]==-30)&~outside)
assert np.array_equal(cap,np.r_[np.repeat(189154+14*np.arange(10),2)+np.tile([0,1],10),202530,202531])
def top(pairs,x,z,y):
    t=P[pairs].astype(float)
    assert np.max(abs(t[:,:,1]-y))<.00001
    tri=sh.polygons(t[:,:,::2])
    footprint=sh.union_all(tri)
    assert footprint.area>0 and sh.contains_xy(footprint,x,z)
    assert abs(footprint.area-sh.area(tri).sum())<1e-6
    return footprint
probes=change['probes']
assert len(probes)==11
for j,(x,z,y)in enumerate(probes[:-1]):
    assert abs(y-(-19.63-.186*j))<1e-8
    top(cap[18-2*j:20-2*j],x,z,y)
x,z,y=probes[-1]
assert abs(grade(x,z)-y)<.00005 and .16<probes[-2][2]-y<.17
step=next(t['step']for t in manifest['stats']if t['packet']==8 and t['slot']==-17)
x,z=step
landing=top(cap[-2:],*np.mean(P[cap[-2:]].astype(float).reshape(-1,3)[:,::2],axis=0),-19.57)
assert abs(landing.area-1.39*.72)<.00015
assert landing.boundary.distance(sh.Point(x,z))<.0001 and abs(walk.boundary.distance(sh.Point(x,z))-.72)<.0001
assert walk.contains(sh.Point(x,z)) and landing.difference(walk).area<.00005
assert abs(-19.57-grade(x,z)-.036-.15344)<.00005
print('Neighbor contacts exact: 1492 asphalt, 667 path, 8 raised. 4591: 217 asphalt, 46 walk, 52 cheeks, 2 front, 20 rear top faces. All 11 rear probes, front nose and LoopPlants pass.')
# Preserve all garden shading outside the exact proposed address mask.
# Ownership here is nearest-house per loop-packets.mjs, not a parcel line.
nativeYard=(canonical/'YardSurface.bytes').read_bytes()
trialYard=(args.yard or r/'YardSurface.bytes').read_bytes()
assert digest(nativeYard)=='c55dedc69b06cdf9668687a34f18ade95331cbbbb56d35a0cc2d228987054ce0'
assert digest(trialYard)=='f340d6aa0651e9efc5503774728a52cb68de7b9fe4f04fcb7f12ba10d13ecc3e','4591 requires the corrected yard'
yard=[np.frombuffer(t,'u1').reshape(768,864,4) for t in (nativeYard,trialYard)]
changed=yard[0]!=yard[1]
assert changed.sum(axis=(0,1)).tolist()==[8620,7072,6759,0]
mask=np.any(changed,axis=2)
assert digest(mask.tobytes())=='f7198a6d0f9f50ca52ff0bb3c181e67bbefd0c1123b8122d0abd2d10c01fdcbe'
z,x=np.nonzero(mask);x=552+(x+.5)/4;z=-1176+(z+.5)/4
centers=np.frombuffer(src,offset=4,count=18,dtype='<f4').reshape(9,2)
gaps=np.hypot(x[:,None]-centers[:,0],z[:,None]-centers[:,1])
assert len(x)==10293 and np.all(np.argmin(gaps,axis=1)==8)
print('10,293 garden samples, all nearest owner 4591, alpha untouched.')
