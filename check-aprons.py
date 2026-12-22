"""Independent surface field tests. Run against staging or a .app bundle.
Tests real packed pages against GEOS containment in the source geometry.
"""
from pathlib import Path
from collections import defaultdict
import hashlib,json,struct,zlib,sys
import shapely as s
import numpy as np
base=Path('Unity/Assets/StreamingAssets/Amherst')
root=base if len(sys.argv)==1 else Path(sys.argv[1])/'Contents/Resources/Data/StreamingAssets/Amherst'
for n in ['aprons.bin','gardens.bin','sills.bin','kit.bin','routes.bin','world.bin','grading.bin','surface.bin']:
    if base!=root:
        def checksum(dir):
            with (dir/n).open('rb') as f:return hashlib.file_digest(f,'sha256').digest()
        assert checksum(base)==checksum(root),n
index=json.loads((root/'index.bin').read_bytes())
pages={};count=np.zeros(5,dtype='int64')
with (root/'aprons.bin').open('rb') as f:
    assert f.read(4)==b'YRD1'
    while head:=f.read(8):
        i,j,l=struct.unpack('<hhI',head)
        assert (i,j)not in pages and f'{i},{j}' in index
        b=zlib.decompress(f.read(l),-15)
        p=np.frombuffer(b,np.uint8).reshape(290,290,4)
        a=p[1:-1,1:-1]
        count+=np.array([((a[:,:,0]>=80)&(a[:,:,0]<208)).sum(),*[(a[:,:,k]>=128).sum() for k in range(1,4)],(a[:,:,0]>=208).sum()])
        pages[(i,j)]=p
assert len(pages)>1700
links=0
empty=np.zeros((290,290,4),np.uint8)
for (i,j),p in pages.items():
    for dx,dy in [(0,1),(1,0),(-1,0),(0,-1)]:
        other=pages.get((i+dx,j+dy),empty)
        a,b=(p,other) if dx+dy>0 else (other,p)
        okay=np.array_equal(a[:,-2:,:],b[:,:2,:]) if dx else np.array_equal(a[-2:,:,:],b[:2,:,:])
        assert okay,(i,j,dx,dy)
        links+=int(other is not empty)
print(len(pages),'verified cells,',links//2,'adjacent pairs, area m²',count*.25,flush=True)
shapes=defaultdict(list)
drives=defaultdict(list)
for typ,fid,rings in json.load(open('src/aprons.json')):
    g=s.Polygon(rings[0],holes=rings[1:])
    assert g.is_valid,(typ,fid)
    shapes[typ].append(g)
    if typ in ("drive","gravel"):drives[fid].append(g)
groups={'drive':1,'path':3,'gravel':2,'return':0,'collar':0,'island':0}
for t,group in shapes.items():
    # Sample each polygon on a 2 m lattice, keeping points a few cm
    # inside to allow for byte quantization.
    total=hits=0
    for g in group:
        x,y,X,Y=g.bounds
        xs,zs=np.meshgrid(np.arange(np.floor(x)+.25,X,2),np.arange(np.floor(y)+.25,Y,2))
        good=s.contains_xy(g.buffer(-.028),xs,zs)
        for u,v in zip(xs[good],zs[good]):
            a,b=int(u//144),int(v//144)
            val=pages[a,b][int((v-b*144)*2)+1,int((u-a*144)*2)+1,groups[t]]
            total+=1
            hits+=int(val>=(208 if t=='island' else 80 if groups[t]==0 else 128))
    print(t,hits,'of',total,'interior samples',flush=True)
    assert hits==total and total>100
# Decode every installed prop, and compare the footprint to the vector
# drive, independently of the candidate filters in the baker.
from shapely.affinity import rotate
import math
pages.clear()
roster=json.loads(Path('output/apron-study/placed.json').read_bytes())
expected={(k,float(np.float32(x)),float(np.float32(z))):(x,z,yaw,fid)for k,x,z,yaw,fid,idx in roster}
assert len(expected)==len(roster)
counts=[0,0]
props=[];catalog=s.STRtree([p for key,v in shapes.items()for p in v])
with (root/'gardens.bin').open('rb')as f:
    assert f.read(4)==b'GDN1'
    for _ in range(3):
        n,=struct.unpack('<I',f.read(4))
        assert n%72==0 and n>288 and np.isfinite(np.frombuffer(f.read(n),'<f4')).all()
    while head:=f.read(12):
        i,j,n,total=struct.unpack('<hhII',head)
        payload=zlib.decompress(f.read(n),-15)
        k=146*146*2
        assert len(payload)==k+total*13 and (i,j) not in pages
        pages[(i,j)]=np.frombuffer(payload[:k],np.uint8).reshape(146,146,2)
        for model,x,z,a in struct.iter_unpack('<Bfff',payload[k:]):
            assert (i,j)==(x//144,z//144)
            u,v,b,fid=expected.pop((model,x,z))
            assert math.hypot(x-u,z-v)<.001 and abs(a-b)<.0001
            if model>=44:
                assert model<50
                g=rotate(s.box(x-1,z-2.53,x+1,z+2.53),a,(x,z),use_radians=True)
                assert any(p.covers(g)for p in drives[fid]),('car off drive',fid)
                counts[0]+=1
            else:
                assert model<=2
                g=s.Point(x,z).buffer(.412)
                assert not len(catalog.query(g,'intersects')),('post on hardscape',fid)
                counts[1]+=1
            props.append(g)
assert not expected
near=s.STRtree(props).query(props,'intersects')
assert np.array_equal(near[0],near[1]),'overlapping props'
empty=np.zeros((146,146,2),np.uint8)
for (i,j),p in pages.items():
    for dx,dy in [(0,1),(1,0),(-1,0),(0,-1)]:
        other=pages.get((i+dx,j+dy),empty)
        a,b=(p,other) if dx+dy>0 else (other,p)
        okay=np.array_equal(a[:,-2:,:],b[:,:2,:]) if dx else np.array_equal(a[-2:,:,:],b[:2,:,:])
        assert okay,('garden seam',i,j,dx,dy)
print('Garden pages',len(pages),'vehicles on drives',counts[0],'posts outside pavement',counts[1])
with (root/'kit.bin').open('rb') as f:
    for idx in range(64):
        size,=struct.unpack('<I',f.read(4))
        walls=np.frombuffer(f.read(size),'<f4').reshape(2,-1,3)
        if not (24<=idx<38 or 50<=idx<64):continue
        assert np.isfinite(walls).all()
        mapped=walls[1,:,0]==-1
        assert mapped.sum()>=6*8 and mapped.sum()%6==0
        assert np.all(walls[1,mapped,1:]>0) and np.all(walls[1,mapped,1:]<1)
        assert np.all(np.ptp(walls[0,mapped].reshape(-1,6,3),axis=1)[:,1]>.7)
    assert not f.read(1)
print('All 28 standard and shallow-porch variants include the new window layer')
