"""Read-only release guard from Whitney to the Main Street junction.
Use the alignment Python from the project root. --control checks Whitney.
--pack checks staging before the atlas is replaced. --player verifies the
signed app, complete streams, embedded geometry and BC1 distant atlas.
The default endpoint is frozen Junction. --lookout verifies the archived
Junction approach walks and both extra renderer hooks against Junction.
"""
import argparse,base64,ctypes,hashlib,json,os,runpy,shutil,struct,subprocess
from collections import Counter
from pathlib import Path
from hashlib import sha256
import numpy as np
import shapely as sh

if not __debug__:raise RuntimeError('Keep assertions enabled')
base=Path('.source-versions/whitney-release-01')
junction=Path('.source-versions/junction-release-01')
assets=Path('Unity/Assets')
prior=base/assets
stream=Path('StreamingAssets')
keys=('3,10','3,11')
manifest=(base/'version.json').read_bytes()
assert sha256(manifest).hexdigest()=='ed0fcb3ec64ee91510e49e4582f55aadaebd71495612e73b043e8ba692ea21cf'
frozen=json.loads(manifest)['files']

def verified(name):
    with (base/name).open('rb')as f:
        assert hashlib.file_digest(f,'sha256').hexdigest()==frozen[name][1],('damaged reference',name)
    return base/name

# Import only the immutable codecs and the compiled guards from the signed
# Whitney source tree. Never depend on edits to the live older test suite.
core=runpy.run_path(str(verified('scripts/field/whitney/check.py')))
digest,num,cell,unpack,triangles,decode=[core[k] for k in ('digest','num','cell','unpack','triangles','decode')]
walk_pages,margins,page_pixels,margin_pixels=[core[k]for k in ('walk_pages','margins','page_pixels','margin_pixels')]
atlas={'e4e67f14e0942745a6fa40a7f0021447b960778fa56387fea1046ebbc64eddfb':
       '42f6a4399a1ea993dfb58a2d3b4e36995d7cdbe31853e51211847edc37845d69',
       '6e8eb567848772cd400132a7116ea41abe342be6e0801c6adddd646f40c8b779':
       '326fd17a6eb70eafd9c56bf17b23d69bdee0ca20e6e97ecbf8e44e6580b63f67'}

def atlas_exterior(data):
    # BC1 blocks are bottom-up. Ignore exactly those intersecting the
    # authorized JPEG update at each resolution, including partial blocks.
    start=0
    digest=sha256()
    for mip in range(14):
        size=max(1,2048>>mip)
        pitch=4<<mip
        end=start+size*size*8
        words=np.frombuffer(data,'<u8',size*size,start).reshape(size,size)
        u,v=4080//pitch,(4160+pitch-1)//pitch
        a,b=(8192-2832)//pitch,(8192-2736+pitch-1)//pitch
        assert 0<=u<v<=size and 0<=a<b<=size
        digest.update(words[:a])
        digest.update(words[b:])
        digest.update(words[a:b,:u].tobytes())
        digest.update(words[a:b,v:].tobytes())
        start=end
    assert start==len(data)
    return digest.hexdigest()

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
        exterior=atlas_exterior(bc1)
        assert exterior=='663ec160dd4bfe6a0aac938124adff3eba1ab0df074cb56406dfaa1a5da91a72','unrelated signed atlas change'
        texture=sha256(bc1)
        del bc1
        source=digest(directory/'Resources/DistantStreets.jpg')
        assert texture.hexdigest()==atlas[source],'stale packed DistantStreets atlas'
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

def hooks(live):
    code=(prior/'Amherst/PlayCheck.cs').read_bytes()
    anchor=b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-whitneyWalk")>=0){'
    extra=b''.join(b'            if(Array.IndexOf(Environment.GetCommandLineArgs(),"-junction'+name+b'")>=0){\n'
                   b'                yield return Junction'+name+b'();Application.Quit();yield break;\n'
                   b'            }\n' for name in (b'Walk',b'Drive'))
    assert code.count(anchor)==1 and (live/'Amherst/PlayCheck.cs').read_bytes()==code.replace(anchor,extra+anchor)
    for name,stamp in {
        'Woodland':'86ab4fcfb2df5112fede93adc80f322764baa5e3c02eca0361b269611fb9e08a',
        'WorldData':'9593546aa1adde35ef80bb2b299a3d04e1f0548d755457456dea66ab3839599d',
        'Skyline':'056826cb53665d3e9509b272b214374493f1dc19b4f4f7441a3c5eadcda406c9',
        'Streets':'d758e224aeb6b8ba5ed182f5839bbb2523ed8e535a7c3a70c44ca295117745ff',
        'Traffic':'80d51082aac44936c9f325c44eb598432af0a81e3af2dad7d1e0d6737dc0dc21',
        'JunctionDrive':'6336b6c4133a9213f8359481673ec73dbba0ca788adb932580bc2983258494ed',
        'JunctionWalk':'7dfcd9727e00722cee4b1a99824f5d82ffc2cdac40d890ea8b96bf8a335e681b',
    }.items():assert digest(live/f'Amherst/{name}.cs')==stamp,('unexpected runtime change',name)

def inventory(live,app,control,pack,lookout=False):
    def paths(folder):return {p.relative_to(folder)for p in folder.rglob('*')if p.is_file()}
    expected={Path(k).relative_to(assets)for k in frozen if k.startswith('Unity/Assets/')}
    assert len(expected)==660 and paths(prior)==expected
    new=set() if control else {Path(x)for x in ['Amherst/JunctionDrive.cs','Amherst/JunctionWalk.cs',
                                                'Resources/JunctionRoof.bytes','Resources/JunctionHomes.bytes']}
    if lookout:new.update({Path('Amherst/JunctionApproach.cs'),Path('Resources/JunctionWalks.bytes')})
    found=paths(live)
    assert found>=expected|new,('missing asset',(expected|new)-found)
    imports={Path(str(p)+'.meta') for p in new}
    assert found<=expected|new|imports,('unexpected Unity asset',found-expected-new-imports)
    if app:assert imports<=found,('missing Unity import metadata',imports-found)
    listed={p for p in expected if p.parts[0]=='StreamingAssets' and p.suffix!='.meta'}
    assert len(listed)==23
    if app:assert listed=={stream/f for f in paths(app/stream)if f.suffix!='.meta'}
    changed=set()
    for p in sorted(expected):
        tag=frozen[str(assets/p)][1]
        assert digest(prior/p)==tag,('damaged Whitney source',p)
        stamp=tag if control else digest(live/p)
        if stamp!=tag:changed.add(p)
        if app and p in listed:assert digest(app/p)==stamp,('stale stream',p)
    if not control:
        required={stream/'Amherst'/(p+'.bin') for p in ['index','world','paint','walks','sills','aprons']}
        required.update(Path('Amherst')/(p+'.cs')for p in ['Woodland','WorldData','Skyline','PlayCheck','Streets','Traffic'])
        required.update(Path('Resources')/p for p in ['CurbMargins.bytes','RoadRules.json','HomeSites.bytes'])
        if lookout:required.update({Path('Amherst/ApproachPaint.cs'),Path('Amherst/Horizon.cs')})
        jpeg=Path('Resources/DistantStreets.jpg')
        if not pack:required.add(jpeg)
        credits=stream/'Credits.txt'
        if not pack or credits in changed:
            required.add(credits)
            assert digest(live/credits)=='8329ef4e491c4a7197cfd607a1e1d280e293dfcd2786fa75f2bf3581e387832f','Junction attribution or previous credits changed'
        assert changed==required,('unexpected deltas',changed^required)
        hooks(live)
        if jpeg in changed:
            tool=Path(os.getenv('JPEG_TURBO','/opt/homebrew/opt/jpeg-turbo'))/'bin/jpegtran'
            def wipe(path):
                return sha256(subprocess.check_output([tool,'-copy','none','-wipe','80x96+4080+2736',path])).digest()
            assert wipe(live/jpeg)==wipe(prior/jpeg),'unrelated atlas changes'
            assert digest(live/jpeg) in atlas,'unexpected atlas'
    else:assert not changed
    return dict(unchangedAssets=len(expected)-len(changed),verifiedStreamingFiles=len(listed),
                changedAssets=sorted(map(str,changed)),additions=sorted(map(str,found-expected)))

def junction_player(code):
    # Mono folds all four radius-aware booleans into one stfld. Verify the
    # two Harvard cases as well as the new Main Street predicate that is
    # inserted before that store. Preserve local field-token references.
    value=lambda n:struct.pack('<Bf',0x22,n)
    def rings(x,z,w,h,n):
        assert code.count(value(x))==1
        i=code.index(value(x))
        assert code[i-7:i]==code[i+29:i+36] and code[i+7:i+14]==code[i+43:i+50]
        assert code[i+14:i+19]==value(z)
        assert code[i+21:i+27]==bytes([0x11,11,0x8e,0x69,0x1f,n])
        assert code[i+36:i+41]==value(w) and code[i+50:i+55]==value(h)
        assert code[i+57:i+63]==bytes([0x11,11,0x8e,0x69,0x1f,18])
        return i
    a=rings(625.4,1069.3,627,1037,24)
    b=rings(549.89,1612.64,505.8,1607.35,10)
    assert b-a==104 and code[a-20:a-17]==bytes.fromhex('1a 33 5a') and code[a-10:a-7]==bytes.fromhex('1d 33 50')
    assert code[b-21:b-18]==bytes.fromhex('19 33 5b') and code[b-11:b-7]==bytes.fromhex('1f 0b 33 50')
    assert bytes.fromhex('11 0c 11 0d 60 11 0e 60 11 0f 60 7d') in code[b+80:b+120]
    at=code.index(value(542.26062))
    assert code[at-27:at-24]==bytes.fromhex('19 33 3f')
    assert code[at-17:at]==bytes.fromhex('1f 0b 33 34 11 05 1f 0f 33 2e 11 04 18 33 29 11 06')
    assert value(.0001) in code[at+11:at+42]

def signed(player,app,live,control,lookout=False):
    if control:
        assert digest(app/'Managed/Assembly-CSharp.dll')=='883ce121156173921c313f12ed919be95fd06ac6d12847683576795497d9cee2'
        assert digest(app/'data.unity3d')=='9c580140264a371351d26522e8958fb2fb0efb4e547a596a03664dcadd64113f'
    elif not lookout:
        assert digest(app/'Managed/Assembly-CSharp.dll')=='382989f9aa3dc4d2bd7b824a8f449e54805b43654775cccea332ba44f6cce47e'
        assert digest(app/'data.unity3d')=='fe39fb855584fe563998ece622a74a0cad51c56823b48a06b536a51894dc1baa'
    code=(app/'Managed/Assembly-CSharp.dll').read_bytes()
    for method in (b'InitJunctionApproach',b'DrawJunctionApproach',b'ReleaseJunctionApproach'):
        assert (method+b'\0' in code)==lookout,('wrong approach renderer',method)
    for token in ('JunctionWalks','Expected JWL1 walk surfaces','Junction walk ownership'):
        assert (token.encode('utf-16-le') in code)==lookout,('wrong approach loader',token)
    if lookout:
        assert digest(app/'Managed/Assembly-CSharp.dll')=='1ca1c2349307d035c714bbf121a239c63024f803f64bfef3ad0b35400d470f65'
        assert digest(app/'data.unity3d')=='f8f3cdbf5713be7162d82602bf14c2a868ac4ea6c7f20065e02bdcd11923389a'
    data=compiled(app,live)
    assert len(data['embeddedBytes'])==(57 if control else 59+int(lookout))
    if control:core['ring_player'](code,False)
    else:junction_player(code)
    core['stand_player'](code,False)
    for opt in ('-strongWalk','-strongDrive','-whitneyWalk','-whitneyDrive','WhitneyRoof'):
        assert opt.encode('utf-16-le') in code,('lost runtime hook',opt)
    for opt in ('-junctionWalk','-junctionDrive','JunctionRoof','JunctionHomes'):
        assert (opt.encode('utf-16-le') in code)!=(control),('unexpected Junction hook',opt)
    assert ('crossingHolds'.encode('utf-16-le') in code)==(not control),'stale hold parser'
    assert (b'CrossingHold\0' in code)==(not control),'stale crossing logic'
    assert ('Yield recheck at '.encode('utf-16-le') in code)==(not control),'stale driver recheck'
    # Compiled immediate re-yield limit, 2.55 + speed*speed / 14.
    stop=struct.pack('<Bf',0x22,2.55)+bytes.fromhex('0e 04 0e 04 5a')+struct.pack('<BfBB',0x22,14,0x5b,0x58)
    assert code.count(stop)==int(not control),'stale post-release braking threshold'
    # The preserved exclusion is tightly bound to the original slot 55.
    assert code.count(struct.pack('<BfBfB',0x22,542.26062,0x22,1602.06897,0x73))==int(not control)
    return dict(path=str(player),**data)

def directory(live,control,poses):
    raw=(prior/'Resources/HomeSites.bytes').read_bytes()
    assert raw[:8]==struct.pack('<4sI',b'HSE1',22419)
    sites=np.frombuffer(raw,'<f4',offset=8).reshape(22419,7)
    sill=(prior/stream/'Amherst/sills.bin').read_bytes()
    assert sill[:4]==b'SIL1'
    pos=8+struct.unpack_from('<I',sill,4)[0]
    grades=np.frombuffer(sill,'<i4',offset=pos).reshape(22419,7)
    hse=np.rint(sites[:,[1,2]]*10).astype(int)
    assert len(set(map(tuple,hse)))==len(hse) and np.array_equal(hse,grades[:,:2])
    sky=np.frombuffer((prior/'Resources/Skyline.bytes').read_bytes(),'<f4').reshape(26764,8)
    far=np.rint(sky[:,[0,2]]*10).astype(int)
    select=[889,895]
    assert np.array_equal(sites[select],np.array(poses,'<f4')[:,[0,1,3,4,5,6,7]])
    assert np.array_equal(hse[select],far[[21498,21577]]) and hse[select].tolist()==[[5495,16115],[5066,16072]]
    keep=np.ones(len(hse),bool)
    if not control:keep[select]=False
    expected=struct.pack('<4sI',b'HSE1',keep.sum())+sites[keep].tobytes()
    assert (live/'Resources/HomeSites.bytes').read_bytes()==expected,'other pose edits'
    assert (live/stream/'Amherst/sills.bin').read_bytes()==sill[:pos]+grades[keep].tobytes(),'other sill edits'
    return dict(registeredSites=int(keep.sum()),reservedAddresses=hse[~keep].tolist())

def world_check(old,new,live,control):
    a,b=[decode((d/'index.bin').read_bytes())for d in (old,new)]
    assert list(a)==list(b) and len(a)==32700
    changed=[]
    records={}
    with (old/'world.bin').open('rb')as f,(new/'world.bin').open('rb')as g:
        for key,(at,n,total)in a.items():
            off,m,size=b[key]
            assert at==f.tell() and off==g.tell() and min(n,m,size,total)>0
            u,v=f.read(n),g.read(m)
            assert len(u)==n and len(v)==m
            if u!=v or size!=total:
                assert key in keys and not control,('unrelated world change',key)
                changed.append(key)
            if key in keys:
                records[key]=(cell(u,total),cell(v,size))
        assert not f.read(1) and not g.read(1)
    assert set(changed)==(set() if control else set(keys))
    models={}
    site_rows=[records['3,11'][0][0][0][i]for i in (3,9)]
    assert [q[0]for q in site_rows]==[26,61]
    for k in keys:
        (prev,rgba,old_mesh),(cur,pixels,new_mesh)=records[k]
        south=k=='3,11'
        assert list(map(len,prev))==([23,23,0,7]if south else [8,10,0,9])
        assert len(old_mesh)==(0 if south else 8537)
        if not south:assert sha256(b''.join(old_mesh)).hexdigest()=='01d90bae486cf17b222ab63d5ee956150aae09cfaaf1d53e9b58573520fb6047'
        retired={3,9}if south and not control else set()
        retained=lambda rows:[row for i,row in enumerate(rows)if i not in retired]
        boxes=retained(prev[1])
        assert cur[0]==retained(prev[0]) and cur[2:]==prev[2:],'original pose, sign or road changed'
        assert cur[1][:len(boxes)]==boxes,'existing collision changed'
        assert rgba[3::4]==pixels[3::4],'changed land cover'
        models[k]=dict(preservedFaces=len(old_mesh),faces=len(new_mesh),preservedColliders=len(boxes),
                       retainedPoses=len(cur[0]),links=cur[3])
    data=directory(live,control,site_rows)
    if not control:data.update(geometry(live,records,models))
    return dict(identicalCells=len(a)-len(changed),changedCells=changed,junction=models,residential=data),records

def replay(live):
    # Each module contributes one whole, ordered island in the tile. Render
    # exactly these islands to memory, never rebuilding a world or scene.
    js="""
import {Model} from './src/models.js'
import {junctionWalk} from './scripts/field/junction/landing.mjs'
import {junctionPoles} from './scripts/field/junction/supports.mjs'
import {home9460} from './scripts/field/junction/entry/home9460.mjs'
import {home9465} from './scripts/field/junction/entry/home9465.mjs'
import {junctionRoofBytes} from './scripts/field/junction/far.mjs'
import {junctionHomeBytes} from './scripts/field/junction/entry/far.mjs'
import {createHash} from 'node:crypto'
const sha=b=>createHash('sha256').update(b).digest('hex')
function draw(fn){
 const m=new Model()
 fn(m)
 return Buffer.from(Float32Array.from([...m.pos,...m.col]).buffer).toString('base64')
}
process.stdout.write(JSON.stringify({
 north:draw(m=>junctionWalk(m,'3,10')),south:draw(m=>junctionWalk(m,'3,11')),
 poles:draw(m=>junctionPoles('3,10',m)),east:draw(home9460),west:draw(home9465),
 JunctionRoof:sha(junctionRoofBytes()),JunctionHomes:sha(junctionHomeBytes())
}))
"""
    env=dict(os.environ,AMHERST_GRADE_INPUT=str((live/stream/'Amherst/grading.bin').resolve()))
    node=shutil.which('node') or '/opt/homebrew/bin/node'
    if '/ChatGPT.app/' in node:node='/opt/homebrew/bin/node'
    out=decode(subprocess.check_output([node,'--input-type=module','-e',js],env=env,cwd=live.parents[1]))
    for name in ('JunctionRoof','JunctionHomes'):
        assert out[name]==digest(live/f'Resources/{name}.bytes'),('mismatched distant geometry',name)
    expected={'north':'73df495fed64ffa794c83eeb617836d9c864b1d68465a555d603d81fdca7f993',
              'south':'6c655737231a778b54af4f27d6745eb3a34cb3d9891ee9a5e9a092946b381903',
              'poles':'8b2aabf8160e142403b2fe3c99e8a306d8c66823a0810be705978600bbc60099',
              'east':'69245f247a34aba6bf67e3f2359d7d524f762184722d3a40f29313a04a0a1582',
              'west':'1ca8ce25d5a971be315576f5690160ea8b72b0e4aca803e30bc14d811b9abaec'}
    result={}
    for name,stamp in expected.items():
        raw=base64.b64decode(out[name],validate=True)
        assert sha256(raw).hexdigest()==stamp,(name,sha256(raw).hexdigest())
        result[name]=unpack(raw)
    return result

def property_shape(east,row,faces):
    x,z,w,h,t,flat=row
    geom=([549.89,1612.64,10.5,26.8,.03179]if east else [505.8,1607.35,23,24,.049256566775])
    assert np.allclose([x,z,w,h,t],geom,atol=1e-6,rtol=0)
    points=np.array(flat).reshape(-1,2)
    assert len(points)==(10 if east else 18)
    # TOA09 STRUCTURES, in order, rounded to 0.1 mm only as a coordinate
    # identity test. The underlying survey is not accurate to that scale.
    mm=sha256(np.rint(points*10000).astype('<i4').tobytes()).hexdigest()
    assert mm==('0e77b8f1f0f816cd0a58c67f10972b1a8269c697e64f28ac28d0cd7af1bd8c4e'if east else
                '15ec4916aefbf9eaf5401f7427bb3f183e1ef9a446e878917d4b97dedda64925')
    house=sh.Polygon(points)
    assert house.is_valid
    c,s=np.cos(t),np.sin(t)
    local=np.abs((points-[x,z])@[[c,-s],[s,c]])
    edge=float(np.min(np.array([w,h])/2-local))
    assert edge>.34,'broadphase clips registered wall'
    verts=triangles(faces)[:,0].astype(float)
    normals=np.cross(verts[:,1]-verts[:,0],verts[:,2]-verts[:,0])
    assert (np.linalg.norm(normals,axis=1)>1e-10).all(),'degenerate triangle'
    q=verts[:,:,[0,2]].reshape(-1,2)
    gap=max(np.linalg.norm(q-x,axis=1).min() for x in points)
    assert gap<.025,('missing surveyed corner',gap)
    roof=core['surface'](faces,[-10])
    uncovered=house.difference(roof).area
    assert uncovered<.001,('missing roof coverage',uncovered)
    stairs=core['surface'](faces,[-6])
    assert stairs.intersection(house).area<.001
    return dict(faces=len(faces),corners=len(points),broadphaseMargin=round(edge,6),
                maxVertexGap=round(float(gap),6),roofArea=round(roof.area,5),
                treadArea=round(stairs.area,5),uncoveredArea=round(uncovered,6))

def roof_blocks(raw,addresses):
    n,=struct.unpack_from('<i',raw)
    assert n==len(addresses)
    cols=np.frombuffer(raw,'<f4',count=n*2,offset=4).reshape(n,2)
    assert cols.tolist()==np.array(addresses,dtype='<f4').reshape(n,2).tolist()
    i=4+n*8
    blocks={}
    while i<len(raw):
        x,z,size=struct.unpack_from('<iii',raw,i)
        i+=12
        assert (x,z)not in blocks and size>0 and size%72==0
        blocks[x,z]=unpack(raw[i:i+size])
        i+=size
    assert i==len(raw)
    return blocks

def skyline(live,parts):
    # This resource owns only distant support geometry. Its address table
    # stays empty. Registered homes switch separately with their own tile.
    raw=(live/'Resources/JunctionRoof.bytes').read_bytes()
    assert sha256(raw).hexdigest()=='be4727dbd50039160aee8deb67a2d1491557bc086cc8a3a606bb0bec875596e9'
    supports=roof_blocks(raw,[])
    assert list(supports)==[(3,7),(4,7),(3,10),(3,11)]
    assert supports[3,10][:len(parts['poles'])]==parts['poles']
    old=prior/stream/'Amherst'
    off,n,size=decode((old/'index.bin').read_bytes())['4,7']
    with (old/'world.bin').open('rb')as f:
        f.seek(off);_,_,mesh=cell(f.read(n),size)
    assert supports[4,7][:5278]==mesh[-5278:]
    raw=(live/'Resources/JunctionHomes.bytes').read_bytes()
    assert sha256(raw).hexdigest()=='d78b376ac84edeeb66a1599bed92864923252971c1905730f27f86362ad2d999'
    blocks=roof_blocks(raw,[[549.5,1611.5],[506.6,1607.2]])
    assert list(blocks)==[(3,11)]
    far=blocks[3,11]
    near=parts['east']+parts['west']
    seq=iter(near)
    assert all(f in seq for f in far),'unmatched distant face'
    assert len(far)==9725+9950
    for source,target in [(parts['east'],far[:9725]),(parts['west'],far[9725:])]:
        a,b=triangles(source),triangles(target)
        assert np.array_equal(a[a[:,1,0,0]<0],b[b[:,1,0,0]<0]),'lost direct material'
        for fn in (np.min,np.max):
            assert np.array_equal(fn(a[:,0],axis=(0,1)),fn(b[:,0],axis=(0,1))),'distant roof changed extent'
    return dict(distantHomes=len(far),distantPoleFaces=sum(map(len,supports.values())))

def clearance(public,south,boxes):
    # The surveyed western posts sit within the bituminous walk. Prove
    # that both branches remain connected past the occupied square, not
    # merely that the stop posts lie off the centreline.
    fixtures=([(538.42,1591.16,.07)] if south else
              [(533.17,1570.347,.07),(529.5,1571.65,.07)])
    if not south:
        fixtures.extend((x,z,w*.5)for x,z,w,*_ in boxes)
    assert len(sh.get_parts(public))==2
    for margin in (.24,.36):
        open_walk=public.buffer(-margin)
        for x,z,r in fixtures:
            d=r+margin
            open_walk=open_walk.difference(sh.box(x-d,z-d,x+d,z+d))
        branches=sorted(sh.get_parts(open_walk),key=lambda p:p.bounds[0])
        assert len(branches)==2
        west,east=branches
        assert west.bounds[0]<(500 if south else 497) and west.bounds[2]>(527 if south else 535)
        assert east.bounds[0]<(538 if south else 545) and east.bounds[2]>(563 if south else 566)

def geometry(live,records,models):
    parts=replay(live)
    record=decode((live.parents[1]/'scripts/field/junction/entry/replaces.json').read_bytes())
    assert record['cell']=='3,11' and record['baseline']==base.name
    assert [site['building']for site in record['sites']]==[9460,9465]
    origin=records['3,11'][0][0]
    for site,i in zip(record['sites'],(3,9)):
        assert origin[0][i]==site['kit'] and origin[1][i]==site['box']
    data=skyline(live,parts)
    for i,key in enumerate(keys):
        (prev,a,original),(current,b,actual)=records[key]
        assert sha256(b).hexdigest()==['73407940e8d4b9049b429460c2111df344732d237e9b65dd34964af69339f33a',
                                      'f32492b899d46f30ce3107e1554c9e3e9215f72d3b6433f9fa7a885ad3350816'][i]
        before,after=[np.frombuffer(raw,'u1').reshape(-1,4)for raw in [a,b]]
        mask=np.any(before!=after,axis=1)
        assert int(mask.sum())==[1200,731][i] and (before[mask,:3]>[146,146,67]).all()
        walk=parts['south' if i else 'north']
        public=core['surface'](walk,[-28])
        extra=current[1][models[key]['preservedColliders']:]
        if not i:
            assert extra==[[x,z,.26,.26,0,[]]for x,z in
                [(498.436,1574.447),(524.814,1575.467),(567.016,1576.984),(543.904,1549.791)]]
            # Architecture packs the street veneer before the existing rail
            # corridor, then the surveyed poles. Preserve all 8,537 old
            # triangles and both original posts in their existing order.
            assert actual==walk+original+parts['poles'],'unrelated 3,10 geometry or order change'
        else:
            assert len(extra)==2
            assert actual==walk+parts['east']+parts['west'],'unrelated 3,11 geometry or order change'
            data['9460']=property_shape(True,extra[0],parts['east'])
            data['9465']=property_shape(False,extra[1],parts['west'])
        clearance(public,i==1,extra)
        models[key].update(walkFaces=len(walk),walkArea=round(public.area,6),groundTexels=int(mask.sum()))
    wood=runpy.run_path(str(live.parents[1]/'scripts/field/junction/check-woodland.py'))
    data['vegetation']=wood['verify'](live)
    return data

def patch_marks(i,a,b,route,rules):
    def words(data):
        w=np.frombuffer(data,'u1').reshape(-1,13)
        return w[:,0],w[:,1:].copy().view('<u2').reshape(-1,3,2)/400+[428,i*144-4]
    report={}
    if i==10:
        # The old Main Street shoulder falls on the surveyed path. Its
        # synthetic border is the only removed portion of the through road.
        trim=a[1052*13:1129*13]
        assert sha256(trim).hexdigest()=='4afa3d576c4962b87013b8cb072ccd93c4c6e990186fd6a5dbe6716c0611024d'
        kind,p=words(trim)
        assert Counter(kind.tolist())=={2:36,3:41}
        assert (p>=[504.81,1574.70]).all() and (p<=[528.48,1576.05]).all()
        a=a[:1052*13]+a[1129*13:]
        report['removedMainShoulder']=77
    if i in (10,11):
        n,first,old,new,area,holes,stamp=((170,8,10,4,14.370459375,5,'734b85d80efc9ee52326ea5725ce96daff41274db21c51cf226e8b6073eff76d')
            if i==10 else (106,18,18,6,9.260971875,3,'b858fee758f7cc351a6b7743a06a71d25f70a29a151a1621b4d756bc5d5e1c32'))
        crossing=b[:13*n]
        assert sha256(crossing).hexdigest()==stamp
        color,p=words(crossing)
        assert not color.any()
        ladder=sh.union_all(sh.polygons(p))
        assert ladder.geom_type=='Polygon' and len(ladder.interiors)==holes
        assert abs(ladder.area-area)<1e-7
        # Recreate CrossingHold.Contains in float precision for every
        # actual packed vertex. Convex bounds then cover the triangles.
        for hold in rules['crossingHolds']:
            assert sum(b[9]==hold[0] for b in rules['bars'])==1
            x,z,s,u,v=np.array(hold[i-9],'<f4')
            axes=np.array([[1,-s],[s,1]],'<f4')/np.sqrt(1+s*s,dtype='<f4')
            margin=[u,v]-np.abs((p.astype('<f4')-[x,z])@axes).max((0,1))
            assert np.all(margin>[.45,.12]),('unprotected crossing',i,hold[0],margin)
            report['minHoldMargin']=round(float(margin.min()),4)
        b=b[n*13:]
        row=rules['bars'][296+i-10]
        f=np.array(row[2:4])
        side=np.array([-f[1],f[0]])
        center=np.array(row[:2])+side*(row[4]*.44)
        sign=np.array(row[:2])+side*row[12]+f*row[10]
        assert np.linalg.norm(sign-([533.17,1570.347]if i==10 else[538.42,1591.16]))<.001
        color,p=words(b[first*13:(first+new)*13])
        stop=sh.union_all(sh.polygons(p))
        assert not color.any() and abs(stop.area-.4572*2.32)<.003
        assert stop.centroid.distance(sh.Point(center))<.002 and stop.disjoint(ladder)
        assert np.min(np.abs((p.astype('<f4')-[x,z])@axes)[:,:,1])>v+.8,'stop overlaps hold zone'
        assert np.dot(f,np.array(ladder.centroid.coords[0])-center)>2
        a=a[:13*first]+a[(first+old)*13:]
        b=b[:13*first]+b[(first+new)*13:]
        report.update(crossingFaces=n,paintedArea=round(area,6),stopFaces=new,stopArea=round(stop.area,6))
    # After removing the two explicit replacements, the remaining packet
    # must be an unchanged subsequence of the original triangle words.
    j=0
    missing=bytearray()
    for pos in range(0,len(a),13):
        if a[pos:pos+13]==b[j:j+13]:j+=13
        else:missing+=a[pos:pos+13]
    assert len(b)==j and len(missing)==13*{10:0,11:1465,12:1612,13:106}[i]
    if missing:
        color,p=words(missing)
        ds=sh.distance(sh.points(p),route)
        assert np.all(color<4)
        for slot,lo,hi in [(0,2.64,2.781),(1,.069,.211),(2,2.821,3.14),(3,3.142,3.367)]:
            dist=ds[color==slot]
            assert (dist>lo).all() and (dist<hi).all(),('unrelated stroke',i,slot)
    return dict(**report,removedAlong963=len(missing)//13,preserved=j//13)

def paint_check(old,new,live,control):
    path='Resources/RoadRules.json'
    before=decode((prior/path).read_bytes())
    rules=decode((live/path).read_bytes())
    rows=before['index']
    assert len(rows)==3589 and rows[311][0:2]==[3,10] and rows[312][0:2]==[3,11]
    assert len(before['bars'])==403 and len(before['signs'])==1003 and len(before['marker'])==404
    roads=decode((old/'routes.bin').read_bytes())['roads']
    assert [roads[k][0]for k in [473,963,2851]]==['North Whitney Street','South Whitney Street','Main Street']
    route=sh.LineString(np.array(roads[963][2]).reshape(-1,2))
    def pages(data):
        b={}
        pos=0
        for x,z,offset,n in data:
            assert offset==pos and n>0 and n%13==0 and (x,z)not in b
            b[x,z]=(offset,n)
            pos+=n
        return b,pos
    orig,n=pages(rows)
    now,m=pages(rules['index'])
    if not control:
        assert digest(live/path)=='99ce4b6bc2d246eb2df9bb69b9f80f8ec74006e62d5a5dcbb9a07b6b7e5e2523'
        assert digest(new/'paint.bin')=='a3dc94a1bc42a3ef2004acf2ad6ffcc0388df33a0dfb31ad6161cc0b5914ad82'
        order=[k for k in orig if k not in [(3,j)for j in range(10,14)]]
        order[4:4]=[(3,10),(3,11)]
        order.insert(2998,(3,13))
        assert order==list(now)
        assert [r[9]for r in before['bars'][296:300]]==[6300399611]*2+[6300399612]*2
        before['bars'][296:300]=[
            [537.2089,1569.9333,-.1316,.9913,3.2004,1,0,0,473,6300399611,.9416,0,3.9493],
            [534.7074,1590.7725,.119,-.9929,3.2004,1,0,0,963,6300399612,.0569,0,3.7323]]
        before['crossingHolds']=[[row[9],[537.48,1574.815,.05399325,8.98,1.39],
                                  [532.25,1588.05,.034,6.92,1.38]]for row in before['bars'][296:298]]
        assert before['signs'][243][6:]==['Main Street','North Whitney Street']
        before['signs'][243][:2]=[529.5,1571.65]
        before['index']=rules['index']
        before['stats']['stops']-=2
        before['stats']['tiles']-=1
        before['stats']['triangles']-=3002
    assert before==rules,('unrelated road data',[k for k in before if before[k]!=rules.get(k)])
    assert rules['stats']['triangles']*13==m
    changed={}
    with (old/'paint.bin').open('rb') as a,(new/'paint.bin').open('rb') as b:
        for k,(off,size) in orig.items():
            assert a.tell()==off
            u=a.read(size)
            start,count=now.get(k,(0,0))
            b.seek(start)
            v=b.read(count)
            assert len(u)==size and len(v)==count
            if u!=v:
                assert not control and k[0]==3 and 10<=k[1]<=13,('other paint page',k)
                changed[f'3,{k[1]}']=patch_marks(k[1],u,v,route,rules)
        assert not a.read(1) and b.seek(0,2)==m
    assert len(changed)==(0 if control else 4)
    return dict(identicalPages=len(orig)-len(changed),changedPages=changed,tiles=len(now),
                stops=rules['stats']['stops'],unrelatedControls=399,
                preservedSigns=1003-int(not control),preservedMarkers=404,triangles=m//13)

def masks(old,new,live,control,records):
    x,y=[walk_pages(d) for d in (old,new)]
    u,v=[margins(d/'Resources/CurbMargins.bytes')for d in (prior,live)]
    def aprons(d):
        pages={}
        with (d/'aprons.bin').open('rb')as f:
            assert f.read(4)==b'YRD1'
            while raw:=f.read(8):
                i,j,n=struct.unpack('<hhI',raw)
                key=f'{i},{j}'
                assert key not in pages and n>0
                pages[key]=f.read(n)
                assert len(pages[key])==n
        return pages
    a,b=aprons(old),aprons(new)
    assert len(a)==2093 and list(a)==list(b)
    assert len(u)==394 and keys[0]in u and keys[1]not in u
    assert len(x)==len(y)==889
    assert list(v)==list(y)[:len(v)]
    assert len(v)==len(u)+int(not control)
    for prev,now in ((a,b),(x,y),(u,v)):
        assert [k for k in prev if k not in keys]==[k for k in now if k not in keys]
        assert all(prev[k]==now[k]for k in prev if k not in keys)
    if control:
        assert a==b and x==y and u==v
        return dict(identicalWalkPages=len(x),identicalMargins=len(u),identicalAprons=len(a))
    assert digest(new/'aprons.bin')=='6c4e97015a78536f83350e809e77a7aa259c6faa6c674b0c7fb7c6ad15cf2c34'
    walks=[];apron=[];report={}
    floor=sh.union_all([core['surface'](records[k][1][2],[-28,-6,-17,-18]) for k in keys])
    for i,k in enumerate(keys):
        was,now=page_pixels(a[k]),page_pixels(b[k])
        assert np.array_equal(was[:,:,1:],now[:,:,1:])
        j,t=np.where(was[:,:,0]!=now[:,:,0])
        assert (len(j),t.min(),t.max(),j.min(),j.max())==[(2567,159,260,235,289),(1690,159,260,0,60)][i]
        apron.append(now)
        origin,after=page_pixels(x[k]),page_pixels(y[k])
        walks.append(after)
        assert np.array_equal(margin_pixels(v[k]),after[:,:,:2])
        assert sha256(after[:,:,:2].tobytes()).hexdigest()==[
            'dec1343ddc21a8c021dfd6f8ac3f60703689ba94d98367bec4cb0ba95ff31324',
            '89f860cd4c9a91649094ae4a393509cd210bc94b4b510d7326444bb368ab1cea'][i]
        assert np.array_equal(origin[:,:,[0,2,3]],after[:,:,[0,2,3]])
        dz,dx=np.mgrid[0:290,0:290]*.5-.25
        expected=sh.distance(sh.points(dx+432,dz+(1440+i*144)),floor)<.74
        assert np.array_equal(after[:,:,1]&1,(origin[:,:,1]&1)|expected),'unmatched contact samples'
        hi=after[:,:,1]&254
        higher=(hi!=(origin[:,:,1]&254))[1:-1,1:-1]
        count=int(higher.sum())
        assert count==[2531,2283][i]
        assert not higher[:,[0,-1]].any()
        report[k]=dict(roadDistanceSamples=len(t),vergeSamples=count,
                       exclusionSamples=int(expected.sum()))
    for both in (walks,apron):
        assert np.array_equal(both[0][-2:],both[1][:2]),'3,10 to 3,11 mask seam'
    return dict(identicalWalkPages=len(x)-2,identicalMargins=len(u)-1,identicalAprons=len(a)-2,cells=report)

def junction_inputs(live,lookout):
    # Pin the immediate baseline separately from Whitney. Only the init,
    # draw and teardown calls can change in existing Unity source.
    blob=(junction/'version.json').read_bytes()
    assert sha256(blob).hexdigest()=='c5a782597f382748b15cf76caecd1a841eceeb799dc5122b783d4d8b66fc1b00'
    entries=decode(blob)['files']
    assert len(entries)==1916
    old={k:v[1]for k,v in entries.items()if k.startswith('Unity/Assets/')}
    assert len(old)==668
    root=live.parents[1]
    edits={
      'Unity/Assets/Amherst/ApproachPaint.cs':[
        ('void InitApproachPaint(){','\n            InitJunctionApproach();'),
        ('void DrawApproachPaint(RenderParams args){','\n            DrawJunctionApproach(args);')],
      'Unity/Assets/Amherst/Horizon.cs':[('void ReleaseHorizon(){','ReleaseJunctionApproach();')],
      'scripts/architecture.mjs':[
        ("import {junctionHomeBytes} from './field/junction/entry/far.mjs'",
         "\nimport {junctionWalkBytes} from './field/junction/walk-lod.mjs'"),
        ("write('Unity/Assets/Resources/JunctionHomes.bytes',junctionHomeBytes())",
         "\nwrite('Unity/Assets/Resources/JunctionWalks.bytes',junctionWalkBytes())")]}
    inputs=('src/models.js','src/geo.js','native/data/survey.bin','scripts/terrain.mjs',
            'scripts/graded-height.mjs','scripts/site-tools.mjs','scripts/architecture.mjs')
    for k,(_,stamp,_) in entries.items():
        runtime=k in old
        production=k.startswith('scripts/field/junction/') and k.endswith(('.mjs','.json')) and not Path(k).name.startswith('check-')
        if not (runtime or production or k in inputs):continue
        original=junction/k
        assert digest(original)==stamp,('damaged Junction input',k)
        if not lookout:continue
        if k not in edits:
            assert digest(root/k)==stamp,('unrelated Lookout change',k)
            continue
        expected=original.read_bytes()
        for anchor,addition in edits[k]:
            assert expected.count(anchor.encode())==1
            expected=expected.replace(anchor.encode(),(anchor+addition).encode())
        assert (root/k).read_bytes()==expected,('renderer hook differs',k)
    assert set(edits)<=entries.keys()
    if lookout:
        for k,stamp in {
            'Unity/Assets/Amherst/JunctionApproach.cs':'3c331f56d56c681825bddf5029b052bd833951951d75defd15a71ea330948501',
            'scripts/field/junction/walk-lod.mjs':'775d48962db7367102a2641a146d5411225674a3fdc89ed0c30a57b544577c5a',
            'Unity/Assets/Resources/JunctionWalks.bytes':'58c9787bd791a1a532886bf1a43445d76874aaf987e6a2ad42e243e5b1096929'
        }.items():
            assert k not in entries and digest(root/k)==stamp,('Lookout input',k)

def approach_walks(live,records):
    raw=(live/'Resources/JunctionWalks.bytes').read_bytes()
    js="""import {junctionWalkBytes} from './scripts/field/junction/walk-lod.mjs'
process.stdout.write(junctionWalkBytes())"""
    node=shutil.which('node') or '/opt/homebrew/bin/node'
    if '/ChatGPT.app/' in node:node='/opt/homebrew/bin/node'
    env=dict(os.environ,AMHERST_GRADE_INPUT=str((live/stream/'Amherst/grading.bin').resolve()))
    assert subprocess.check_output([node,'--input-type=module','-e',js],cwd=live.parents[1],env=env)==raw
    assert struct.unpack_from('<4sI',raw)==(b'JWL1',2)
    offset=8
    grids=[]
    for row,(key,p,q,n) in enumerate([('3,10',5306,5171,785),('3,11',5134,5121,580)]):
        # Read the matching near faces from the player stream. The public
        # walks come first, before existing rail, poles or private surfaces.
        near=core['surface'](records[key][1][2][:n],[-28])
        assert len(sh.get_parts(near))==2
        for variant in range(1,4):
            x,z,a,b,grid,slot,count,size=struct.unpack_from('<8H',raw,offset)
            assert (x,z,a,b,grid,slot)==(3,10+row,p,q,variant,30)
            offset+=16
            data=np.frombuffer(raw,'<f4',count*5,offset).reshape(count,5).astype(float)
            offset+=count*20
            index=np.frombuffer(raw,'<u2',size,offset).reshape(-1,3)
            offset+=size*2
            assert np.array_equal(np.unique(index),np.arange(count)) and np.isfinite(data).all()
            X,Y,Z,U,V=data.T
            assert np.max(abs(U-(.8*(X-534)+.6*(Z-1581))/4.75))<1e-6
            assert np.max(abs(V-(-.6*(X-534)+.8*(Z-1581))/4.75))<1e-6
            projected=data[:,[0,2]][index]
            left=projected[:,1]-projected[:,0]
            right=projected[:,2]-projected[:,0]
            assert (left[:,0]*right[:,1]>left[:,1]*right[:,0]).all(),'inverted far walk'
            pieces=sh.polygons(projected)
            far=sh.union_all(pieces)
            assert abs(far.area-sh.area(pieces).sum())<1e-9 and len(sh.get_parts(far))==2
            assert all(part.is_valid and not part.interiors for part in sh.get_parts(far))
            drift=sh.hausdorff_distance(near.boundary,far.boundary)
            assert drift<.000125 and near.symmetric_difference(far).area<.006
            grids.append(dict(owner=key,grid=grid,faces=size//3,vertices=count,maxPlanErrorMM=round(drift*1000,6)))
    assert offset==len(raw)==51166
    return dict(baseline=junction.name,unchangedUnityFiles=666,approaches=grids)

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--control',action='store_true')
    cli.add_argument('--pack',action='store_true')
    cli.add_argument('--lookout',action='store_true')
    cli.add_argument('--player',type=Path)
    args=cli.parse_args()
    if args.pack and (args.control or args.player or args.lookout):cli.error('--pack is only for a pre-atlas candidate')
    if args.lookout and args.control:cli.error('--control checks Whitney only')
    root=base if args.control else Path('.') if args.pack else junction
    if args.lookout:
        root=Path('.source-versions/lookout-release-01')
        data=(root/'version.json').read_bytes()
        assert sha256(data).hexdigest()=='703396086bc1f0f99c3e33d40cab6bf93b7a8f76535f29f772caebc10c56c1a6'
        for path,(_,stamp,_)in decode(data)['files'].items():
            if path.startswith(('Unity/Assets/','scripts/field/junction/')):
                assert digest(root/path)==stamp,('damaged Lookout input',path)
    live=root/assets
    app=None
    if args.player:
        assert args.player.resolve().is_relative_to(Path.cwd()) and args.player.suffix=='.app'
        runpy.run_path(str(verified('scripts/check-unityfs.py')))['check'](args.player)
        subprocess.run(['codesign','--verify','--deep','--strict',args.player],check=True)
        app=args.player/'Contents/Resources/Data'
    if not args.control and not args.pack:junction_inputs(live,args.lookout)
    ledger=inventory(live,app,args.control,args.pack,args.lookout)
    for f in ('native/data/routes.bin','src/map.json','src/traffic-posts.json',
              'src/road-survey.json','src/wildwood-drive-registration.json'):
        assert digest(root/f)==frozen[f][1] and verified(f)
    old=prior/stream/'Amherst'
    new=(app or live)/stream/'Amherst'
    world,records=world_check(old,new,live,args.control)
    paint=paint_check(old,new,live,args.control)
    surface=masks(old,new,live,args.control,records)
    if args.lookout:ledger['lookout']=approach_walks(live,records)
    player=signed(args.player,app,live,args.control,args.lookout) if app else None
    return dict(mode='Whitney control' if args.control else 'pre-atlas pack' if args.pack else
                'frozen Lookout release' if args.lookout else 'frozen Junction release',
                baseline=base.name,network=digest(new/'routes.bin'),world=world,paint=paint,
                surface=surface,assets=ledger,signedPlayer=player)

if __name__=='__main__':
    print(json.dumps(run(),indent=2,allow_nan=False))
