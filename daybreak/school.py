"""Independent read-only check of the native project's Wildwood campus.
Use .cache/alignment/tools/bin/python -B scripts/daybreak/school.py.
No import of the project's geometry or placement code. See CREDITS.md for sources.
"""
from pathlib import Path
from hashlib import sha256
from math import cos,sin,hypot
from struct import unpack_from
import json, gzip, zlib
import numpy as np

here=Path(__file__).resolve().parent
repo=here.parent.parent
pack=repo/'Unity/Assets/StreamingAssets/Amherst'
data=(repo/'Unity/Assets/Resources/Places.bytes').read_bytes()
fit=json.loads((here/'fit.json').read_text())
X,Z,yaw=fit['fit']['origin']
c,s=cos(yaw),sin(yaw)
def world(u,v):return X+c*u-s*v,Z+s*u+c*v

# First Places packet is the detailed Wildwood model. Decode independent triangles.
n=unpack_from('<I',data,0)[0]
assert n>72 and n%72==0 and n+4<len(data)
P,colors=np.frombuffer(data,dtype='<f4',count=n//4,offset=4).reshape(2,-1,3,3).astype('float64')
assert np.isfinite(P).all() and np.isfinite(colors).all()
U=(P[:,:,0]-X)*c+(P[:,:,2]-Z)*s
V=(P[:,:,2]-Z)*c-(P[:,:,0]-X)*s
concrete=(colors==[0,0,1]).all((1,2))
print(f'Places.bytes SHA-256 {sha256(data).hexdigest()}')
print('Wildwood near packet',len(P),'triangles, concrete-marker triangles',sum(concrete))
# Collision and garden data from only the four affected 144 m tiles.
index=json.loads((pack/'index.bin').read_bytes())
items=[];boxes=[]; hashes={}
with (pack/'world.bin').open('rb') as src:
 for key in ['0,1','0,2','1,1','1,2']:
    p,size,rawsize=index[key];src.seek(p)
    payload=src.read(size)
    block=zlib.decompress(payload)
    assert len(block)==rawsize
    hashes[key]=sha256(payload).hexdigest()
    info=json.loads(block[4:4+unpack_from('<I',block)[0]])
    items.extend([(key,v) for v in info[0]])
    boxes.extend([(key,v) for v in info[1]])
print('Compressed world tiles',hashes)
# Reconstruct WorldData.Height from Unity's own survey/grade binaries.
samples=np.memmap(pack/'survey.bin',mode='r',dtype='<i2',shape=(3900,5500))
pages=np.memmap(pack/'grading.bin',mode='r',dtype=[('id','<i4'),('grid','<i2',(48,48))])
grade={int(q['id']):q['grid'] for q in pages}
overpasses=set(json.loads((pack/'overpasses.bin').read_bytes())['vertices'][::2])
lakePages=set()
with gzip.open(pack/'reservoirs.bin','rb') as src:
 hdr,bodies,nd,_=unpack_from('<iiii',src.read(16));assert hdr==0x314B414C
 src.read(bodies*4)
 for _ in range(nd):
    i,j,b=unpack_from('<hhB',src.read(5));lakePages.add((i+72,j+59))
    if not b:src.read(48*48*3)
def node(i,j):
    assert i+j*11000 not in overpasses and ((i-144)//48,(j-268)//48) not in lakePages
    assert 60 < i*3-10800 < 177 and 198 < j*3-9300 < 300  # Outside all Bank/Grade custom extents
    u,v=i//2,j//2
    A=sum(int(samples[v+dj,u+di]) for di in (0,i%2) for dj in (0,j%2))
    q=grade.get(i//48+256*(j//48))
    return A*.0125-95+(0 if q is None else int(q[j%48,i%48])*.001)
def height(x,z):
    u=(x+10800)/3;v=(z+9300)/3;i,j=int(u),int(v);u-=i;v-=j
    a,b=node(i+1,j),node(i,j+1)
    if u+v<=1:return a*u+b*v+node(i,j)*(1-u-v)
    return a*(1-v)+b*(1-u)+node(i+1,j+1)*(u+v-1)

# Locate any textured concrete paving at a sampled position. A lamp's own
# vertical footing and its bevel above grade cannot count as sidewalk.
def paving(x,z,surface):
    if not len(surface):return 0.
    a,b,d=surface.transpose(1,0,2);p=b-a;q=d-a
    det=p[:,0]*q[:,2]-q[:,0]*p[:,2];assert min(abs(det))>1e-8
    fx=x-a[:,0];fz=z-a[:,2]
    u=(fx*q[:,2]-fz*q[:,0])/det
    v=(p[:,0]*fz-p[:,2]*fx)/det
    hits=(u>=-1e-5)&(v>=-1e-5)&(u+v<1+1e-5)
    if not hits.any():return 0.
    return (a[:,1]+u*p[:,1]+v*q[:,1])[hits].max()-height(x,z)

fits=[q for q in fit['fixtures'] if q['type']=='LIGHT']
assert len(fits)==6
print('Town ID • Unity X,Y,Z at base • overall height • triangles • skirt burial min • pavement lift • exposed footing min • contact')
counts=0
for q in fits:
    fid=q['fid'];u,v=q['fitUV'];x,z=world(u,v);g=height(x,z)
    lot=fid in [11587,11588];r=.25 if lot else .21;h=9.144 if lot else 4.572
    matches=[(k,row) for k,row in boxes if hypot(x-row[0],z-row[1])<.001]
    assert len(matches)==1
    key,box=matches[0]
    assert key==f'{int(x//144)},{int(z//144)}' and np.allclose(box[2:5],[2*r,2*r,yaw],rtol=0,atol=.0001)
    # Cluster only triangles fully in this envelope. No reliance on vertex order.
    rel=P[:,:,1]-g
    near=((abs(U-u)<.46)&(V>v-.46)&(V<v+(1.26 if lot else .46))).all(axis=1)
    mask=near&((rel>.245)|(abs(rel+.11)<.0001)).all(axis=1)
    Q=P[mask];T=Q[:,:,1]-g
    assert len(Q)==(180 if lot else 400),(fid,len(Q))
    counts+=len(Q)
    assert abs(T.max()-h)<.0001 and abs(T.min()+.11)<.0001
    assert (colors[mask]>=0).all() and (colors[mask]<=1).all()
    N=np.cross(Q[:,1]-Q[:,0],Q[:,2]-Q[:,0])
    assert min(np.linalg.norm(N,axis=1))>1e-9
    skirt=(T.min(axis=1)<0)
    assert concrete[mask][skirt].all()
    # World Z reflection plus reversed winding yields identical outward test.
    assert (N[skirt][:,[0,2]]*(Q[skirt].mean(axis=1)[:,[0,2]]-[x,z])).sum(axis=1).min()>0
    base=np.unique(Q[T<0],axis=0)
    assert len(base)==(12 if lot else 16)
    assert np.max(abs(np.hypot(base[:,0]-x,base[:,2]-z)-r))<.00004
    assert np.linalg.norm(base.mean(axis=0)[[0,2]]-[x,z])<.00004
    if lot:
        assert .88<(V[mask].max()-v-.3585)<.90
    else:
        assert abs(np.hypot(Q[:,:,0]-x,Q[:,:,2]-z).max()-.441)<.00004
    # Exterior paving triangles overlapping the lamp footprint.
    surface=P[(U.max(1)>u-r)&(U.min(1)<u+r)&(V.max(1)>v-r)&(V.min(1)<v+r)&concrete&(~mask)&(rel.max(1)<.17)]
    stats=[]
    base=base[np.argsort(np.arctan2(base[:,2]-z,base[:,0]-x))]
    for a,b in zip(base,np.roll(base,-1,axis=0)):
        # Sample each footing's lower perimeter at <=1 cm intervals.
        count=int(np.ceil(np.linalg.norm(b-a)*100))
        for t in range(count):
            i,j,k=a+(b-a)*(t/count);H=height(i,k);lift=paving(i,k,surface)
            stats.append([H-j,lift,g+.247-H-lift])
    burial,lifts,lip=np.array(stats).T
    targetLift=.093 if fid in (11619,11620,11621) else 0
    assert np.max(abs(lifts-targetLift))<.00025
    assert min(burial)>.075 and min(lip)>.120
    print(f'{fid} • ({x:.3f},{g:.3f},{-z:.3f}) • {T.max():.3f} m • {len(Q)} • {min(burial)*1000:.1f} mm • {np.mean(lifts)*1000:.1f} mm • {min(lip)*1000:.1f} mm • PASS')
for u in [-52.67,-30,-10,10]:
    v=-5.79;x,z=world(u,v)
    assert all(hypot(x-p[0],z-p[1])>.1 for k,p in boxes)
    assert not (((abs(U-u)<.18)&(abs(V-v)<.18))&(P[:,:,1]-height(x,z)>.30)).any()
x,z=world(-54.5,-3.88)
oldx,oldz=world(-51,-3.88)
trees=[(k,v) for k,v in items if v[0]==15]
moved=[v for k,v in trees if hypot(v[1]-x,v[3]-z)<.001]
assert len(moved)==1 and all(hypot(v[1]-oldx,v[3]-oldz)>.1 for k,v in trees)
t=moved[0]
assert abs(t[2]+.14-height(x,z))<.0001 and np.allclose(t[5:8],[.36*.94,.36,.36*.94])
print('PASS',counts,'lamp triangles, all six colliders, four old positions clear. Tree species index 15 model rooted at −0.140 m relative to packed terrain.')
print('Static grounding only. Native shadows, receiver contact, camera and occlusion require gameplay captures.')
