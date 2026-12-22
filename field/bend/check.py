"""Check frozen Bend against the frozen Streetside world from the project root.
--control selects the original. --player APP verifies signed embedded assets,
stream bytes, and the street atlas. --pack DIR checks isolated Bend payloads.
"""
import ctypes
import argparse,json,runpy,struct,subprocess,zlib
from pathlib import Path
from hashlib import file_digest,sha256
from collections import Counter
import numpy as np

if not __debug__:raise RuntimeError('Enable assertions')
base=Path('.source-versions/streetside-release-01')
endpoint=Path('.source-versions/bend-release-01')
bendRaw=(endpoint/'version.json').read_bytes()
assert sha256(bendRaw).hexdigest()=='364963561dc96415b767c56c2245945a195ae614c596886961cdd00ddbe70b84'
bendFiles=json.loads(bendRaw)['files']
assert len(bendFiles)==2280
assets=Path('Unity/Assets')
prior=base/assets
raw=(base/'version.json').read_bytes()
assert sha256(raw).hexdigest()=='1e4a70392c0742861381b1c511a54dba64252f2f23e3d84cbfff5935ac7b97ff'
frozen=json.loads(raw)['files']
assert len(frozen)==2202

def digest(path):
    with path.open('rb')as f:return file_digest(f,'sha256').hexdigest()

def trusted(name):
    path=base/name
    assert digest(path)==frozen[str(name)][1],('damaged Streetside reference',str(name))
    return path

stroll=runpy.run_path(str(trusted('scripts/field/stroll/check.py')))
core,hearth,node,ridge,east,porch=(stroll[k]for k in ('core','hearth','node','ridge','east','porch'))
room,normals,floor,spacing=(stroll[k]for k in ('room','normals','floor','spacing'))

def inventory(live,player,control):
    def paths(root):return {p.relative_to(root)for p in root.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==732 and paths(prior)==expected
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
    'Amherst/BendFronts.cs':'046b5735252cac9dd40d23438c5ca3b30ac2a79d793ee0918c57f4852bbfdf95',
    'Amherst/BendHorizon.cs':'6aeb12818e840a198f286e65e2ceac6ccdfa90806be8cc027bcbd2974bfa0705',
    'Amherst/BendLeaves.cs':'14750c23b42bce2b999fecc79182159ac4c1268e481ebcca2198289a64a121a1',
    'Amherst/BendSurface.cs':'8b9d2c1aefd7c618e3fc773c2ff1365b8ed21b6f2567f871ccf2ad0167d3c4b4',
    'Amherst/Horizon.cs':'2bae895764ce6bd5716bcc272358aff49f140e5ace3cdf1bd1ed337193575be3',
    'Amherst/Neighborhood.cs':'b4bf0622b84a27ff25f500d3d57037ec3932e983eae35a22115cbc4a8ed461a0',
    'Amherst/Skyline.cs':'2dc0eae1b5c30ba370fb1a87142eb4337dcc61c2b3cd105c2be8849f770fb139',
    'Amherst/Streaming.cs':'0efa367f1196dc9303ec376bcfb0f6d62a4606d2c05c5d60a3448f20dacf2063',
    'Amherst/Stroll.cs':'1e288974145f2e62d6402d05f77874f22d6f107265db35ed0bbf24d8b1a774fa',
    'Editor/BendBake.cs':'62591cbed63f40e845c41cbb57cbef6ba809deca136b23bf43a9392336fa2285',
    'Resources/BendEdge.bytes':'062a1b2017fb7251b96ae899b78c736e7a55f0c812070622f3dcf3b8ee132bc0',
    'Resources/BendFronts.bytes':'05947bb0869b2cc91d4fce40b9c0af0b153ea14e408144e3484f7f60de5ada8b',
    'Resources/BendLeaves.bytes':'055423ed4e3d10438c8a3e2afb60bd7ccdf74de82b9c6d44aa5b29952c79d99e',
    'Resources/BendPage.png':'b7926c7ec22e2d3380cc2dadef694723a0639f8e541ef74ef1a5a6847bed0143',
    'Resources/DistantStreets.jpg':'050d57b7fb275834c13160d61bcb7c137f71d43094032f4c58f685b42b3ef720',
}
streetPin='3dc5e75d121c38a9c0e2f9afa1950e9a80a27a887c9e4bfd26261a053e77838c'
pagePin='f3d7cec997059f1d88c4fe455b0d8948d426ff223ab42ab89d47e52fdf4c86a1'

def leaves(path,live,source,ids):
    b=path.read_bytes()
    assert struct.unpack_from('<4s3I',b)==(b'BDL1',(live/'Resources/Cherry.bytes').stat().st_size,17,59280)
    header=np.frombuffer(b,dtype='<u4',offset=16,count=34).reshape(17,2)
    assert set(header[:,0])=={2,4,6}and header[:,1].sum()==59280
    assert np.all(header[:,1]%8==0)and np.all((header[:,1]>0)&(header[:,1]*3<65536))
    groups=[np.full(n,-1,int)for _,n in header]
    indices=np.full(len(ids),False)
    pos=16+34*4
    runCount=0
    for owner in range(10):
        # SplitEast/Porch precede the leaf lookup in the residual buffer.
        baseIndex={0:39923,2:47641}.get(owner,0)
        lookup=np.flatnonzero(ids==owner)[baseIndex:]
        runs,=struct.unpack_from('<I',b,pos)
        pos+=4
        runCount+=runs
        for _ in range(runs):
            a,n,group,offset=struct.unpack_from('<4H',b,pos)
            pos+=8
            assert 0<n and a+n<=len(lookup) and group<len(groups) and offset+n<=len(groups[group])
            keys=lookup[a:a+n]
            assert not indices[keys].any() and (groups[group][offset:offset+n]==-1).all()
            indices[keys]=True
            groups[group][offset:offset+n]=keys
    assert pos==len(b)
    # Find every folded blade using the original vertices independently
    # of the new directory. No vertex, blade or split packet may be lost.
    p,c=source
    f=p.reshape(-1,9)
    starts=np.flatnonzero((f[:-7,:3]==f[1:-6,:3]).all(1)&(f[:-7,:3]==f[7:,6:]).all(1)&
          (f[:-7,3:6]==f[1:-6,6:]).all(1)&(f[:-7,6:]==f[4:-3,6:]).all(1)&
          (f[3:-4,:3]==f[7:,:3]).all(1))
    assert len(starts)==7410 and np.diff(starts).min()>=8
    original=starts[:,None]+np.arange(8)
    assert np.array_equal(np.flatnonzero(indices),original.ravel())
    assert np.sum(np.ptp(ids[original].astype(int),axis=1)>0)==28
    assert (c[original]==c[starts,0][:,None,None,:]).all()
    crossing=0
    for (mask,n),target in zip(header,groups):
        assert np.all(target>=0)and np.all(np.diff(target.reshape(-1,8),axis=1)==1)
        assert np.all(np.diff(target)>0)
        blade=p[target].reshape(-1,24,3).astype(float)
        assert np.all(np.floor(blade[:,:,2]/144)==-8)
        west=blade[:,:,0]<720
        owners=2*west.any(1)+4*(~west).any(1)
        assert np.all(owners==mask)
        crossing+=int((owners==6).sum())
        centers=(1.24*blade[:,9]+.77*blade[:,2])/2.01
        assert len(np.unique(np.floor(centers[:,[0,2]]/24),axis=0))==1
    assert crossing==18
    return indices,dict(groups=len(groups),runs=runCount,leaves=len(starts),seamBlades=crossing,splitPackets=28)

def transfers(live,leaf):
    source,ids=hearth['packet'](live/'Resources')
    used,report=leaves(leaf,live,source,ids)
    survey=json.loads(trusted('scripts/field/stroll/private-streetside.json').read_bytes())
    assert digest(live/'Resources/Cherry.bytes')==survey['cherry']
    assert digest(live/'Resources/LoopPackets.bytes')==survey['packets']
    faces={-2:[],-17:[],0:[]}
    preserved=source[1,:,0,0]==-14
    preserved[:39923]=True
    preserved[53384:53384+47641]=True
    preserved[163952:164110]=True
    for start in (189922,204386,218866,233346,247826):preserved[start:start+92]=True
    for s in survey['stats']:
        if s['owner']!='Cherry':continue
        owner=s['packet']
        a,b=s['packetFaces']
        i,j=s['globalFaces']
        sel=np.flatnonzero(ids==owner)
        assert np.array_equal(sel[a:b],np.arange(i,j))
        assert sha256(source[:,i:j].tobytes()).hexdigest()==s['xyzUVsha256']
        tag=s['slot']
        assert np.all(source[1,i:j,:,0]==tag)
        faces[tag].extend(range(i,j))
        if 'cheeks'in s:
            lo,hi=s['cheeks']
            assert lo==b and tag==-17
            faces[0].extend(sel[lo:hi])
    assert [len(faces[k])for k in (-2,-17,0)]==[1262,629,576]
    for slot,idx in faces.items():
        assert len(idx)==len(set(idx))and not used[idx].any()
        used[idx]=True
    assert not (used&preserved).any()
    assert used.sum()==61747
    assert not (np.isin(source[1,:,0,0],[-2,-17])&~(preserved|used)).any()
    return {tag:source[:,idx]for tag,idx in faces.items()},report

def fronts(path,source):
    reader=stroll['Pages'](path,b'BFR1',13,-2)
    h=stroll['heights']()
    rows=set()
    pieces={tag:[[]for _ in range(10)]for tag in source}
    for _ in range(13):
        cx,cz,hx,hz=reader.row()
        reader.tag,=struct.unpack_from('<i',reader.data,reader.pos)
        reader.pos+=4
        assert (cx,cz)==(hx//2,hz//2) and cz==-8 and cx in (4,5)
        key=reader.tag,hx,hz
        assert key not in rows
        rows.add(key)
        for section in pieces[reader.tag]:
            mesh=reader.mesh()
            room(mesh,hx,hz)
            if reader.tag:assert (normals(mesh)[:,1]>0).all()
            section.append(mesh)
    counts={}
    shifts={}
    worst=0
    rowCount=0
    for tag,old in source.items():
        pages=[np.concatenate(group,axis=1) for group in pieces[tag]]
        counts[tag]=[page.shape[1]for page in pages]
        rowCount+=sum(counts[tag])
        if tag:
            # Assert multiplicity, attributes and winding of every drive
            # and walk face, independent of their new order on the GPU.
            bag=lambda p:Counter(tri.tobytes()for tri in p.swapaxes(0,1))
            assert bag(old)==bag(pages[0])
            before=normals(old)[:,1].sum()*.5
            shifts[tag]=max(abs(before-normals(p)[:,1].sum()*.5)for p in pages)
        else:
            # Vertical panels are split again on the native 3 m mesh.
            corners=lambda p:{r.tobytes()for r in p.transpose(1,2,0,3).reshape(-1,6)}
            assert corners(old)<=corners(pages[0])
        x,y,z=old[0].astype(float).transpose(2,0,1)
        t,u,v=old[1].transpose(2,0,1)
        lift=y-floor(h,3,3,x,z)
        for i,q in enumerate(pages[1:]):
            dx,dz=spacing(i)
            byKey={}
            for a,b,c,k,r,s in q.transpose(1,2,0,3).reshape(-1,6):
                byKey.setdefault((a,c,k,r,s),[]).append(b)
            predicted=floor(h,dx,dz,x,z)+lift
            for a,b,c,k,r,s in zip(x.flat,predicted.flat,z.flat,t.flat,u.flat,v.flat):
                worst=max(worst,min(abs(b-y)for y in byKey[a,c,k,r,s]))
    reader.tag=-17
    west,east=reader.mesh(),reader.mesh()
    reader.done()
    assert west.shape==east.shape==(2,4,3,3)
    assert np.array_equal(west[:,:,[0,2,1]],east)
    assert np.all(normals(west)[:,0]>0)and np.all(west[0,:,:,0]==720)
    assert set(west[0,:,:,2].flat)==set(np.float32([-1117.3046875,-1116,-1115.3486328125]))
    bottom=west[0,np.arange(4),[0,1,0,1]].astype(float)
    depths=[floor(h,dx,dz,bottom[:,0],bottom[:,2])-bottom[:,1]for dx in (6,12,36)for dz in (6,12,36)]
    assert np.min(depths)>.15999
    assert rowCount==30288 and counts[0][0]==1352
    assert worst<.000002 and max(shifts.values())<.001
    return dict(sourceDrives=1262,sourceWalks=629,sourceEdges=576,renderedFaces=counts,
                minSeamDepth=np.min(depths),maxAreaChange=max(shifts.values()),maxVerticalError=worst)

def edge(path,live):
    buf=path.read_bytes()
    assert buf[:4]==b'BE01' and len(buf)==536
    row=np.frombuffer(buf,'<u2',offset=4).reshape(133,2).astype(int)
    dst,src=row.T
    # The serialized source raster stays frozen. Only the upload copy
    # may change and every target comes from an unaltered grass sample.
    plan=Path('scripts/field/bend/1094.json')
    assert digest(plan)=='68bafa9faa78f127ea40b924851cea981187b2e13aa92e47338e3bd2a368a4c8'
    record=json.loads(plan.read_bytes())
    assert np.array_equal(dst,record['indices']) and np.array_equal(src,record['donors'])
    assert len(np.unique(dst))==133 and not np.intersect1d(src,dst).size
    assert np.all((src//288==dst//288)&(src>dst)&(src<=dst+4))
    folder=live/'StreamingAssets/Amherst'
    offset,n,size=json.loads((folder/'index.bin').read_bytes())['4,-8']
    with (folder/'world.bin').open('rb')as f:
        f.seek(offset)
        original=core['cell'](f.read(n),size)[1]
    assert sha256(original).hexdigest()==record['before']
    rgb=np.frombuffer(original,'u1').reshape(-1,4).copy()
    assert np.all(rgb[src,:3]==[111,139,67])
    rgb[dst,:3]=rgb[src,:3]
    assert sha256(rgb).hexdigest()==record['after']
    return dict(samples=len(row),drive=1094,uploadHash=record['after'])

def sourcePNG(path):
    js="""import {createCanvas,loadImage}from'@napi-rs/canvas'
const a=await loadImage(process.argv[1])
if(a.width!==1024||a.height!==1024)throw Error('bend page dimensions')
const ctx=createCanvas(1024,1024).getContext('2d')
ctx.drawImage(a,0,0)
process.stdout.write(Buffer.from(ctx.getImageData(0,0,1024,1024).data))"""
    rgba=subprocess.check_output([node,'--input-type=module','-e',js,str(path)])
    image=np.frombuffer(rgba,'u1').reshape(1024,1024,4)[::-1]
    # The source scan origin is z=-1152. PNG and Metal tile axes differ.
    assert sha256(image[32:-32,32:-32,:3].tobytes()).hexdigest()=='e592418e86041f57d78c09fa3f3f0b9e7bda10d86b49753a7e4e1084f722bf21'
    return image[:,:,:3]

def photo(payload,path):
    expected=sourcePNG(path)
    # Decode BC1 directly to confirm placement as well as byte identity.
    data=np.frombuffer(payload,'<u2',count=256*256*4).reshape(-1,4).astype(np.int32)
    colors=data[:,:2]
    r,g,b=colors>>11,(colors>>5)&63,colors&31
    ends=np.stack(((r<<3)|(r>>2),(g<<2)|(g>>4),(b<<3)|(b>>2)),-1)
    a,b=ends[:,0],ends[:,1]
    full=(colors[:,0]>colors[:,1])[:,None]
    palette=np.stack((a,b,np.where(full,(2*a+b)//3,(a+b)//2),np.where(full,(a+2*b)//3,0)),1)
    select=np.frombuffer(payload,'<u4',count=2*256**2).reshape(-1,2)[:,1]
    idx=(select[:,None]>>(2*np.arange(16)))&3
    image=palette[np.arange(len(idx))[:,None],idx].reshape(256,256,4,4,3).transpose(0,2,1,3,4).reshape(1024,1024,3)
    err=np.abs(image-expected)
    mean=float(err.mean())
    assert mean<3 and np.quantile(err,.99)<10
    assert mean*2<np.abs(image-expected[::-1]).mean()
    actual=sha256(payload).hexdigest()
    assert actual==pagePin,'unexpected Bend page or mips'
    return dict(bc1=actual,meanError=mean)

def additional(live,folder):
    addresses=folder/'BendLeaves.bytes'
    sides=folder/'BendFronts.bytes'
    upload=folder/'BendEdge.bytes'
    assert digest(addresses)==hooks['Resources/BendLeaves.bytes']
    assert digest(sides)==hooks['Resources/BendFronts.bytes']
    assert digest(upload)==hooks['Resources/BendEdge.bytes']
    source,groups=transfers(live,addresses)
    if (folder/'BendPage.png').exists():
        image=folder/'BendPage.png'
        assert digest(image)==hooks['Resources/BendPage.png']
        assert digest(folder/'BendPage.png.meta')=='131beb9c5fe53a6906ebd191dd9026d4b8c371f41b83b8bad2df40434f4c8033'
        sourcePNG(image)
    return dict(leaves=groups,fronts=fronts(sides,source),edge=edge(upload,live))

num=core["num"]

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
        def textureBytes(key,side,levels,total):
            marker=struct.pack('<I',len(key))+key+bytes(-len(key)%4)
            assert resources.count(marker)==1,key
            at=resources.index(marker)+len(marker)
            assert struct.unpack_from('<7I',resources,at)==(1,side,side,total,0,10,levels),('expected BC1',key)
            page='resources.assets.resS'
            local,used,chars=struct.unpack_from('<QII',resources,at+92)
            assert used==total and chars==len(page) and resources[at+108:at+108+chars]==page.encode()
            offset,capacity=table[page]
            assert local+total<=capacity
            head=offset+local
            pos=0
            bc1=bytearray()
            for i in range(blocks):
                k,c,flags,rel=num(info,20+18*i,'IIHQ')
                if pos+k>head and pos<head+total:
                    assert start+rel+c<=f.seek(0,2)
                    f.seek(start+rel)
                    raw=unzip(f.read(c),k,flags&63)
                    bc1.extend(raw[max(head-pos,0):min(k,head+total-pos)])
                pos+=k
            assert len(bc1)==total
            return bc1
        bc1=textureBytes(b'DistantStreets',8192,14,44739256)
        exterior=stroll['atlas_exterior'](bc1,(4208,5136,4224,5200))
        assert exterior=='8c0d21ea5695f265b9273661ea05933cb343f3b2cc9f2e0522bc05409830b6ea','unrelated signed atlas change'
        texture=sha256(bc1)
        del bc1
        assert texture.hexdigest()==streetPin,'stale packed DistantStreets atlas'
        page=textureBytes(b'BendPage',1024,11,699064)
        pageResult=photo(page,directory/'Resources/BendPage.png')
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
    return dict(embeddedBytes=out,compiledChapterText=names,atlasBC1=texture.hexdigest(),atlasExterior=exterior,bend=pageResult)

def signed(app,player,live,control):
    code=player/'Managed/Assembly-CSharp.dll'
    if control:
        assert digest(code)=='103b883ab409739774aa4629f95c46b97cbe00a3c7c3b56d51ea324a2703a58a'
        assert digest(player/'data.unity3d')=='5670613929c4ed9fa14acedbeda393eeabdee3e2b1dd4555c1c56013e9849a48'
        return stroll['signed'](app,player,live,False)
    assert digest(code)=='3052ddebfbf71e919196b58728f3c57f0dad871c988500e02ec48cc3a1412b75'
    assert digest(player/'data.unity3d')=='9e53f26661b2401e6d2c1af21c6e7ecb11875c1cc753873d098480bb121724bc'
    dll=code.read_bytes()
    for name in ('LoadBendFronts','TransferBendFronts','LoadBendLeaves','TransferBendLeaves','DrawBendLeaves',
                 'CreateBendRidge','PublishBendRidge','FitBendEdge','StrollDampReady','LoadStrollExtras','LoadWalkMargins','DrawWalkMargins','TransferWalkEnds','StrollMesh','LoadStroll','UpdateStroll','DrawStroll','StrollWalk',
                 'InitPorch','UpdatePorch','DrawPorchGround','SplitPorch','DrawEastGround','SplitEast',
                 'ReadApproach','ReadEastApproach','DressSiding','DriveClock','SaveTrace','EastLoopLine'):
        assert name.encode()+bytes(1)in dll,('missing compiled hook',name)
    for name in ('BendFronts','BendLeaves','BendEdge','BendPage','Expected BFR1',
                 'StrollExtras','-strollDamp','StrollVerge','StrollStone','StrollWalk','-strollRain','-strollWalk','-strollFilm','Stroll walk transfer',
                 'PorchDistance','Expected 175 PRC1 after LAP1','175 ownership conflict',
                 '175 silhouette count','Stale 175 packet ranges','Incomplete 175 index partition',
                 '-driveClock','-clockWarm','-clockClean','-eastWalk','-eastDrive','-eastRear',
                 '-ridgeWalk','-hearthWalk','_Cherry','Hearth','Cherry','LoopPackets','LoopPlants'):
        assert name.encode('utf-16-le')in dll,('stale Bend player',name)
    east['compiled_contacts'](dll)
    hearth['glass_in_player'](player,False)
    result=compiled(player,live)
    assert len(result['embeddedBytes'])==72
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
        return dict(mode='isolated Bend',**additional(prior,args.pack))
    control=args.control
    app=args.player
    live=prior if control else endpoint/assets
    if not control:
        for name,(_,pin,_)in bendFiles.items():
            if name.startswith('scripts/field/bend/') or name.startswith('Unity/Assets/') and name.endswith('.meta'):
                assert digest(endpoint/name)==pin,('damaged Bend reference',name)
    player=None
    if app:
        assert app.resolve().is_relative_to(Path.cwd()) and app.suffix=='.app'
        runpy.run_path(str(trusted('scripts/check-unityfs.py')))['check'](app)
        subprocess.run(['codesign','--verify','--deep','--strict',app],check=True)
        player=app/'Contents/Resources/Data'
    audit=inventory(live,player,control)
    source,account=porch['parcel'](live)
    geometry=porch['identity'](live)
    geometry.update(stroll['check'](live,live/'Resources'))
    if not control:geometry.update(additional(live,live/'Resources'))
    geometry.update(porch=porch['sidecar'](live/'Resources/PorchDistance.bytes',source))
    actual=signed(app,player,live,control)if player else None
    return dict(mode='Streetside control'if control else 'frozen Bend',
                baseline=base.name,assets=audit,geometry=geometry,cherry=account,signedPlayer=actual)

if __name__=='__main__':print(json.dumps(run(),indent=2,allow_nan=False))
