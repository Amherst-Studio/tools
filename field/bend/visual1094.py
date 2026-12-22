"""Reconstruct the selected brown/grass blend using only signed 4,-8 pixels."""
import sys
sys.path.insert(0,'scripts/park')
from packed import Path,readjson,unpack,readchunk,np,sh,sha,json
p=Path('.source-versions/streetside-release-01')
store=p/'Unity/Assets/StreamingAssets/Amherst'
packet=readchunk(store/'world.bin',*readjson(store/'index.bin')['4,-8'][:2])
assert sha(packet)=='9fcf907f8544b7d7f3f43ad2774f7f0cb238f1837c9450861db2ccf79481c9be'
_,rgb,_=unpack(packet)
d=readjson(p/'src/loopfront.json')['651.4']
drive=sh.Polygon(d['ring']);walk=sh.Polygon(d['walk']['ring'])
Z,X=np.mgrid[-1151.75:-1008:.5,576.25:720:.5]
r,g,b=rgb[:,:,:3].transpose(2,0,1).astype(int)
edge=sh.contains_xy(drive.buffer(1),X,Z)&~sh.contains_xy(drive,X,Z)
proxy=(abs(r-145)<=10)&(abs(g-128)<=11)&(abs(b-121)<=6)&(r-g>10)&edge
assert proxy.sum()==78
# Exclude the one brown sample between ROAD 5 pixels and the approach lip.
# Preserve nearby entries, steps and any authentic paving fully.
assert np.flatnonzero(proxy&(Z> -1098)).tolist()==[33839]
line=(Z>=-1127.25)&(Z<=-1098.25)&(X>=636.75)&(X<=647)
# Include only the contiguous antialiased east edge that transitions to green.
base=proxy&line
assert base.sum()==77
blend=(r>=146)&(r<=161)&(g>=138)&(g<=155)&(b>=78)&(b<=122)
inside=sh.contains_xy(drive,X,Z)
right=(X>np.max(np.where(inside,X,-1),axis=1)[:,None])
scope=(base|blend)&line&right
assert np.all(scope[base])
targets=np.flatnonzero(scope)
donors=[]
for k in targets:
    j,i=divmod(k,288)
    sample=next(a for a in range(1,6) if np.all(rgb[j,i+a,:3]==[111,139,67]))
    assert all(scope[j,i:i+sample]|(b[j,i:i+sample]<78))
    donors.append(int(k+sample))
assert np.all(sh.distance(sh.points(X[scope],Z[scope]),walk)>2.4)
assert np.max(sh.distance(sh.points(X[scope],Z[scope]),drive))<2.1
after=rgb.copy()
after[scope,:3]=[111,139,67]
assert np.array_equal(rgb[:,:,3],after[:,:,3])
assert len(targets)==133 and len(set(donors))==58
assert sha(after.tobytes())=='55eecc26fe79312a66a65e948b70aa920ec73d3c8e6fa55b00a38773bf4ecc0f'
def verify():
    assert readjson(Path(__file__).with_name('1094.json'))==dict(key=[4,-8],source=1094,
        before=sha(rgb.tobytes()),after=sha(after.tobytes()),rgb=[111,139,67],
        indices=targets.tolist(),donors=donors)
    print('1094 visual only, 133 outside old warm samples, 58 sampled eastern grass donors')
if __name__=='__main__':
    verify()
