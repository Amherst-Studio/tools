"""Check frozen Streetside against the frozen Porchlight world from the project root.
--control selects the original. --player APP verifies signed embedded assets,
stream bytes, and the street atlas. --pack DIR checks isolated Streetside payloads.
"""
import ctypes
import argparse,json,runpy,struct,subprocess,zlib
from pathlib import Path
from hashlib import file_digest,sha256
from collections import Counter
import numpy as np

if not __debug__:raise RuntimeError('Enable assertions')
base=Path('.source-versions/porchlight-release-01')
endpoint=Path('.source-versions/streetside-release-01')
streetRaw=(endpoint/'version.json').read_bytes()
assert sha256(streetRaw).hexdigest()=='1e4a70392c0742861381b1c511a54dba64252f2f23e3d84cbfff5935ac7b97ff'
streetFiles=json.loads(streetRaw)['files']
assert len(streetFiles)==2202
assets=Path('Unity/Assets')
prior=base/assets
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='17b1e3869ae7ebf2bd4bbc8e40371ca301c6a58dc94da73d2a2fc3be7153af67'
frozen=json.loads(raw)['files']
assert len(frozen)==2145

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Porchlight reference',str(name))
    return path

porch=runpy.run_path(str(trusted('scripts/field/porch/check.py')))
core,hearth,node,ridge,east=(porch[k] for k in ('core','hearth','node','ridge','east'))

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==718 and paths(prior)==expected
    stream={p for p in expected if p.parts[0]=='StreamingAssets' and p.suffix!='.meta'}
    assert len(stream)==23
    changes={}if control else hooks
    extra=set(map(Path,changes))-expected
    meta={Path(str(p)+'.meta')for p in extra}
    actual=paths(live)
    assert expected|extra<=actual and actual<=expected|extra|meta,('missing or unrelated inputs',(expected|extra)-actual,actual-expected-extra-meta)
    if player:
        assert meta<=actual
        found={Path('StreamingAssets')/p for p in paths(player/'StreamingAssets')if p.suffix!='.meta'}
        assert stream==found,('stream inventory',stream^found)
    for p in sorted(expected|extra):
        if p in expected:
            trusted(assets/p)
            original=frozen[str(assets/p)][1]
        else:original=None
        approved=changes.get(str(p),original)
        current=approved if control else digest(live/p)
        assert current==approved,('scope mismatch',str(p))
        if player and p in stream:
            assert digest(player/p)==current,('stale signed stream',p)
    sources={k for k in frozen if k.startswith(('src/','native/'))}
    root=base if control else endpoint
    assert len(sources)==111
    for name in sorted(sources):
        trusted(name)
        if not control:assert digest(root/name)==frozen[name][1],('changed geography input',name)
    return dict(changed=sorted(k for k in changes if Path(k)in expected),
                added=sorted(map(str,extra)),retained=len(expected)-len(changes)+len(extra),
                identicalSources=len(sources),streamCount=len(stream),verifiedInPlayer=bool(player))

hooks={
    'Amherst/Neighborhood.cs':'9bea3a1bb023b3d629764b852bf405be53cf240f4e8c9500389f5a8fba876429',
    'Amherst/PineCheck.cs':'b4c297215b284dd7143c173f40343020b04cdb40e5c808520b97555b95e36a71',
    'Amherst/PlayCheck.cs':'e90c611de68a5093bafcab2c7b785dad1b9b28ad3564dbbae6cd1545f7a23ab6',
    'Amherst/Skyline.cs':'55d6d83066acae5dadbec82f83371d747b53c35d63e72e5d264bb3a91dd219d6',
    'Amherst/Streaming.cs':'8e3c72b76166742201b7c097c6bcef278311e55be2caf0530aba2dfa7f0fb0dd',
    'Amherst/Stroll.cs':'59f5175e8df2099aaedf19e41f335c779d7d86c54ce5ced7ee41359a12d07423',
    'Amherst/StrollVerge.cs':'d9a60721a9c9f7e69948bba3776283a8749566267244ccad606c9e6ca4093e59',
    'Amherst/StrollWalk.cs':'46269778c6696f8d01a974fb6ee73b25999ba5031c9ae4568dbb3c54904e1ed7',
    'Amherst/Weather.cs':'7e799b4988bc441e100249040b0fba28f4b561f1b5ae9d196a82e79f39d86d90',
    'Resources/DistantStreets.jpg':'1e9f7926cc0c78ac7a51a7bf9b181fd0f2d635eed29cc1c900e5c625b6ec9c9d',
    'Resources/StrollExtras.bytes':'a4b6124d241e029c25bb4ff6f8c827b716ed3adade4d706bf3b8727f420bf491',
    'Resources/StrollStone.bytes':'9a82342e8096701908e99ae15f46e18e6cb36a85922b3297cce95823e6695d61',
    'Resources/StrollVerge.bytes':'1fcd4318153d1040310a104e16d32a5e502dcfecbbb77d74d7e2ee99433acfa9',
    'Resources/StrollWalk.bytes':'045681127ada8cbd350a3ca63ed0b9e1084c290c5b2ba0477fddc3a4d335bd2d',
}
streetPin='a66d66bfb7edf80480fc5cfc698fe15ed3f5f45338558520a3e3072c74649b76'

def heights():
    js="""import{height}from './scripts/graded-height.mjs'
const grid=Array.from({length:85},(_,j)=>Array.from({length:121},(_,i)=>height(468+3*i,-1188+3*j)))
process.stdout.write(JSON.stringify(grid))"""
    return np.array(json.loads(subprocess.check_output([node,'--input-type=module','-e',js],cwd=base)))

def floor(grid,dx,dz,x,z):
    i,j=np.floor(x/dx).astype(int)*dx,np.floor(z/dz).astype(int)*dz
    t,v=(x-i)/dx,(z-j)/dz
    i,j=(i-468)//3,(j+1188)//3
    a,b,c,d=grid[j,i],grid[j,i+dx//3],grid[j+dz//3,i],grid[j+dz//3,i+dx//3]
    return np.where(t+v<=1,a*(1-t-v)+b*t+c*v,d*(t+v-1)+b*(1-v)+c*(1-t))-(0 if dx==3 else .54)

def surfaces(live):
    root=live/'StreamingAssets/Amherst'
    index=ridge["ledger"](root)
    rows={}
    walkCounts={}
    edge=Counter()
    with (root/'world.bin').open('rb')as f:
        for cx,total,pin in (
            (3,690,'8c20ad59c28e3be9cb9b6698216f5b957665c99f8a6400da10004e858677d162'),
            (4,3130,'191f8ef5cd2877338664e60d9507803ab2634d2546b7b06388fd4ac3cb4a956a'),
            (5,233,'f2965d0e0b5a2bcb5f79e07dd7a6c4161656ef4c8c345e8ed8a68f6a7100a5d4')):
            start,n,size=index[f'{cx},-8']
            f.seek(start)
            mesh=core['triangles'](core['cell'](f.read(n),size)[2])
            take=mesh[:,1,0,0]==-28
            if cx==3:
                take&=np.all((mesh[:,0,:,0]>513)&(mesh[:,0,:,2]> -1134),1)
            faces=mesh[take]
            assert len(faces)==total and sha256(faces.tobytes()).hexdigest()==pin
            walkCounts[cx]=total
            horizon=np.floor(faces[:,0].astype(float).mean(1)[:,[0,2]]/72).astype(int)
            # Independent replay of TransferWalkEnds. An overhang can
            # begin on the border. Never lose a true interior triangle.
            if cx>3:
                x=faces[:,0,:,0]
                moved=(x.max(1)<=cx*144)&(x.min(1)<cx*144)
                assert np.array_equal(moved,horizon[:,0]//2!=cx)
                edge[cx]=int(moved.sum())
            for hx,hz in np.unique(horizon,axis=0):
                same=np.all(horizon==[hx,hz],axis=1)
                rows[cx,-8,hx,hz]=faces[same].transpose(1,0,2,3)
    assert edge=={4:5,5:34}and len(rows)==10
    mesh,ids=hearth["packet"](live/'Resources')
    stone=mesh[1,:,0,0]==-14
    curb=mesh[:,stone]
    assert sha256(curb.tobytes()).hexdigest()=='5ab0529726143a9167dd2f7b9dc7af273c0af91b57089cac6a84dbd1df10d5af'
    fragments=Counter(ids[stone].tolist())
    assert fragments=={9:886,4:824,7:306,2:300,0:269,1:239,3:136,8:104}
    return rows,curb,dict(publicWalks=walkCounts,overhangs=edge,stoneFacesByPacket=fragments)

class Pages:
    def __init__(self,path,magic,count,tag):
        self.data=path.read_bytes()
        assert struct.unpack_from('<4sI',self.data)==(magic,count)
        self.pos=8
        self.tag=tag
    def row(self):
        key=struct.unpack_from('<4i',self.data,self.pos)
        self.pos+=16
        return key
    def mesh(self):
        size,=struct.unpack_from('<I',self.data,self.pos)
        self.pos+=4
        assert size>0 and size%72==0
        p=np.frombuffer(self.data,'<f4',size//4,self.pos).reshape(2,-1,3,3)
        self.pos+=size
        assert np.isfinite(p).all()
        if self.tag==0:assert np.all((p[1]>=0)&(p[1]<=1))
        else:assert np.all(p[1,:,:,0]==self.tag)
        assert np.all(np.linalg.norm(normals(p),axis=1)>0)
        return p
    def done(self):
        assert self.pos==len(self.data)

def normals(mesh):
    q=mesh[0].astype(float)
    return np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])

def room(p,hx,hz):
    flat=p[0][:,:,[0,2]]
    assert np.all(flat>=[72*hx,72*hz])and np.all(flat<=[72*hx+72,72*hz+72])

def spacing(i):
    return [6,12,36][i%3],[6,12,36][i//3]

def walks(path,table,h):
    pack=Pages(path,b'SWL1',10,-28)
    supplied=set()
    counts=np.zeros(9,int)
    changes=0
    worst=0
    for _ in range(10):
        key=pack.row()
        assert key not in supplied
        supplied.add(key)
        source=table[key]
        cx,cz,hx,hz=key
        area=normals(source)[:,1].sum()*.5
        for i in range(9):
            dx,dz=spacing(i)
            p=pack.mesh()
            room(p,hx,hz)
            x,y,z=p[0].astype(float).transpose(2,0,1)
            assert np.max(abs((.8*x+.6*z)/4.75-p[1,:,:,1]))<.0001
            assert np.max(abs((-.6*x+.8*z)/4.75-p[1,:,:,2]))<.0001
            up=normals(p)[:,1]
            assert np.all(up>0)
            if dx==dz:
                assert np.array_equal(p[0][:,:,[0,2]],source[0][:,:,[0,2]])
                assert np.array_equal(p[1],source[1])
            changes=max(changes,abs(area-up.sum()*.5))
            worst=max(worst,np.max(abs(y-floor(h,dx,dz,x,z)-.031)))
            counts[i]+=p.shape[1]
        if (cx,cz)!=(hx//2,hz//2):
            assert pack.mesh().tobytes()==source.tobytes(),'near overhang changed'
    pack.done()
    assert supplied==table.keys()
    assert worst<.000002 and changes<.0002,(worst,changes)
    return dict(grids=counts.tolist(),maxAreaDelta=changes,maxHeightError=worst)

def stone(live):
    # Each live or distant page may have new split vertices. All old stone
    # positions, reveal heights, and UVs must still have exact matches.
    p=live.transpose(1,2,0,3).reshape(-1,6)
    return {row.tobytes() for row in p}

def stones(path,source,h):
    pack=Pages(path,b'SST1',6,-14)
    rows={(hx//2,-8,hx,hz)for hx in range(8,11)for hz in (-16,-15)}
    near=[]
    counts=np.zeros(9,int)
    changes=0
    worst=0
    far=[[]for _ in range(9)]
    for _ in range(6):
        key=pack.row()
        rows.remove(key)
        cx,cz,hx,hz=key
        part=pack.mesh()
        room(part,hx,hz)
        near.append(part)
        area=np.abs(normals(part)[:,1]).sum()*.5
        for i in range(9):
            dx,dz=spacing(i)
            page=pack.mesh()
            room(page,hx,hz)
            counts[i]+=page.shape[1]
            changes=max(changes,abs(area-np.abs(normals(page)[:,1]).sum()*.5))
            far[i].append(page)
    # Compute far elevations independently at every original corner.
    # Compare across the combined pages so clips on cell seams retain
    # their coordinates and UVs even when a wall has no area in plan.
    x,y,z=source[0].astype(float).transpose(2,0,1)
    relief=y-floor(h,3,3,x,z)
    for i,group in enumerate(far):
        dx,dz=spacing(i)
        points={}
        for a,b,c,tag,u,v in np.concatenate(group,axis=1).transpose(1,2,0,3).reshape(-1,6):
            points.setdefault((a,c,u,v),[]).append(b)
        target=floor(h,dx,dz,x,z)+relief
        u,v=source[1,:,:,1:].transpose(2,0,1)
        for a,b,c,d,e in zip(x.flat,target.flat,z.flat,u.flat,v.flat):
            worst=max(worst,min(abs(q-b)for q in points[a,c,d,e]))
    assert worst<.000002
    both=np.concatenate(near,axis=1)
    assert stone(source)<=stone(both)
    assert abs(np.abs(normals(source)[:,1]).sum()-np.abs(normals(both)[:,1]).sum())<.01
    assert changes<.0003
    west,east=pack.mesh(),pack.mesh()
    assert west.shape==east.shape
    assert np.all(west[0,:,:,0]==720)
    assert np.all(normals(west)[:,0]>0)
    assert np.array_equal(west[:,:, [0,2,1]],east)
    pack.done()
    return dict(original=source.shape[1],near=both.shape[1],grids=counts.tolist(),
                maxAreaDelta=changes,maxHeightError=worst,seamFacesPerSide=west.shape[1])

def verge(path,h):
    buf=path.read_bytes()
    magic,n=struct.unpack_from('<4sI',buf)
    assert magic==b'SVG1'
    pos=8
    counts=Counter()
    samples=[]
    spread=[]
    for _ in range(n):
        cx,cz,size=struct.unpack_from('<3i',buf,pos)
        pos+=12
        assert 0<size<65536*24 and size%72==0
        p=np.frombuffer(buf,'<f4',size//4,pos).reshape(2,-1,3,3)
        pos+=size
        assert np.isfinite(p).all()and np.all((p[1]>=0)&(p[1]<=1))
        counts[cx,cz]+=size//72
        x,y,z=p[0].astype(float).transpose(2,0,1)
        assert x.min()>=144*cx-.12 and x.max()<144*(cx+1)+.12 and cz==-8
        samples.append((y-floor(h,3,3,x,z)).ravel())
        spread.append((np.min(x),np.max(x),np.min(z),np.max(z),np.ptp(x),np.ptp(z),np.min(np.linalg.norm(normals(p),axis=1))))
    assert pos==len(buf)
    lifts=np.concatenate(samples)
    spans=np.array(spread)
    assert n==16 and counts=={(4,-8):44752,(5,-8):2790}
    assert np.all(spans.min(0)[[0,2]]>[610,-1117])and np.all(spans.max(0)[[1,3]]<[723,-1031])
    assert spans[:,4:6].max()<25 and spans[:,6].min()>0
    assert -.009<lifts.min()<0 and .12<lifts.max()<.15
    return dict(clusters=n,faces=sum(counts.values()),lowest=lifts.min(),highest=lifts.max())

def driveway_sources(live):
    # Resolve original Cherry indices after SplitPorch, before any of
    # these drawing transfers. Every contact and source vertex stays.
    p,ids=hearth['packet'](live/'Resources')
    aprons=p[:,163952:164110]
    assert sha256(aprons.tobytes()).hexdigest()=='a3597101c54b98116071bceac23df7dd83059b1babb5f9105558f4f59d348483'
    assert np.all(aprons[1,:,:,0]==-2)
    assert np.all(normals(aprons)[:,1]>0)
    assert abs(normals(aprons)[:,1].sum()*.5-127.903787)<1e-6
    inlets=(189922,204386,218866,233346,247826)
    grate=np.concatenate([p[:,i:i+92]for i in inlets],axis=1)
    assert sha256(grate.tobytes()).hexdigest()=='1bcf33fae403641551f43b137307add774bf57276ce6db867d1e464dae3bb882'
    assert np.all((grate[1]>=0)&(grate[1]<=1))
    spans=[(7,2738,163952,158),(9,3164,189922,92),(2,4828,204386,92),
           (9,11583,218866,92),(9,15684,233346,92),(9,19832,247826,92)]
    for parcel,first,offset,n in spans:
        ids2=np.flatnonzero(ids==parcel)
        if parcel==2:ids2=ids2[47641:]
        assert np.array_equal(ids2[first:first+n],np.arange(offset,offset+n))
    out={}
    for tag,mesh in [(-2,aprons),(0,grate)]:
        center=mesh[0][:,:,[0,2]].astype(float).mean(1)
        keys=np.floor(center/72).astype(int)
        for x,z in np.unique(keys,axis=0):
            out[x//2,z//2,x,z,tag]=mesh[:,np.all(keys==[x,z],axis=1)]
    assert {k:v.shape[1]for k,v in out.items()}=={(4,-8,9,-15,0):276,(4,-8,9,-16,0):184,
        (4,-8,9,-15,-2):1,(5,-8,10,-15,-2):122,(5,-8,10,-16,-2):35}
    return out

def extras(path,live,h):
    supplied=driveway_sources(live)
    seam=supplied[4,-8,9,-15,-2]
    reader=Pages(path,b'SXR1',5,0)
    counts=np.zeros(9,int)
    worst=0
    areas=0
    for _ in range(5):
        cx,cz,hx,hz=reader.row()
        reader.tag,=struct.unpack_from('<i',reader.data,reader.pos)
        reader.pos+=4
        source=supplied.pop((cx,cz,hx,hz,reader.tag))
        near=reader.mesh()
        room(near,hx,hz)
        assert Counter(q.tobytes()for q in near.swapaxes(0,1))==Counter(q.tobytes()for q in source.swapaxes(0,1))
        before=np.abs(normals(source)[:,1]).sum()*.5
        x,y,z=source[0].astype(float).transpose(2,0,1)
        relief=y-floor(h,3,3,x,z)
        for i in range(9):
            dx,dz=spacing(i)
            page=reader.mesh()
            counts[i]+=page.shape[1]
            room(page,hx,hz)
            areas=max(areas,abs(np.abs(normals(page)[:,1]).sum()*.5-before))
            if reader.tag==-2:assert np.all(normals(page)[:,1]>0)
            points={}
            for a,b,c,t,u,v in page.transpose(1,2,0,3).reshape(-1,6):
                points.setdefault((a,c,t,u,v),[]).append(b)
            predicted=floor(h,dx,dz,x,z)+relief
            tag,u,v=source[1].transpose(2,0,1)
            for a,b,c,t,d,e in zip(x.flat,predicted.flat,z.flat,tag.flat,u.flat,v.flat):
                worst=max(worst,min(abs(b-q) for q in points[a,c,t,d,e]))
    assert not supplied
    reader.tag=-2
    west,east=reader.mesh(),reader.mesh()
    reader.done()
    assert west.shape==east.shape
    assert np.all(west[0,:,:,0]==720)
    assert np.all(normals(west)[:,0]>0)
    assert np.array_equal(west[:,:, [0,2,1]],east)
    assert abs(west[0,:,:,2].min()+1078.9506)<.0001 and abs(west[0,:,:,2].max()+1077.4049)<.0001
    assert counts.tolist()==[718,812,802,900,618,630,888,630,618]
    assert np.array_equal(west[:,0,1:],seam[:,0,[2,1]])
    # At x=720, every permitted width meets a grid line and no z-grid
    # line crosses the 1.546 m edge. Endpoints bound the full closure.
    bottom=west[0,[0,1],[0,1]].astype(float)
    depths=[floor(h,dx,dz,bottom[:,0],bottom[:,2])-bottom[:,1]for dx in (6,12,36)for dz in (6,12,36)]
    assert .15999<np.min(depths)<.16001
    assert worst<.000002 and areas<.00006,(worst,areas)
    return dict(apronFaces=158,inletFaces=460,grids=counts.tolist(),seamFacesPerSide=west.shape[1],
                maxAreaDelta=areas,maxHeightError=worst)

def check(live,folder):
    rows,source,info=surfaces(live)
    if folder:
        h=heights()
        walk=folder/'StrollWalk.bytes'
        curb=folder/'StrollStone.bytes'
        vergeFile=folder/'StrollVerge.bytes'
        extra=folder/'StrollExtras.bytes'
        info.update(extras=extras(extra,live,h))
        info.update(verge=verge(vergeFile,h),walk=walks(walk,rows,h),stone=stones(curb,source,h))
        for path in (walk,curb,vergeFile,extra):
            assert digest(path)==hooks['Resources/'+path.name]
    return info

num=core["num"]

def levels(blob):
    pos=0
    for mip in range(14):
        side=max(1,2048>>mip)
        yield np.frombuffer(blob,'<u8',side*side,pos).reshape(side,side)
        pos+=side*side*8
    assert pos==len(blob)

# JPEG origin is upper left. Compare all BC1 blocks outside the
# 208 by 96 edit and every block of the seven coarsest mip levels.
def atlas_exterior(blob,bounds):
    h=sha256()
    for mip,words in enumerate(levels(blob)):
        if mip>=7:
            h.update(words)
            continue
        x0,z0,x1,z1=bounds
        size=4<<mip
        left,right=x0//size,(x1+size-1)//size
        top,bottom=(8192-z1)//size,(8192-z0+size-1)//size
        assert 0<=left<right<=len(words)and 0<=top<bottom<=len(words)
        h.update(words[:top]);h.update(words[bottom:])
        h.update(words[top:bottom,:left].tobytes());h.update(words[top:bottom,right:].tobytes())
    return h.hexdigest()


def compiled(app, directory):
    # UnityFS layout used by scripts/daybreak/verify_daybreak.py. Decode only
    # the overlapping resources.assets blocks in RAM, no extracted files.
    lib=ctypes.CDLL('/opt/homebrew/opt/lz4/lib/liblz4.dylib')
    def unzip(src,n,mode):
        if mode==0:
            assert len(src)==n
            return src
        assert 0<n<=2**24 and mode in (2,3)
        out=ctypes.create_string_buffer(n)
        assert lib.LZ4_decompress_safe(src,out,len(src),n)==n
        return out.raw
    with (app/'data.unity3d').open('rb') as f:
        h=f.read(96)
        assert h[:8]==b'UnityFS\x00' and num(h,8,'I')[0]==9
        loc=h.index(0,h.index(0,12)+1)+1
        total,c,n,flags=num(h,loc,'QIII')
        assert total==f.seek(0,2) and flags==0x243
        f.seek((loc+35)&~15)
        info=unzip(f.read(c),n,flags&63)
        start=(f.tell()+15)&~15
        blocks=num(info,16,'I')[0]
        p=20+18*blocks
        count=num(info,p,'I')[0]
        p+=4
        table={}
        for _ in range(count):
            offset,n,_=num(info,p,'QQI')
            q=info.index(0,p+20)
            table[info[p+20:q].decode()]=(offset,n)
            p=q+1
        assert p==len(info)
        head,length=table['resources.assets']
        assert 0<length<2**30
        resources=bytearray()
        pos=0
        for i in range(blocks):
            n,c,flags,rel=num(info,20+18*i,'IIHQ')
            if pos+n>head and pos<head+length:
                assert start+rel+c<=total
                f.seek(start+rel)
                b=unzip(f.read(c),n,flags&63)
                resources.extend(b[max(0,head-pos):min(n,head+length-pos)])
            pos+=n
        assert len(resources)==length
        # The imported streets atlas is a BC1 texture in a separate UnityFS
        # stream. A changed source JPEG alone cannot detect a stale player.
        marker=struct.pack('<I',14)+b'DistantStreets'+bytes(2)
        assert resources.count(marker)==1
        at=resources.index(marker)+len(marker)
        n=44739256
        assert struct.unpack_from('<7I',resources,at)==(1,8192,8192,n,0,10,14)
        page='resources.assets.resS'
        local,used,chars=struct.unpack_from('<QII',resources,at+92)
        assert used==n and chars==len(page) and resources[at+108:at+108+chars]==page.encode()
        offset,capacity=table[page]
        assert local+n<=capacity
        head=offset+local
        pos=0
        bc1=bytearray()
        for i in range(blocks):
            k,c,flags,rel=num(info,20+18*i,'IIHQ')
            if pos+k>head and pos<head+n:
                assert start+rel+c<=total
                f.seek(start+rel)
                raw=unzip(f.read(c),k,flags&63)
                bc1.extend(raw[max(head-pos,0):min(k,head+n-pos)])
            pos+=k
        exterior=atlas_exterior(bc1,(4096,5104,4304,5200))
        assert exterior=='b9645ae9e55e795ce8b475a6b3bc84483ffdfc44fb45037e13f42217991f9e81','unrelated signed atlas change'
        texture=sha256(bc1)
        del bc1
        source=digest(directory/'Resources/DistantStreets.jpg')
        assert source==hooks["Resources/DistantStreets.jpg"] and texture.hexdigest()==streetPin,'stale packed DistantStreets atlas'
    out={}
    # Compare every geometry, route and actor TextAsset, including nested
    # vehicle meshes and poses. The bundle stores bare stems for these files.
    for item in sorted((directory/'Resources').rglob('*')):
        if item.suffix not in ('.bytes','.json'):continue
        key=item.stem
        assert key not in out,('ambiguous asset stem',key)
        src=item.read_bytes()
        header=struct.pack('<I',len(key))+key.encode()+b'\x00'*(-len(key)%4)+struct.pack('<I',len(src))
        marker=header+src[:64]
        at=resources.find(marker)
        assert at>=0 and resources.find(marker,at+1)==-1,('missing/duplicate',key)
        at+=len(header)
        assert resources[at:at+len(src)]==src,('signed data mismatch',key)
        out[key]=sha256(src).hexdigest()
    code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
    names=['A day at Puffer’s','School days','West on Route 9','Still waters','Home again']
    assert all(name.encode('utf-16-le') in code for name in names),'missing chapter text in compiled player'
    return dict(embeddedBytes=out,compiledChapterText=names,atlasBC1=texture.hexdigest(),atlasExterior=exterior)

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    if control:
        assert digest(code)=='8bf9b18c41554efc0fdbadbcf3886bd983690c0a00a24f0544abfb3345c64fab'
        assert digest(player/'data.unity3d')=='23c54c73df51084e1906bfa34b479f2f635d13f216fc940149d0243ba3c69244'
        return porch['signed'](app,player,live,False)
    assert digest(code)=='103b883ab409739774aa4629f95c46b97cbe00a3c7c3b56d51ea324a2703a58a'
    assert digest(player/'data.unity3d')=='5670613929c4ed9fa14acedbeda393eeabdee3e2b1dd4555c1c56013e9849a48'
    dll=code.read_bytes()
    for name in ('StrollDampReady','LoadStrollExtras','LoadWalkMargins','DrawWalkMargins','TransferWalkEnds','StrollMesh','LoadStroll','UpdateStroll','DrawStroll','StrollWalk',
                 'InitPorch','UpdatePorch','DrawPorchGround','SplitPorch','DrawEastGround','SplitEast',
                 'ReadApproach','ReadEastApproach','DressSiding','DriveClock','SaveTrace','EastLoopLine'):
        assert name.encode()+bytes(1)in dll,('missing compiled hook',name)
    for name in ('StrollExtras','-strollDamp','StrollVerge','StrollStone','StrollWalk','-strollRain','-strollWalk','-strollFilm','Stroll walk transfer',
                 'PorchDistance','Expected 175 PRC1 after LAP1','175 ownership conflict',
                 '175 silhouette count','Stale 175 packet ranges','Incomplete 175 index partition',
                 '-driveClock','-clockWarm','-clockClean','-eastWalk','-eastDrive','-eastRear',
                 '-ridgeWalk','-hearthWalk','_Cherry','Hearth','Cherry','LoopPackets','LoopPlants'):
        assert name.encode('utf-16-le')in dll,('stale Streetside player',name)
    east['compiled_contacts'](dll)
    hearth['glass_in_player'](player,False)
    result=compiled(player,live)
    assert len(result['embeddedBytes'])==69
    assert result['atlasBC1']==streetPin
    chart=sha256(ridge['central'](player)).hexdigest()
    assert chart=='28604d808399e618c5a1563a911324ec93a3c55e1b62b6bb69b02638f9f23db3'
    return dict(path=str(app),centralBC1=chart,**result)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--player',type=Path)
    cli.add_argument('--pack',type=Path)
    args=cli.parse_args()
    if args.pack:
        if args.player or args.control:cli.error('--pack checks only staged geometry')
        return dict(mode='isolated Streetside',**check(prior,args.pack))
    control=args.control
    app=args.player
    live=prior if control else endpoint/assets
    if not control:
        for name,(_,pin,_)in streetFiles.items():
            if name.startswith('scripts/field/stroll/') or name.startswith('Unity/Assets/') and name.endswith('.meta'):
                assert digest(endpoint/name)==pin,('damaged Streetside reference',name)
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    audit=inventory(live,player,control)
    source,account=porch['parcel'](live)
    geometry=porch['identity'](live)
    geometry.update(check(live,None if control else live/'Resources'))
    geometry.update(porch=porch['sidecar'](live/'Resources/PorchDistance.bytes',source))
    actual=signed(app,player,live,control)if player else None
    return dict(mode='Porchlight control'if control else 'frozen Streetside',
                baseline=base.name,assets=audit,geometry=geometry,cherry=account,signedPlayer=actual)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
